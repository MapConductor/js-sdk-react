import React, { useEffect, useRef } from 'react';
import { useMapViewScope } from './MapViewScope';
import {
  createGroundImageState,
  GROUND_IMAGE_DEFAULT_TILE_SIZE,
  type GroundImageState,
  type OnGroundImageEventHandler,
  type GeoRectBounds,
  type Serializable,
} from '@mapconductor/js-sdk-core';

export interface GroundImageStateProps {
    state: GroundImageState;
    bounds?: never;
    imageUrl?: never;
}

/** Registers a ground image overlay. Mirrors `GroundImageComponent.kt#GroundImage(state)`. */
function GroundImageWithState({ state }: GroundImageStateProps): null {
    const { groundImageCollector } = useMapViewScope();

    useEffect(() => {
        groundImageCollector.add(state);
    }, [state, groundImageCollector]);

    useEffect(() => {
        return () => { groundImageCollector.remove(state.id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.id, groundImageCollector]);

    return null;
}

export interface GroundImageBoundsProps<TExtra extends Serializable = Serializable> {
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
export type GroundImageProps = GroundImageStateProps | GroundImageBoundsProps;

export function GroundImage(props: GroundImageStateProps): null;
export function GroundImage<TExtra extends Serializable = Serializable>(props: GroundImageBoundsProps<TExtra>): React.ReactElement | null;
export function GroundImage(props: GroundImageProps): React.ReactElement | null {
    if (isGroundImageBoundsProps(props)) {
        return <GroundImageFromBoundsProps {...props} />;
    }

    return <GroundImageWithState state={props.state} />;
}

function isGroundImageBoundsProps(props: GroundImageProps): props is GroundImageBoundsProps {
    return props.state === undefined;
}

function GroundImageFromBoundsProps(props: GroundImageBoundsProps): React.ReactElement | null {
    const stateRef = useRef<GroundImageState | null>(null);
    if (!stateRef.current) {
        stateRef.current = createGroundImageState({
            bounds: props.bounds,
            imageUrl: props.imageUrl,
            opacity: props.opacity ?? 1.0,
            tileSize: props.tileSize,
            clickable: props.clickable ?? true,
            id: props.id,
            extra: props.extra ?? null,
            onClick: props.onClick ?? null,
        });
    }
    const state = stateRef.current;

    useEffect(() => { state.bounds = props.bounds; }, [state, props.bounds]);
    useEffect(() => { state.imageUrl = props.imageUrl; }, [state, props.imageUrl]);
    useEffect(() => { state.opacity = props.opacity ?? 1.0; }, [state, props.opacity]);
    useEffect(() => { state.tileSize = props.tileSize ?? GROUND_IMAGE_DEFAULT_TILE_SIZE; }, [state, props.tileSize]);
    useEffect(() => { state.clickable = props.clickable ?? true; }, [state, props.clickable]);
    useEffect(() => { state.extra = props.extra ?? null; }, [state, props.extra]);
    useEffect(() => { state.onClick = props.onClick ?? null; }, [state, props.onClick]);

    return <GroundImageWithState state={state} />;
}
