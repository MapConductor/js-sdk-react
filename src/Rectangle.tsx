import React from 'react';
import type {
    GeoRectBounds,
    OnRectangleEventHandler,
    RectangleState,
    Serializable,
} from '@mapconductor/js-sdk-core';
import type { AddProgressCallbacks } from './AddProgress';
import { useMapViewScope } from './MapViewScope';
import { Polygon } from './Polygon';
import { usePolygonCollection } from './PolygonCollection';
import { useRectangleFromProps } from './RectangleFromProps';

import { polygonOf } from '@mapconductor/js-sdk-core';
export interface RectangleStateProps {
    state: RectangleState;
    bounds?: never;
}

export interface RectangleBoundsProps<TExtra extends Serializable = Serializable> {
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

export type RectangleProps = RectangleStateProps | RectangleBoundsProps;

export interface RectanglesProps extends AddProgressCallbacks {
    states: readonly RectangleState[];
}

/**
 * Puts a rectangle on the map. With `state`, assigning its properties
 * (`bounds` among them) changes it in place; with `bounds` and the other
 * props, a state is made once and each changed prop is assigned to it.
 * Mirrors `RectangleComponent.kt#Rectangle(state)` and
 * `RectangleComponent.kt#Rectangle(bounds, ...)`. It is drawn as a polygon.
 */
export function Rectangle(props: RectangleStateProps): React.ReactElement;
export function Rectangle<TExtra extends Serializable = Serializable>(props: RectangleBoundsProps<TExtra>): React.ReactElement;
export function Rectangle(props: RectangleProps): React.ReactElement {
    if (props.state === undefined) return <RectangleFromBoundsProps {...props} />;
    return <Polygon state={props.state.polygon} />;
}

function RectangleFromBoundsProps(props: RectangleBoundsProps): React.ReactElement {
    const state = useRectangleFromProps(props);
    return <Polygon state={state.polygon} />;
}

/**
 * Efficiently add many rectangles without one component per rectangle, as
 * `<Polygons>` does for polygons; `onAddStart`, `onAddProgress` and
 * `onAddEnd` mean what they mean there. Mirrors
 * `RectangleComponent.kt#Rectangles(states)`.
 */
export function Rectangles({ states, onAddStart, onAddProgress, onAddEnd }: RectanglesProps): null {
    const { polygonCollector } = useMapViewScope();
    usePolygonCollection(polygonCollector, states, polygonOf, { onAddStart, onAddProgress, onAddEnd });
    return null;
}
