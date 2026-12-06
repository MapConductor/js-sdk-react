import { A as AddProgressCallbacks } from './MapServiceRegistryContext-D7CzOR6m.js';
export { M as MapContext, a as MapContextInternal, b as MapContextValue, c as MapServiceRegistryProvider, d as createMapContextValue, m as mapContextInternal, u as useMapLoaded, e as useMapServiceRegistry } from './MapServiceRegistryContext-D7CzOR6m.js';
import { M as MapViewScope } from './MapViewScope-dLRR3Goj.js';
export { a as MapViewScopeProvider } from './MapViewScope-dLRR3Goj.js';
import * as React from 'react';
import React__default, { CSSProperties, ReactNode } from 'react';
import { MarkerState, Serializable, GeoPoint, MarkerIcon, MarkerAnimation, OnMarkerEventHandler, CircleState, OnCircleEventHandler, PolygonState, OnPolygonEventHandler, GeoRectBounds, RectangleState, OnRectangleEventHandler, PolylineState, OnPolylineEventHandler, GroundImageState, OnGroundImageEventHandler, RasterLayerState, RasterLayerSource, MapCameraPosition, AttributionRule, Offset, MarkerAnimationOverlayEntry } from '@mapconductor/js-sdk-core';
export { I as InfoBubbleEntry, M as MarkerAnimationStore } from './MarkerAnimationStore-Dm7KU-2L.js';

interface MarkerStateProps {
    state: MarkerState;
    position?: never;
}
interface MarkersProps extends AddProgressCallbacks {
    states: MarkerState[];
}
/**
 * Efficiently registers many markers without per-marker effects.
 * Mirrors `MarkerCompose.kt#Markers(states)`.
 */
declare function Markers({ states, onAddStart, onAddProgress, onAddEnd }: MarkersProps): null;
interface MarkerPositionProps<TExtra extends Serializable = Serializable> {
    state?: never;
    position: GeoPoint;
    id?: string | null;
    zIndex?: number | null;
    clickable?: boolean;
    draggable?: boolean;
    icon?: MarkerIcon | null;
    animation?: MarkerAnimation | null;
    extra?: TExtra | null;
    onClick?: OnMarkerEventHandler<TExtra> | null;
    onDragStart?: OnMarkerEventHandler<TExtra> | null;
    onDrag?: OnMarkerEventHandler<TExtra> | null;
    onDragEnd?: OnMarkerEventHandler<TExtra> | null;
    onAnimateStart?: OnMarkerEventHandler<TExtra> | null;
    onAnimateEnd?: OnMarkerEventHandler<TExtra> | null;
}
type MarkerProps = MarkerStateProps | MarkerPositionProps;
/**
 * Registers a single marker. Mirrors `MarkerCompose.kt#Marker(state)` and
 * `MarkerCompose.kt#Marker(position, ...)`.
 */
declare function Marker(props: MarkerStateProps): null;
declare function Marker<TExtra extends Serializable = Serializable>(props: MarkerPositionProps<TExtra>): React__default.ReactElement | null;

interface CircleStateProps {
    state: CircleState;
    center?: never;
    radiusMeters?: never;
}
interface CirclesProps extends AddProgressCallbacks {
    /** An array or a collection that can be iterated again on remount. */
    states: Iterable<CircleState>;
}
/**
 * Efficiently registers many circles without per-circle effects.
 * Mirrors `CircleCompose.kt#Circles(states)`, `<Polylines>` and `<Polygons>`.
 *
 * Only this instance's ids are added and removed, so several `<Circles>` and
 * `<Circle>` can share one map; unmounting removes this instance's circles
 * and no others. A state whose id stays from one list to the next keeps its
 * first object, which takes the new values in place.
 */
declare function Circles({ states, onAddStart, onAddProgress, onAddEnd }: CirclesProps): null;
interface CirclePositionProps<TExtra extends Serializable = Serializable> {
    state?: never;
    center: GeoPoint;
    radiusMeters: number;
    id?: string | null;
    strokeColor?: string;
    strokeWidth?: number;
    fillColor?: string;
    zIndex?: number | null;
    geodesic?: boolean;
    clickable?: boolean;
    extra?: TExtra | null;
    onClick?: OnCircleEventHandler<TExtra> | null;
}
type CircleProps = CircleStateProps | CirclePositionProps;
/**
 * Registers a single circle. Mirrors `CircleCompose.kt#Circle(state)` and
 * `CircleCompose.kt#Circle(center, ...)`.
 */
declare function Circle(props: CircleStateProps): null;
declare function Circle<TExtra extends Serializable = Serializable>(props: CirclePositionProps<TExtra>): React__default.ReactElement | null;

