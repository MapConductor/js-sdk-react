import React, { useEffect, useMemo, useRef } from 'react';
import { OwnedOverlays } from './OwnedOverlays';
import {
  createPolylineState,
  fromLatLng,
  type GeoPoint,
  type GeoRectBounds,
  type OnPolylineEventHandler,
  type PolylineState,
  type Serializable,
} from '@mapconductor/js-sdk-core';
import { useMapViewScope } from './MapViewScope.native';
import { useAddProgress, type AddProgressCallbacks } from './AddProgress';
import { useOverlayTileActivity } from './OverlayTileActivity';

export interface PolylineStateProps {
  state: PolylineState;
  points?: never;
  bounds?: never;
}

function PolylineWithState({ state }: PolylineStateProps): null {
  const { polylineCollector } = useMapViewScope();

  useEffect(() => {
    polylineCollector.add(state);
  }, [state, polylineCollector]);

  useEffect(
    () => () => {
      polylineCollector.remove(state.id);
    },
    [state.id, polylineCollector]
  );

  return null;
}

interface PolylineCommonProps<TExtra extends Serializable = Serializable> {
  id?: string | null;
  strokeColor?: string;
  strokeWidth?: number;
  geodesic?: boolean;
  zIndex?: number;
  extra?: TExtra | null;
  onClick?: OnPolylineEventHandler<TExtra> | null;
}

export interface PolylinePointsProps<TExtra extends Serializable = Serializable> extends PolylineCommonProps<TExtra> {
  state?: never;
  points: GeoPoint[];
  bounds?: never;
}

export interface PolylineBoundsProps<TExtra extends Serializable = Serializable> extends PolylineCommonProps<TExtra> {
  state?: never;
  points?: never;
  bounds: GeoRectBounds;
}

export type PolylineProps = PolylineStateProps | PolylinePointsProps | PolylineBoundsProps;

export function Polyline(props: PolylineStateProps): null;
export function Polyline<TExtra extends Serializable = Serializable>(props: PolylinePointsProps<TExtra>): React.ReactElement | null;
export function Polyline<TExtra extends Serializable = Serializable>(props: PolylineBoundsProps<TExtra>): React.ReactElement | null;
export function Polyline(props: PolylineProps): React.ReactElement | null {
  if (isPolylinePointsProps(props)) {
    return <PolylineFromPointsProps {...props} />;
  }
  if (isPolylineBoundsProps(props)) {
    return <PolylineFromBoundsProps {...props} />;
  }

  return <PolylineWithState state={props.state} />;
}

function isPolylinePointsProps(props: PolylineProps): props is PolylinePointsProps {
  return props.state === undefined && props.points !== undefined;
}

function isPolylineBoundsProps(props: PolylineProps): props is PolylineBoundsProps {
  return props.state === undefined && props.bounds !== undefined;
}

function PolylineFromPointsProps(props: PolylinePointsProps): React.ReactElement | null {
  const stateRef = useRef<PolylineState | null>(null);
  if (!stateRef.current) {
    stateRef.current = createPolylineState({
      points: props.points,
      id: props.id,
      strokeColor: props.strokeColor ?? '#000000',
      strokeWidth: props.strokeWidth ?? 1,
      geodesic: props.geodesic ?? false,
      zIndex: props.zIndex ?? 0,
      extra: props.extra ?? null,
      onClick: props.onClick ?? null,
    });
  }
  const state = stateRef.current;

  useEffect(() => {
    if (state.points !== props.points) state.points = props.points;
  }, [state, props.points]);
  useEffect(() => {
    const strokeColor = props.strokeColor ?? '#000000';
    if (state.strokeColor !== strokeColor) state.strokeColor = strokeColor;
  }, [state, props.strokeColor]);
  useEffect(() => {
    const strokeWidth = props.strokeWidth ?? 1;
    if (state.strokeWidth !== strokeWidth) state.strokeWidth = strokeWidth;
  }, [state, props.strokeWidth]);
  useEffect(() => {
    const geodesic = props.geodesic ?? false;
    if (state.geodesic !== geodesic) state.geodesic = geodesic;
  }, [state, props.geodesic]);
  useEffect(() => {
    const zIndex = props.zIndex ?? 0;
    if (state.zIndex !== zIndex) state.zIndex = zIndex;
  }, [state, props.zIndex]);
  useEffect(() => {
    const extra = props.extra ?? null;
    if (state.extra !== extra) state.extra = extra;
  }, [state, props.extra]);
  useEffect(() => {
    const onClick = props.onClick ?? null;
    if (state.onClick !== onClick) state.onClick = onClick;
  }, [state, props.onClick]);

  return <PolylineWithState state={state} />;
}

function PolylineFromBoundsProps({ bounds, ...rest }: PolylineBoundsProps): React.ReactElement | null {
  const ne = bounds.northEast;
  const sw = bounds.southWest;
  if (!ne || !sw) return null;

  const points: GeoPoint[] = [
    ne,
    fromLatLng({ latitude: sw.latitude, longitude: ne.longitude }),
    sw,
    fromLatLng({ latitude: ne.latitude, longitude: sw.longitude }),
    ne,
  ];

  return <PolylineFromPointsProps points={points} {...rest} />;
}

interface PolylinesProps extends AddProgressCallbacks {
  /** An array or a collection that can be iterated again on remount. */
  states: Iterable<PolylineState>;
}

/**
 * Efficiently registers many polylines without per-polyline effects, the same way
 * `<Markers>` does: one diff against the previous list and one collector update.
 * The native bridge then sends them in batches with an ACK per batch (see
 * `NativeOverlayBatch.ts`), so tens of thousands reach the map without one huge
 * bridge message. Mirrors `Polylines(states)` on Android and iOS.
 *
 * Only this instance's ids are added and removed, so several `<Polylines>` and
 * `<Polyline>` can share one map; unmounting removes this instance's polylines
 * and no others.
 */
export function Polylines({ states, onAddStart, onAddProgress, onAddEnd }: PolylinesProps): null {
  const { polylineCollector } = useMapViewScope();
  const owned = useMemo(
    () => new OwnedOverlays(polylineCollector, syncPolylineState),
    [polylineCollector]
  );

  const trackAdd = useAddProgress(
    { onAddStart, onAddProgress, onAddEnd },
    useOverlayTileActivity('polyline')
  );

  useEffect(() => {
    const { added, removedIds } = owned.set(states);
    trackAdd(added, removedIds, owned.size);
  }, [states, owned, trackAdd]);

  useEffect(() => () => owned.clear(), [owned]);

  return null;
}

function syncPolylineState(target: PolylineState, source: PolylineState): void {
  if (target.points !== source.points) target.points = source.points;
  if (target.strokeColor !== source.strokeColor) target.strokeColor = source.strokeColor;
  if (target.strokeWidth !== source.strokeWidth) target.strokeWidth = source.strokeWidth;
  if (target.geodesic !== source.geodesic) target.geodesic = source.geodesic;
  if (target.clickable !== source.clickable) target.clickable = source.clickable;
  if (target.zIndex !== source.zIndex) target.zIndex = source.zIndex;
  if (target.extra !== source.extra) target.extra = source.extra;
  if (target.onClick !== source.onClick) target.onClick = source.onClick;
}
