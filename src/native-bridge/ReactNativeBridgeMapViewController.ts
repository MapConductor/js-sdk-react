/**
 * React Native の全プロバイダで共有するブリッジ用コントローラ。
 *
 * RN のコントローラは「JS の状態をネイティブへ送り、ネイティブのイベントを
 * コアへ戻す」だけで、地図エンジンには一切触れない。したがって処理は
 * プロバイダに依らず完全に同一で、違うのはネイティブビューの ref 型だけ。
 * かつては 4 プロバイダがこのファイルの写しを各自持っており、
 * 直すたびに 4 箇所を直す必要があった。
 *
 * プロバイダ側はこれを継承（または型エイリアス）するだけでよい:
 *
 * ```ts
 * export class FooViewController extends ReactNativeBridgeMapViewController<FooViewRef> {}
 * ```
 */
import type React from 'react';
import type { HostComponent, NativeMethods } from 'react-native';
import { findNodeHandle, processColor, UIManager } from 'react-native';
import {
  BaseMapViewController,
  type CircleCapable,
  type CircleState,
  type GeoPoint,
  type GeoRectBounds,
  type GroundImageCapable,
  type GroundImageState,
  type MarkerAnimationOverlayHost,
  type OverlayKind,
  type TileActivity,
  type MarkerCapable,
  type MarkerState,
  type MapCameraPosition,
  type MapViewControllerInterface,
  type OnMarkerEventHandler,
  type OnGroundImageEventHandler,
  type OnCircleEventHandler,
  type OnPolygonEventHandler,
  type OnPolylineEventHandler,
  type PolygonCapable,
  type PolygonState,
  type PolylineCapable,
  type PolylineState,
  type RasterLayerCapable,
  type RasterLayerState,
  type NativeMapExtensionCapable,
  type NativeMapExtensionDescriptor,
  type NativeMapExtensionEvent,
  type NativeMapExtensionEventHandler,
  wrapClickedPoint,
  type MapUISettings,
} from '@mapconductor/js-sdk-core';
import { ReactNativeMapViewHolder } from './ReactNativeMapViewHolder';
import { markerStateToNative } from './markerStateToNative';
import {
  createNativeMarkerIconRegistry,
  encodeMarkerBatch,
  NATIVE_MARKER_BATCH_SIZE,
} from '../marker/NativeMarkerBatch';
import {
  encodeCircleBatch,
  encodeGroundImageBatch,
  encodePolygonBatch,
  encodePolylineBatch,
  groundImageStateToNative,
  NativeColorCache,
  polygonPointCount,
  polylinePointCount,
  splitOverlayBatches,
  type NativeOverlayKind,
} from './NativeOverlayBatch';
import { NativeOverlayCompositionChannel } from './NativeOverlayComposition';

/**
 * ネイティブビューの ref。`requireNativeComponent` が返すホストコンポーネントの
 * ref はすべてこの形なので、プロバイダ固有の型エイリアスはこれを満たす。
 * `findNodeHandle` に渡せることを型で保証するために制約として使う。
 */
// eslint-disable-next-line typescript/no-explicit-any
export type NativeViewRef = React.ComponentRef<HostComponent<any>> & NativeMethods;