interface PolygonStateProps {
    state: PolygonState;
    points?: never;
    bounds?: never;
}
interface PolygonsProps extends AddProgressCallbacks {
    states: PolygonState[];
}
/**
 * Efficiently registers many polygons without per-polygon effects.
 * Mirrors `PolygonComponent.kt#Polygons(states)` and the `<Markers>` collection.
 */
declare function Polygons({ states, onAddStart, onAddProgress, onAddEnd }: PolygonsProps): null;
interface PolygonCommonProps<TExtra extends Serializable = Serializable> {
    id?: string | null;
    strokeColor?: string;
    strokeWidth?: number;
    fillColor?: string;
    geodesic?: boolean;
    clickable?: boolean;
    zIndex?: number;
    extra?: TExtra | null;
    onClick?: OnPolygonEventHandler<TExtra> | null;
}
interface PolygonPointsProps<TExtra extends Serializable = Serializable> extends PolygonCommonProps<TExtra> {
    state?: never;
    points: GeoPoint[];
    holes?: GeoPoint[][];
    bounds?: never;
}
interface PolygonBoundsProps<TExtra extends Serializable = Serializable> extends PolygonCommonProps<TExtra> {
    state?: never;
    points?: never;
    holes?: never;
    bounds: GeoRectBounds;
}
type PolygonProps = PolygonStateProps | PolygonPointsProps | PolygonBoundsProps;
/**
 * Registers a single polygon. Mirrors `PolygonComponent.kt#Polygon(state)`,
 * `PolygonComponent.kt#Polygon(points, ...)`, and
 * `PolygonComponent.kt#Polygon(bounds, ...)`.
 */
declare function Polygon(props: PolygonStateProps): null;
declare function Polygon<TExtra extends Serializable = Serializable>(props: PolygonPointsProps<TExtra>): React__default.ReactElement | null;
declare function Polygon<TExtra extends Serializable = Serializable>(props: PolygonBoundsProps<TExtra>): React__default.ReactElement | null;

interface RectangleStateProps {
    state: RectangleState;
    bounds?: never;
}
interface RectangleBoundsProps<TExtra extends Serializable = Serializable> {
    state?: never;
    bounds: GeoRectBounds;
    id?: string | null;
    strokeColor?: string;
    strokeWidth?: number;
    fillColor?: string;
    clickable?: boolean;
    zIndex?: number;
    extra?: TExtra | null;
    onClick?: OnRectangleEventHandler<TExtra> | null;
}
type RectangleProps = RectangleStateProps | RectangleBoundsProps;
interface RectanglesProps extends AddProgressCallbacks {
    states: readonly RectangleState[];
}
/**
 * Puts a rectangle on the map. With `state`, assigning its properties
 * (`bounds` among them) changes it in place; with `bounds` and the other
 * props, a state is made once and each changed prop is assigned to it.
 * Mirrors `RectangleComponent.kt#Rectangle(state)` and
 * `RectangleComponent.kt#Rectangle(bounds, ...)`. It is drawn as a polygon.
 */
declare function Rectangle(props: RectangleStateProps): React__default.ReactElement;
declare function Rectangle<TExtra extends Serializable = Serializable>(props: RectangleBoundsProps<TExtra>): React__default.ReactElement;
/**
 * Efficiently add many rectangles without one component per rectangle, as
 * `<Polygons>` does for polygons; `onAddStart`, `onAddProgress` and
 * `onAddEnd` mean what they mean there. Mirrors
 * `RectangleComponent.kt#Rectangles(states)`.
 */
declare function Rectangles({ states, onAddStart, onAddProgress, onAddEnd }: RectanglesProps): null;

interface PolylineStateProps {
    state: PolylineState;
    points?: never;
    bounds?: never;
}
interface PolylinesProps extends AddProgressCallbacks {
    states: readonly PolylineState[];
}
/**
 * Efficiently registers many polylines without per-polyline effects.
 * Mirrors `PolylineComponent.kt#Polylines(states)` and `<Polygons>`.
 *
 * Only this instance's ids are added and removed, so several `<Polylines>` and
 * `<Polyline>` can share one map; unmounting removes this instance's polylines
 * and no others. A state whose id stays from one list to the next keeps its
 * first object, which takes the new values in place.
 */
