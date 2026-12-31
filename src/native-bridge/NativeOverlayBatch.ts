import { processColor } from 'react-native';
import type {
  CircleState,
  GeoPoint,
  GroundImageState,
  PolygonState,
  PolylineState,
} from '@mapconductor/js-sdk-core';

/**
 * Wire format for the bulk overlay compositions (`<Circles>`, `<Polylines>`,
 * `<Polygons>`, `<GroundImages>`), sent the same way as markers
 * (`NativeMarkerBatch.ts`):
 *
 * 1. `beginOverlayComposition(kind, generation)` once.
 * 2. `appendOverlayComposition(kind, generation, sequence, batch)` per batch,
 *    waiting for the native ACK (`onOverlayCompositionBatchProcessed`) before
 *    the next one.
 * 3. `commitOverlayComposition(kind, generation)` after the last ACK; native
 *    hands the whole set to the map controller in one call.
 *
 * Batches are structure-of-arrays instead of one object per overlay: for a
 * set in the hundreds of thousands (the US cell sample has 720k circles) the
 * per-object map overhead dominates the bridge and the native decoding, not
 * the data itself. Colors are converted once per distinct string.
 */
export type NativeOverlayKind = 'circle' | 'polyline' | 'polygon' | 'groundImage';

/**
 * Overlays per batch. Larger than `NATIVE_MARKER_BATCH_SIZE` (500): a shape
 * has no icon to resolve, native decodes 500 circles in about 5 ms, and each
 * batch costs a bridge round trip of about 60 ms (measured on a Lenovo
 * TB520FU, Release build). At 500 the 723,800 US cells took 95 s to send.
 */
export const NATIVE_OVERLAY_BATCH_SIZE = 5000;

/**
 * Polylines and polygons can carry thousands of vertices each, so a batch
 * also closes once it holds this many vertices.
 */
export const NATIVE_OVERLAY_BATCH_MAX_POINTS = 20_000;

export interface NativeCircleBatchPayload {
  ids: string[];
  /** Interleaved [lat0, lng0, alt0, lat1, ...], length === ids.length * 3. */
  centers: number[];
  radiusMeters: number[];
  clickable: boolean[];
  geodesic: boolean[];
  strokeColor: number[];
  strokeWidth: number[];
  fillColor: number[];
  /** null keeps the native default z-order. */
  zIndex: Array<number | null>;
}

export interface NativePolylineBatchPayload {
  ids: string[];
  /** Vertices per polyline; `points` holds them back to back. */
  pointCounts: number[];
  /** Interleaved [lat, lng, alt] for every vertex of every polyline. */
  points: number[];
  strokeColor: number[];
  strokeWidth: number[];
  geodesic: boolean[];
  zIndex: number[];
}

export interface NativePolygonBatchPayload {
  ids: string[];
  pointCounts: number[];
  points: number[];
  /** Holes per polygon; `holePointCounts` has one entry per hole. */
  holeCounts: number[];
  holePointCounts: number[];
  holePoints: number[];
  strokeColor: number[];
  strokeWidth: number[];
  fillColor: number[];
  geodesic: boolean[];
  zIndex: number[];
}

/**
 * Ground images are few and each carries an image, which native decodes with
 * the single-image codec, so a batch is a plain list of them.
 */
export interface NativeGroundImageBatchPayload {
  items: Array<ReturnType<typeof groundImageStateToNative>>;
}

export type NativeOverlayBatchPayload =
  | NativeCircleBatchPayload
  | NativePolylineBatchPayload
  | NativePolygonBatchPayload
  | NativeGroundImageBatchPayload;

/** One processColor() per distinct color string for the whole composition. */
export class NativeColorCache {
  private readonly values = new Map<string, number>();

  get(color: string | null | undefined, fallback: string): number {
    const key = color ?? fallback;
    let value = this.values.get(key);
    if (value === undefined) {
      value = toNativeColor(key) ?? toNativeColor(fallback) ?? 0;
      this.values.set(key, value);
    }
    return value;
  }
}

function toNativeColor(color: string): number | null {
  const value = processColor(color);
  return typeof value === 'number' ? value : null;
}