export class ReactNativeBridgeMapViewController<ViewRef extends NativeViewRef>
  extends BaseMapViewController
  implements
    MapViewControllerInterface,
    CircleCapable,
    GroundImageCapable,
    MarkerCapable,
    PolygonCapable,
    PolylineCapable,
    RasterLayerCapable,
    NativeMapExtensionCapable
{
  readonly holder: ReactNativeMapViewHolder<ViewRef>;
  private cameraPosition: MapCameraPosition;
  private mapLoaded = false;
  private markerCompositionGeneration = 0;
  private activeMarkerComposition: number | null = null;
  private pendingMarkerComposition: MarkerState[] | null = null;
  private markerBatchAck: MarkerBatchAck | null = null;
  private readonly pendingMarkerUpdates = new Set<string>();
  private readonly markerStates = new Map<string, MarkerState>();
  private readonly circleStates = new Map<string, CircleState>();
  private readonly groundImageStates = new Map<string, GroundImageState>();
  private readonly polygonStates = new Map<string, PolygonState>();
  private readonly polylineStates = new Map<string, PolylineState>();
  private readonly rasterLayerStates = new Map<string, RasterLayerState>();
  private readonly nativeColors = new NativeColorCache();
  /**
   * Circles, polylines, polygons and ground images travel like markers: in
   * batches, each acknowledged by native, then one commit. See
   * `NativeOverlayComposition.ts`.
   */
  private readonly circleComposition = this.overlayChannel<CircleState>('circle', {
    states: this.circleStates,
    split: (states) => splitOverlayBatches(states),
    encodeBatch: (batch) => encodeCircleBatch(batch, this.nativeColors),
    sendUpdate: (state) => this.dispatchCommand('updateCircle', [circleStateToNative(state)]),
  });
  private readonly polylineComposition = this.overlayChannel<PolylineState>('polyline', {
    states: this.polylineStates,
    split: (states) => splitOverlayBatches(states, polylinePointCount),
    encodeBatch: (batch) => encodePolylineBatch(batch, this.nativeColors),
    sendUpdate: (state) => this.dispatchCommand('updatePolyline', [polylineStateToNative(state)]),
  });
  private readonly polygonComposition = this.overlayChannel<PolygonState>('polygon', {
    states: this.polygonStates,
    split: (states) => splitOverlayBatches(states, polygonPointCount),
    encodeBatch: (batch) => encodePolygonBatch(batch, this.nativeColors),
    sendUpdate: (state) => this.dispatchCommand('updatePolygon', [polygonStateToNative(state)]),
  });
  private readonly groundImageComposition = this.overlayChannel<GroundImageState>('groundImage', {
    states: this.groundImageStates,
    split: (states) => splitOverlayBatches(states),
    encodeBatch: (batch) => encodeGroundImageBatch(batch),
    sendUpdate: (state) =>
      this.dispatchCommand('updateGroundImage', [groundImageStateToNative(state)]),
  });
  private pendingRasterLayers: Array<ReturnType<typeof rasterLayerStateToNative>> | null = null;
  private markerClickListener: OnMarkerEventHandler | null = null;
  private circleClickListener: OnCircleEventHandler | null = null;
  private groundImageClickListener: OnGroundImageEventHandler | null = null;
  private markerDragStartListener: OnMarkerEventHandler | null = null;
  private markerDragListener: OnMarkerEventHandler | null = null;
  private markerDragEndListener: OnMarkerEventHandler | null = null;
  private markerAnimateStartListener: OnMarkerEventHandler | null = null;
  private markerAnimateEndListener: OnMarkerEventHandler | null = null;
  private polygonClickListener: OnPolygonEventHandler | null = null;
  private polylineClickListener: OnPolylineEventHandler | null = null;
  private readonly nativeMapExtensionEventHandlers = new Map<
    string,
    NativeMapExtensionEventHandler
  >();

  constructor(
    private readonly nativeRef: React.RefObject<ViewRef | null>,
    cameraPosition: MapCameraPosition
  ) {
    super();
    this.cameraPosition = cameraPosition;
    this.holder = new ReactNativeMapViewHolder<ViewRef>(nativeRef);
  }

  async clearOverlays(): Promise<void> {
    this.cancelMarkerComposition();
    this.pendingMarkerUpdates.clear();
    this.markerStates.clear();
    this.circleStates.clear();
    this.groundImageStates.clear();
    this.polygonStates.clear();
    this.polylineStates.clear();
    this.rasterLayerStates.clear();
    this.cancelOverlayCompositions();
    this.pendingRasterLayers = this.mapLoaded ? null : [];
    this.dispatchCommand('clearOverlays', []);
  }

  async moveCamera(position: MapCameraPosition): Promise<boolean> {
    this.cameraPosition = position;
    this.dispatchCommand('moveCamera', [position]);
    return true;
  }

  async animateCamera(position: MapCameraPosition, durationMillis: number): Promise<boolean> {
    this.cameraPosition = position;
    this.dispatchCommand('animateCamera', [position, durationMillis]);
    return true;
  }

  async fitBounds(bounds: GeoRectBounds, padding: number): Promise<boolean> {
    if (bounds.isEmpty) return false;
    this.dispatchCommand('fitBounds', [
      { southWest: bounds.southWest, northEast: bounds.northEast },
      padding,
    ]);
    return true;
  }

  getCameraPosition(): MapCameraPosition | null {
    return this.cameraPosition;
  }

  /**
   * ジェスチャ設定をネイティブへ転送する。web 版が地図エンジンへ直接適用するのに対し、
   * RN はネイティブのコントローラが `applyUISettings` を持つのでブリッジ 1 本で済む。
   */
  applyUISettings(settings: MapUISettings): void {
    this.dispatchCommand('applyUISettings', [
      {
        scrollGesture: settings.scrollGesture,
        zoomGesture: settings.zoomGesture,
        rotateGesture: settings.rotateGesture,
        tiltGesture: settings.tiltGesture,
      },
    ]);
  }


  async compositionMarkers(data: MarkerState[]): Promise<void> {
    const generation = ++this.markerCompositionGeneration;
    this.cancelMarkerBatchAck();
    this.activeMarkerComposition = null;
    this.pendingMarkerComposition = data;
    this.pendingMarkerUpdates.clear();
    this.markerStates.clear();
    data.forEach((state) => this.markerStates.set(state.id, state));
    if (this.mapLoaded) {
      await this.startPendingMarkerComposition(generation);
    }
  }

  async updateMarker(state: MarkerState): Promise<void> {
    this.markerStates.set(state.id, state);
    if (this.pendingMarkerComposition !== null || this.activeMarkerComposition !== null) {
      this.pendingMarkerUpdates.add(state.id);
      return;
    }
    this.dispatchCommand('updateMarker', [markerStateToNative(state)]);
  }

  async compositionPolylines(data: PolylineState[]): Promise<void> {
    this.polylineStates.clear();
    data.forEach((state) => this.polylineStates.set(state.id, state));
    await this.polylineComposition.compose(data);
  }

  async compositionCircles(data: CircleState[]): Promise<void> {
    this.circleStates.clear();
    data.forEach((state) => this.circleStates.set(state.id, state));
    await this.circleComposition.compose(data);
  }

  async updateCircle(state: CircleState): Promise<void> {
    this.circleStates.set(state.id, state);
    this.circleComposition.update(state);
  }

  hasCircle(state: CircleState): boolean {
    return this.circleStates.has(state.id);
  }

  setOnCircleClickListener(listener: OnCircleEventHandler | null): void {
    this.circleClickListener = listener;
  }

  async compositionGroundImages(data: GroundImageState[]): Promise<void> {
    this.groundImageStates.clear();
    data.forEach((state) => this.groundImageStates.set(state.id, state));
    await this.groundImageComposition.compose(data);
  }

  async updateGroundImage(state: GroundImageState): Promise<void> {
    this.groundImageStates.set(state.id, state);
    this.groundImageComposition.update(state);
  }

  hasGroundImage(state: GroundImageState): boolean {
    return this.groundImageStates.has(state.id);
  }

  setOnGroundImageClickListener(listener: OnGroundImageEventHandler | null): void {
    this.groundImageClickListener = listener;
  }

  async compositionPolygons(data: PolygonState[]): Promise<void> {
    this.polygonStates.clear();
    data.forEach((state) => this.polygonStates.set(state.id, state));
    await this.polygonComposition.compose(data);
  }

  async updatePolygon(state: PolygonState): Promise<void> {
    this.polygonStates.set(state.id, state);
    this.polygonComposition.update(state);
  }

  hasPolygon(state: PolygonState): boolean {
    return this.polygonStates.has(state.id);
  }

  setOnPolygonClickListener(listener: OnPolygonEventHandler | null): void {
    this.polygonClickListener = listener;
  }

  async updatePolyline(state: PolylineState): Promise<void> {
    this.polylineStates.set(state.id, state);
    this.polylineComposition.update(state);
  }

  hasPolyline(state: PolylineState): boolean {
    return this.polylineStates.has(state.id);
  }

  setOnPolylineClickListener(listener: OnPolylineEventHandler | null): void {
    this.polylineClickListener = listener;
  }

  async compositionRasterLayers(data: RasterLayerState[]): Promise<void> {
    this.rasterLayerStates.clear();
    data.forEach((state) => this.rasterLayerStates.set(state.id, state));
    const payload = data.map(rasterLayerStateToNative);
    if (!this.mapLoaded) {
      this.pendingRasterLayers = payload;
      return;
    }
    this.dispatchCommand('compositionRasterLayers', [payload]);
  }

  async updateRasterLayer(state: RasterLayerState): Promise<void> {
    this.rasterLayerStates.set(state.id, state);
    if (!this.mapLoaded) {
      this.pendingRasterLayers = Array.from(this.rasterLayerStates.values()).map(
        rasterLayerStateToNative
      );
      return;
    }
    this.dispatchCommand('updateRasterLayer', [rasterLayerStateToNative(state)]);
  }

  hasRasterLayer(state: RasterLayerState): boolean {
    return this.rasterLayerStates.has(state.id);
  }

  upsertNativeMapExtension(
    extension: NativeMapExtensionDescriptor,
    eventHandler?: NativeMapExtensionEventHandler | null
  ): void {
    if (eventHandler) {
      this.nativeMapExtensionEventHandlers.set(extension.id, eventHandler);
    } else {
      this.nativeMapExtensionEventHandlers.delete(extension.id);
    }
    this.dispatchCommand('upsertNativeMapExtension', [
      extension.id,
      extension.type,
      extension.payload,
    ]);
  }

  removeNativeMapExtension(extensionId: string): void {
    this.nativeMapExtensionEventHandlers.delete(extensionId);
    this.dispatchCommand('removeNativeMapExtension', [extensionId]);
  }

  onNativeMapExtensionEvent(event: NativeMapExtensionEvent): void {
    this.nativeMapExtensionEventHandlers.get(event.extensionId)?.(event);
  }

  hasMarker(state: MarkerState): boolean {
    return this.markerStates.has(state.id);
  }

  setOnMarkerClickListener(listener: OnMarkerEventHandler | null): void {
    this.markerClickListener = listener;
  }

  setOnMarkerDragStart(listener: OnMarkerEventHandler | null): void {
    this.markerDragStartListener = listener;
  }

  setOnMarkerDrag(listener: OnMarkerEventHandler | null): void {
    this.markerDragListener = listener;
  }

  setOnMarkerDragEnd(listener: OnMarkerEventHandler | null): void {
    this.markerDragEndListener = listener;
  }

  setOnMarkerAnimateStart(listener: OnMarkerEventHandler | null): void {
    this.markerAnimateStartListener = listener;
  }

  setOnMarkerAnimateEnd(listener: OnMarkerEventHandler | null): void {
    this.markerAnimateEndListener = listener;
  }

  setMarkerAnimationOverlayHost(_host: MarkerAnimationOverlayHost | null): void {}

  override setMapInitializedListener(listener: (() => void) | null): void {
    super.setMapInitializedListener(listener);
    if (listener && this.mapLoaded) listener();
  }

  destroy(): void {
    // 基底の overlayControllers（JS 拡張が registerOverlayController したもの）を先に破棄する
    super.destroy();
    this.cancelMarkerComposition();
    this.pendingMarkerUpdates.clear();
    this.cancelOverlayCompositions();
    this.circleStates.clear();
    this.circleClickListener = null;
    this.groundImageStates.clear();
    this.groundImageClickListener = null;
    this.polygonStates.clear();
    this.polygonClickListener = null;
    this.polylineStates.clear();
    this.polylineClickListener = null;
    this.nativeMapExtensionEventHandlers.clear();
    this.setCameraMoveStartListener(null);
    this.setCameraMoveListener(null);
    this.setCameraMoveEndListener(null);
    this.setMapClickListener(null);
    this.setMapLongClickListener(null);
    this.setMapInitializedListener(null);
  }

  onNativeMapLoaded(): void {
    this.mapLoaded = true;
    this.circleComposition.onMapLoaded();
    this.groundImageComposition.onMapLoaded();
    this.polygonComposition.onMapLoaded();
    this.polylineComposition.onMapLoaded();
    if (this.pendingRasterLayers) {
      this.dispatchCommand('compositionRasterLayers', [this.pendingRasterLayers]);
      this.pendingRasterLayers = null;
    }
    this.notifyMapInitialized();
    void this.startPendingMarkerComposition(this.markerCompositionGeneration);
  }

  onNativeMarkerCompositionBatchProcessed(generation: number, sequence: number): void {
    const ack = this.markerBatchAck;
    if (!ack || ack.generation !== generation || ack.sequence !== sequence) return;
    clearTimeout(ack.timeout);
    this.markerBatchAck = null;
    ack.resolve(true);
  }

  /**
   * Busy while circles, polylines, polygons or ground images are on their way
   * to native: what the collections' onAddStart / onAddEnd follow (see
   * `useOverlayTileActivity`), as a web tiler's activity is.
   */
  overlayTileActivity(kind: OverlayKind): TileActivity | null {
    return this.overlayChannelFor(kind as NativeOverlayKind)?.activity ?? null;
  }

  onNativeOverlayCompositionBatchProcessed(
    kind: NativeOverlayKind,
    generation: number,
    sequence: number
  ): void {
    this.overlayChannelFor(kind)?.onAck(generation, sequence);
  }

  onNativeMapClick(point: GeoPoint): void {
    this.notifyMapClick(point);
  }

  onNativeMapLongClick(point: GeoPoint): void {
    this.notifyMapLongClick(point);
  }

  onNativeMarkerClick(markerId: string): void {
    const state = this.markerStates.get(markerId);
    if (!state) return;
    state.onClick?.(state);
    this.markerClickListener?.(state);
  }

  onNativeCircleClick(circleId: string, clicked: GeoPoint): void {
    const state = this.circleStates.get(circleId);
    if (!state) return;
    const event = { state, clicked: wrapClickedPoint(clicked) };
    state.onClick?.(event);
    this.circleClickListener?.(event);
  }

  onNativeGroundImageClick(groundImageId: string, clicked: GeoPoint): void {
    const state = this.groundImageStates.get(groundImageId);
    if (!state) return;
    const event = { state, clicked: wrapClickedPoint(clicked) };
    state.onClick?.(event);
    this.groundImageClickListener?.(event);
  }

  onNativePolylineClick(polylineId: string, clicked: GeoPoint): void {
    const state = this.polylineStates.get(polylineId);
    if (!state) return;
    const event = { state, clicked: wrapClickedPoint(clicked) };
    state.onClick?.(event);
    this.polylineClickListener?.(event);
  }

  onNativePolygonClick(polygonId: string, clicked: GeoPoint): void {
    const state = this.polygonStates.get(polygonId);
    if (!state) return;
    const event = { state, clicked: wrapClickedPoint(clicked) };
    state.onClick?.(event);
    this.polygonClickListener?.(event);
  }

  onNativeMarkerDragStart(markerId: string, point: GeoPoint): void {
    const state = this.markerStates.get(markerId);
    if (!state) return;
    state.position = point;
    state.onDragStart?.(state);
    this.markerDragStartListener?.(state);
  }

  onNativeMarkerDrag(markerId: string, point: GeoPoint): void {
    const state = this.markerStates.get(markerId);
    if (!state) return;
    state.position = point;
    state.onDrag?.(state);
    this.markerDragListener?.(state);
  }

  onNativeMarkerDragEnd(markerId: string, point: GeoPoint): void {
    const state = this.markerStates.get(markerId);
    if (!state) return;
    state.position = point;
    state.onDragEnd?.(state);
    this.markerDragEndListener?.(state);
  }

  onNativeMarkerAnimateStart(markerId: string): void {
    const state = this.markerStates.get(markerId);
    if (!state) return;
    state.onAnimateStart?.(state);
    this.markerAnimateStartListener?.(state);
  }

  onNativeMarkerAnimateEnd(markerId: string): void {
    const state = this.markerStates.get(markerId);
    if (!state) return;
    state.animate(null);
    state.onAnimateEnd?.(state);
    this.markerAnimateEndListener?.(state);
  }

  onNativeCameraMoveStart(camera: MapCameraPosition): void {
    this.cameraPosition = camera;
    this.notifyCameraMoveStart(camera);
  }

  onNativeCameraMove(camera: MapCameraPosition): void {
    this.cameraPosition = camera;
    this.notifyCameraMove(camera);
  }

  onNativeCameraMoveEnd(camera: MapCameraPosition): void {
    this.cameraPosition = camera;
    this.notifyCameraMoveEnd(camera);
  }

  private dispatchCommand(commandName: string, args: unknown[]): void {
    const node = findNodeHandle(this.nativeRef.current);
    if (!node) return;
    UIManager.dispatchViewManagerCommand(node, commandName, args);
  }

  private overlayChannel<S extends { id: string }>(
    kind: NativeOverlayKind,
    options: Omit<
      ConstructorParameters<typeof NativeOverlayCompositionChannel<S>>[1],
      'dispatch' | 'isMapLoaded'
    >
  ): NativeOverlayCompositionChannel<S> {
    return new NativeOverlayCompositionChannel<S>(kind, {
      ...options,
      dispatch: (command, args) => this.dispatchCommand(command, args),
      isMapLoaded: () => this.mapLoaded,
    });
  }

  private overlayChannelFor(
    kind: NativeOverlayKind
  ): Pick<NativeOverlayCompositionChannel<never>, 'onAck' | 'activity'> | null {
    switch (kind) {
      case 'circle':
        return this.circleComposition;
      case 'polyline':
        return this.polylineComposition;
      case 'polygon':
        return this.polygonComposition;
      case 'groundImage':
        return this.groundImageComposition;
      default:
        return null;
    }
  }

  private cancelOverlayCompositions(): void {
    this.circleComposition.cancel();
    this.groundImageComposition.cancel();
    this.polygonComposition.cancel();
    this.polylineComposition.cancel();
  }

  private flushPendingMarkerUpdates(): void {
    this.pendingMarkerUpdates.forEach((id) => {
      const state = this.markerStates.get(id);
      if (state) this.dispatchCommand('updateMarker', [markerStateToNative(state)]);
    });
    this.pendingMarkerUpdates.clear();
  }

  private async startPendingMarkerComposition(generation: number): Promise<void> {
    if (!this.mapLoaded || generation !== this.markerCompositionGeneration) return;
    const data = this.pendingMarkerComposition;
    if (!data) return;
    this.pendingMarkerComposition = null;
    this.activeMarkerComposition = generation;
    const iconRegistry = createNativeMarkerIconRegistry(data);
    this.dispatchCommand('beginMarkerComposition', [generation, iconRegistry.icons]);

    let sequence = 0;
    for (let offset = 0; offset < data.length; offset += NATIVE_MARKER_BATCH_SIZE) {
      if (generation !== this.markerCompositionGeneration) return;
      const batch = data.slice(offset, offset + NATIVE_MARKER_BATCH_SIZE);
      const payload = encodeMarkerBatch(batch, iconRegistry);
      const ack = this.waitForMarkerBatchAck(generation, sequence);
      this.dispatchCommand('appendMarkerComposition', [generation, sequence, payload]);
      if (!(await ack)) return;
      sequence++;
    }

    if (generation !== this.markerCompositionGeneration) return;
    this.dispatchCommand('commitMarkerComposition', [generation]);
    this.activeMarkerComposition = null;
    this.flushPendingMarkerUpdates();
  }

  private waitForMarkerBatchAck(generation: number, sequence: number): Promise<boolean> {
    this.cancelMarkerBatchAck();
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        if (this.markerBatchAck?.generation !== generation) return;
        this.markerBatchAck = null;
        resolve(false);
      }, MARKER_BATCH_ACK_TIMEOUT_MS);
      this.markerBatchAck = { generation, sequence, timeout, resolve };
    });
  }

  private cancelMarkerBatchAck(): void {
    const ack = this.markerBatchAck;
    if (!ack) return;
    clearTimeout(ack.timeout);
    this.markerBatchAck = null;
    ack.resolve(false);
  }

  private cancelMarkerComposition(): void {
    this.markerCompositionGeneration++;
    this.activeMarkerComposition = null;
    this.pendingMarkerComposition = null;
    this.cancelMarkerBatchAck();
  }
}