declare function Polylines({ states, onAddStart, onAddProgress, onAddEnd }: PolylinesProps): null;
interface PolylineCommonProps<TExtra extends Serializable = Serializable> {
    id?: string | null;
    strokeColor?: string;
    strokeWidth?: number;
    geodesic?: boolean;
    clickable?: boolean;
    zIndex?: number;
    extra?: TExtra | null;
    onClick?: OnPolylineEventHandler<TExtra> | null;
}
interface PolylinePointsProps<TExtra extends Serializable = Serializable> extends PolylineCommonProps<TExtra> {
    state?: never;
    points: GeoPoint[];
    bounds?: never;
}
interface PolylineBoundsProps<TExtra extends Serializable = Serializable> extends PolylineCommonProps<TExtra> {
    state?: never;
    points?: never;
    bounds: GeoRectBounds;
}
type PolylineProps = PolylineStateProps | PolylinePointsProps | PolylineBoundsProps;
/**
 * Registers a single polyline. Mirrors `PolylineComponent.kt#Polyline(state)`,
 * `PolylineComponent.kt#Polyline(points, ...)`, and
 * `PolylineComponent.kt#Polyline(bounds, ...)`.
 */
declare function Polyline(props: PolylineStateProps): null;
declare function Polyline<TExtra extends Serializable = Serializable>(props: PolylinePointsProps<TExtra>): React__default.ReactElement | null;
declare function Polyline<TExtra extends Serializable = Serializable>(props: PolylineBoundsProps<TExtra>): React__default.ReactElement | null;

interface GroundImageStateProps {
    state: GroundImageState;
    bounds?: never;
    imageUrl?: never;
}
interface GroundImageBoundsProps<TExtra extends Serializable = Serializable> {
    state?: never;
    bounds: GeoRectBounds;
    imageUrl: string;
    opacity?: number;
    tileSize?: number;
    clickable?: boolean;
    id?: string | null;
    extra?: TExtra | null;
    onClick?: OnGroundImageEventHandler<TExtra> | null;
}
/**
 * Registers a ground image overlay. Mirrors
 * `GroundImageComponent.kt#GroundImage(state)` and
 * `GroundImageComponent.kt#GroundImage(bounds, image, ...)` (web port uses imageUrl instead of Drawable).
 */
type GroundImageProps = GroundImageStateProps | GroundImageBoundsProps;
declare function GroundImage(props: GroundImageStateProps): null;
declare function GroundImage<TExtra extends Serializable = Serializable>(props: GroundImageBoundsProps<TExtra>): React__default.ReactElement | null;

interface RasterLayerStateProps {
    state: RasterLayerState;
    source?: never;
}
interface RasterLayerSourceProps {
    state?: never;
    source: RasterLayerSource;
    opacity?: number;
    visible?: boolean;
    zIndex?: number;
    userAgent?: string;
    id?: string | null;
    extraHeaders?: Record<string, string> | null;
    debug?: boolean;
}
/**
 * Registers a raster tile layer. Mirrors `RasterLayerComponent.kt#RasterLayer(state)`
 * and `RasterLayerComponent.kt#RasterLayer(source, ...)`.
 */
type RasterLayerProps = RasterLayerStateProps | RasterLayerSourceProps;
declare function RasterLayer(props: RasterLayerStateProps): null;
declare function RasterLayer(props: RasterLayerSourceProps): React__default.ReactElement | null;

interface MapAttributionOverlayProps {
    scope: MapViewScope;
    camera: MapCameraPosition;
    designAttributionRules?: readonly AttributionRule[];
    style?: CSSProperties;
}
declare function MapAttributionOverlay({ scope, camera, designAttributionRules, style, }: MapAttributionOverlayProps): React.JSX.Element | null;

/**
 * How the bubble looks. Each one left out falls back to its `--mc-bubble-*`
 * custom property, so it can be set from CSS instead; one given here wins over
 * the CSS. Lengths are px.
 */
interface InfoBubbleStyleProps {
    bubbleColor?: string;
    borderColor?: string;
    /** 枠線の太さ(px)。android の borderWidth / ios の borderWidth と同一契約。 */
    borderWidth?: number;
    contentPadding?: number;
    cornerRadius?: number;
    tailSize?: number;
    /**
     * Web only. Added to the bubble's element, next to `mc-info-bubble`. The
     * children sit directly inside it, so `.my-bubble h1` reaches them and
     * `color` set on the class is inherited.
     */
    className?: string;
    children: ReactNode;
}
interface InfoBubbleMarkerProps extends InfoBubbleStyleProps {
    /** Anchor the bubble to a marker (tracks the marker's position/icon). */
    marker: MarkerState;
    position?: never;
}
interface InfoBubblePositionProps extends InfoBubbleStyleProps {
    marker?: never;
    /** Anchor the bubble to an arbitrary geo position. */
    position: GeoPoint;
}
/**
 * Props for {@link InfoBubble}: pass exactly one of `marker` or `position`.
 * The two forms mirror Compose/iOS's overloaded `InfoBubble(marker:)` /
 * `InfoBubble(position:)`.
 */