/** Splits `states` into batches by count and, for shapes, by vertex count. */
export function splitOverlayBatches<S>(
  states: S[],
  pointCount: (state: S) => number = () => 1
): S[][] {
  const batches: S[][] = [];
  let current: S[] = [];
  let points = 0;
  for (const state of states) {
    const count = pointCount(state);
    if (
      current.length > 0 &&
      (current.length >= NATIVE_OVERLAY_BATCH_SIZE || points + count > NATIVE_OVERLAY_BATCH_MAX_POINTS)
    ) {
      batches.push(current);
      current = [];
      points = 0;
    }
    current.push(state);
    points += count;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export function polylinePointCount(state: PolylineState): number {
  return state.points.length;
}

export function polygonPointCount(state: PolygonState): number {
  let count = state.points.length;
  for (const hole of state.holes) count += hole.length;
  return count;
}

function pushPoints(target: number[], points: readonly GeoPoint[]): void {
  for (const point of points) {
    target.push(point.latitude, point.longitude, point.altitude ?? 0);
  }
}

export function encodeCircleBatch(
  states: CircleState[],
  colors: NativeColorCache
): NativeCircleBatchPayload {
  const n = states.length;
  const payload: NativeCircleBatchPayload = {
    ids: new Array(n),
    centers: new Array(n * 3),
    radiusMeters: new Array(n),
    clickable: new Array(n),
    geodesic: new Array(n),
    strokeColor: new Array(n),
    strokeWidth: new Array(n),
    fillColor: new Array(n),
    zIndex: new Array(n),
  };
  for (let i = 0; i < n; i++) {
    const state = states[i];
    payload.ids[i] = state.id;
    payload.centers[i * 3] = state.center.latitude;
    payload.centers[i * 3 + 1] = state.center.longitude;
    payload.centers[i * 3 + 2] = state.center.altitude ?? 0;
    payload.radiusMeters[i] = state.radiusMeters;
    payload.clickable[i] = state.clickable;
    payload.geodesic[i] = state.geodesic;
    payload.strokeColor[i] = colors.get(state.strokeColor, '#FF0000');
    payload.strokeWidth[i] = state.strokeWidth;
    payload.fillColor[i] = colors.get(state.fillColor, 'rgba(255,255,255,0.5)');
    payload.zIndex[i] = state.zIndex ?? null;
  }
  return payload;
}

export function encodePolylineBatch(
  states: PolylineState[],
  colors: NativeColorCache
): NativePolylineBatchPayload {
  const n = states.length;
  const payload: NativePolylineBatchPayload = {
    ids: new Array(n),
    pointCounts: new Array(n),
    points: [],
    strokeColor: new Array(n),
    strokeWidth: new Array(n),
    geodesic: new Array(n),
    zIndex: new Array(n),
  };
  for (let i = 0; i < n; i++) {
    const state = states[i];
    payload.ids[i] = state.id;
    payload.pointCounts[i] = state.points.length;
    pushPoints(payload.points, state.points);
    payload.strokeColor[i] = colors.get(state.strokeColor, '#000000');
    payload.strokeWidth[i] = state.strokeWidth;
    payload.geodesic[i] = state.geodesic;
    payload.zIndex[i] = state.zIndex ?? 0;
  }
  return payload;
}

export function encodePolygonBatch(
  states: PolygonState[],
  colors: NativeColorCache
): NativePolygonBatchPayload {
  const n = states.length;
  const payload: NativePolygonBatchPayload = {
    ids: new Array(n),
    pointCounts: new Array(n),
    points: [],
    holeCounts: new Array(n),
    holePointCounts: [],
    holePoints: [],
    strokeColor: new Array(n),
    strokeWidth: new Array(n),
    fillColor: new Array(n),
    geodesic: new Array(n),
    zIndex: new Array(n),
  };
  for (let i = 0; i < n; i++) {
    const state = states[i];
    payload.ids[i] = state.id;
    payload.pointCounts[i] = state.points.length;
    pushPoints(payload.points, state.points);
    payload.holeCounts[i] = state.holes.length;
    for (const hole of state.holes) {
      payload.holePointCounts.push(hole.length);
      pushPoints(payload.holePoints, hole);
    }
    payload.strokeColor[i] = colors.get(state.strokeColor, '#000000');
    payload.strokeWidth[i] = state.strokeWidth;
    payload.fillColor[i] = colors.get(state.fillColor, 'transparent');
    payload.geodesic[i] = state.geodesic;
    payload.zIndex[i] = state.zIndex ?? 0;
  }
  return payload;
}

export function encodeGroundImageBatch(states: GroundImageState[]): NativeGroundImageBatchPayload {
  return { items: states.map(groundImageStateToNative) };
}

/** The single-image payload, shared with `updateGroundImage`. */
export function groundImageStateToNative(state: GroundImageState) {
  return {
    id: state.id,
    bounds: state.bounds,
    imageUrl: state.imageUrl,
    opacity: state.opacity,
    tileSize: state.tileSize,
  };
}
