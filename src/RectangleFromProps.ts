import { useEffect, useRef } from 'react';
import {
  createRectangleState,
  type GeoRectBounds,
  type OnRectangleEventHandler,
  type RectangleState,
  type Serializable,
} from '@mapconductor/js-sdk-core';

/** The props of `<Rectangle bounds={...} />`, as both entry points declare them. */
interface RectangleOptions<TExtra extends Serializable = Serializable> {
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

/** The polygon a rectangle is drawn with. */
export const rectanglePolygon = (state: RectangleState) => state.polygon;

/**
 * The state behind `<Rectangle bounds={...} />`: made once, then each prop
 * that changes is assigned to it, so the rectangle changes in place, as
 * `<Polygon points={...} />` does. `id` is read once.
 */
export function useRectangleFromProps(props: RectangleOptions): RectangleState {
    const stateRef = useRef<RectangleState | null>(null);
    if (!stateRef.current) {
        stateRef.current = createRectangleState({
            bounds: props.bounds,
            id: props.id,
            strokeColor: props.strokeColor,
            strokeWidth: props.strokeWidth,
            fillColor: props.fillColor,
            clickable: props.clickable,
            zIndex: props.zIndex,
            extra: props.extra ?? null,
            onClick: props.onClick ?? null,
        });
    }
    const state = stateRef.current;

    // Assigning bounds with the same corners redraws nothing: the polygon
    // compares the points it is given with the ones it has.
    useEffect(() => { state.bounds = props.bounds; }, [state, props.bounds]);
    useEffect(() => {
        const strokeColor = props.strokeColor ?? '#000000';
        if (state.strokeColor !== strokeColor) state.strokeColor = strokeColor;
    }, [state, props.strokeColor]);
    useEffect(() => {
        const strokeWidth = props.strokeWidth ?? 1;
        if (state.strokeWidth !== strokeWidth) state.strokeWidth = strokeWidth;
    }, [state, props.strokeWidth]);
    useEffect(() => {
        const fillColor = props.fillColor ?? 'transparent';
        if (state.fillColor !== fillColor) state.fillColor = fillColor;
    }, [state, props.fillColor]);
    useEffect(() => {
        const clickable = props.clickable ?? true;
        if (state.clickable !== clickable) state.clickable = clickable;
    }, [state, props.clickable]);
    useEffect(() => {
        const zIndex = props.zIndex ?? 0;
        if (state.zIndex !== zIndex) state.zIndex = zIndex;
    }, [state, props.zIndex]);
    useEffect(() => {
        const extra = props.extra ?? null;
        if (state.extra !== extra) state.extra = extra;
    }, [state, props.extra]);
    useEffect(() => { state.onClick = props.onClick ?? null; }, [state, props.onClick]);

    return state;
}