type InfoBubbleProps = InfoBubbleMarkerProps | InfoBubblePositionProps;
/**
 * Draws a styled speech-bubble anchored to either a marker (`marker` prop) or an
 * arbitrary geo position (`position` prop). Mirrors the overloaded
 * `InfoBubbleCompose.kt#InfoBubble(marker, ...)` / `InfoBubble(position, ...)`.
 */
declare function InfoBubble(props: InfoBubbleProps): null;
interface InfoBubbleCustomProps {
    marker: MarkerState;
    tailOffset: Offset;
    /**
     * Web only. Put on the element that holds the children, as
     * `mc-info-bubble-custom <className>`. The SDK gives that element no look of
     * its own; it is there so the content can be styled from one class.
     */
    className?: string;
    children: ReactNode;
}
/** Registers a fully custom bubble content. Mirrors `InfoBubbleCompose.kt#InfoBubbleCustom`. */
declare function InfoBubbleCustom({ marker, tailOffset, className, children }: InfoBubbleCustomProps): null;

interface InfoBubbleOverlayProps {
    /** Screen pixel offset of the anchor point (marker position projected to screen). */
    positionOffset: Offset;
    /** Pixel size of the associated icon. */
    iconSize: {
        width: number;
        height: number;
    };
    /** Normalised anchor point within the icon that aligns to the map position (0–1). */
    iconOffset: Offset;
    /** Normalised point within the icon that the info bubble connects to (0–1). */
    infoAnchorOffset: Offset;
    /** Normalised connection point within the bubble content (0–1). */
    tailOffset: Offset;
    children: ReactNode;
    style?: CSSProperties;
}
/**
 * Positions its children at the correct screen coordinates relative to a map marker.
 * Mirrors `InfoBubbleOverlay` from `InfoWindowOverlay.kt`.
 */

interface InfoBubbleStyleValues {
    bubbleColor?: string;
    borderColor?: string;
    borderWidth?: number;
    contentPadding?: number;
    cornerRadius?: number;
    tailSize?: number;
}

interface DrawInfoBubbleProps extends InfoBubbleStyleValues {
    /** Added to the bubble's class list, next to `mc-info-bubble`. */
    className?: string;
    children: ReactNode;
}
/**
 * The bubble itself: one div, its tail drawn by `::before` and `::after`.
 *
 * No style attribute anywhere, so an app's stylesheet reaches every part of it.
 * The look comes from `--mc-bubble-*` custom properties (see infoBubbleStyles);
 * a prop that is given wins over them, one that is left out leaves them in
 * charge. The children sit directly inside, so `.my-bubble h1` and
 * `.my-bubble > h1` both reach them and `color` set on the class is inherited.
 *
 * The tail hangs below the box, inside its bottom margin, so the element's
 * outer box ends at the tail's tip — which is where InfoBubbleOverlay puts the
 * anchor.
 */
declare function DrawInfoBubble({ className, children, ...values }: DrawInfoBubbleProps): React.JSX.Element;

type ResolveScreenOffset = (entry: MarkerAnimationOverlayEntry) => Offset | null | Promise<Offset | null>;
/**
 * Screen-space marker-animation overlay: a sibling layer sandwiched between
 * the native map view and InfoBubbles (same DOM position both render into).
 * Renders nothing while no animation is in flight.
 */
declare function MarkerAnimationLayer({ entries, resolveScreenOffset, }: {
    entries: MarkerAnimationOverlayEntry[];
    resolveScreenOffset: ResolveScreenOffset;
}): React.JSX.Element | null;

export { AddProgressCallbacks, Circle, Circles, DrawInfoBubble, GroundImage, InfoBubble, InfoBubbleCustom, InfoBubbleOverlay, MapAttributionOverlay, MapViewScope, Marker, MarkerAnimationLayer, Markers, Polygon, Polygons, Polyline, Polylines, RasterLayer, Rectangle, Rectangles };
export type { CirclePositionProps, CircleProps, CircleStateProps, GroundImageBoundsProps, GroundImageProps, GroundImageStateProps, InfoBubbleProps, MapAttributionOverlayProps, MarkerPositionProps, MarkerProps, MarkerStateProps, PolygonBoundsProps, PolygonPointsProps, PolygonProps, PolygonStateProps, PolylineBoundsProps, PolylinePointsProps, PolylineProps, PolylineStateProps, RasterLayerProps, RasterLayerSourceProps, RasterLayerStateProps, RectangleBoundsProps, RectangleProps, RectangleStateProps, RectanglesProps };