const MARKER_BATCH_ACK_TIMEOUT_MS = 30_000;

interface MarkerBatchAck {
  generation: number;
  sequence: number;
  timeout: ReturnType<typeof setTimeout>;
  resolve: (processed: boolean) => void;
}

function rasterLayerStateToNative(state: RasterLayerState) {
  return {
    id: state.id,
    source: state.source,
    opacity: state.opacity,
    visible: state.visible,
    zIndex: state.zIndex,
    userAgent: state.userAgent,
    debug: state.debug,
    extraHeaders: state.extraHeaders,
  };
}

function polylineStateToNative(state: PolylineState) {
  return {
    id: state.id,
    points: state.points,
    strokeColor: processColor(state.strokeColor) ?? processColor('#000000'),
    strokeWidth: state.strokeWidth,
    geodesic: state.geodesic,
    zIndex: state.zIndex,
  };
}

function polygonStateToNative(state: PolygonState) {
  return {
    id: state.id,
    points: state.points,
    holes: state.holes,
    strokeColor: processColor(state.strokeColor) ?? processColor('#000000'),
    strokeWidth: state.strokeWidth,
    fillColor: processColor(state.fillColor) ?? processColor('transparent'),
    geodesic: state.geodesic,
    zIndex: state.zIndex,
  };
}

function circleStateToNative(state: CircleState) {
  return {
    id: state.id,
    center: state.center,
    radiusMeters: state.radiusMeters,
    clickable: state.clickable,
    geodesic: state.geodesic,
    strokeColor: processColor(state.strokeColor) ?? processColor('#FF0000'),
    strokeWidth: state.strokeWidth,
    fillColor: processColor(state.fillColor) ?? processColor('rgba(255,255,255,0.5)'),
    zIndex: state.zIndex,
  };
}
