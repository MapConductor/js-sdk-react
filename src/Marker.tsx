import React, { useEffect, useRef } from 'react';
import { useMapViewScope } from './MapViewScope';
import { useAddProgress, type AddProgressCallbacks } from './AddProgress';
import {
  createMarkerState,
  type MarkerState,
  type Serializable,
  type MarkerAnimation,
  type MarkerIcon,
  type OnMarkerEventHandler,
  type GeoPoint,
} from '@mapconductor/js-sdk-core';

export interface MarkerStateProps {
    state: MarkerState;
    position?: never;
}

/** Registers a single marker. Mirrors `MarkerCompose.kt#Marker(state)`. */
function MarkerWithState({ state }: MarkerStateProps): null {
    const { markerCollector } = useMapViewScope();

    useEffect(() => {
        markerCollector.add(state);
    }, [state, markerCollector]);

    useEffect(() => {
        return () => { markerCollector.remove(state.id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.id, markerCollector]);

    return null;
}

interface MarkersProps extends AddProgressCallbacks {
    states: MarkerState[];
}

/**
 * Efficiently registers many markers without per-marker effects.
 * Mirrors `MarkerCompose.kt#Markers(states)`.
 */
export function Markers({ states, onAddStart, onAddProgress, onAddEnd }: MarkersProps): null {
    const { markerCollector } = useMapViewScope();
    const trackAdd = useAddProgress({ onAddStart, onAddProgress, onAddEnd });
    const stableStatesRef = useRef<Map<string, MarkerState>>(new Map());

    useEffect(() => {
        markerCollector.batchChanges(() => {
            const nextIds = new Set<string>();
            const added: MarkerState[] = [];
            for (const state of states) {
                nextIds.add(state.id);
                const stableState = stableStatesRef.current.get(state.id);
                if (!stableState) {
                    stableStatesRef.current.set(state.id, state);
                    added.push(state);
                } else {
                    syncMarkerState(stableState, state);
                }
            }

            // Remove only the ids this <Markers> instance owns. Using the
            // additive applyDiff() instead of replaceAll()/clear() lets several
            // <Markers>/<Marker> share one map's collector without wiping each
            // other's markers — replaceAll() clears the whole collection, so the
            // last <Markers> to run used to win and erase the rest.
            const removedIds: string[] = [];
            for (const id of stableStatesRef.current.keys()) {
                if (!nextIds.has(id)) removedIds.push(id);
            }
            for (const id of removedIds) stableStatesRef.current.delete(id);

            if (added.length > 0 || removedIds.length > 0) {
                markerCollector.applyDiff(added, removedIds);
            }
            trackAdd(added, removedIds, stableStatesRef.current.size);
        });
    }, [states, markerCollector, trackAdd]);

    useEffect(() => {
        const ownStates = stableStatesRef.current;
        return () => {
            // Remove only our own markers on unmount, never the whole collection.
            markerCollector.applyDiff([], [...ownStates.keys()]);
            ownStates.clear();
        };
    }, [markerCollector]);

    return null;
}

function syncMarkerState(target: MarkerState, source: MarkerState): void {
    if (!target.position.equals(source.position)) target.position = source.position;
    if (target.extra !== source.extra) target.extra = source.extra;
    if (target.icon !== source.icon) target.icon = source.icon;
    if (target.animation !== source.animation) target.animation = source.animation;
    if (target.clickable !== source.clickable) target.clickable = source.clickable;
    if (target.draggable !== source.draggable) target.draggable = source.draggable;
    if (target.zIndex !== source.zIndex) target.zIndex = source.zIndex;
    if (target.onClick !== source.onClick) target.onClick = source.onClick;
    if (target.onDragStart !== source.onDragStart) target.onDragStart = source.onDragStart;
    if (target.onDrag !== source.onDrag) target.onDrag = source.onDrag;
    if (target.onDragEnd !== source.onDragEnd) target.onDragEnd = source.onDragEnd;
    if (target.onAnimateStart !== source.onAnimateStart) target.onAnimateStart = source.onAnimateStart;
    if (target.onAnimateEnd !== source.onAnimateEnd) target.onAnimateEnd = source.onAnimateEnd;
    if (target.onAdded !== source.onAdded) target.onAdded = source.onAdded;
}

export interface MarkerPositionProps<TExtra extends Serializable = Serializable> {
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

export type MarkerProps = MarkerStateProps | MarkerPositionProps;

/**
 * Registers a single marker. Mirrors `MarkerCompose.kt#Marker(state)` and
 * `MarkerCompose.kt#Marker(position, ...)`.
 */
export function Marker(props: MarkerStateProps): null;
export function Marker<TExtra extends Serializable = Serializable>(props: MarkerPositionProps<TExtra>): React.ReactElement | null;
export function Marker(props: MarkerProps): React.ReactElement | null {
    if (isMarkerPositionProps(props)) {
        return <MarkerFromPositionProps {...props} />;
    }

    return <MarkerWithState state={props.state} />;
}

function isMarkerPositionProps(props: MarkerProps): props is MarkerPositionProps {
    return props.state === undefined;
}

/**
 * Convenience component: creates a MarkerState from props, then registers it.
 * Mirrors `MarkerCompose.kt#Marker(position, ...)`.
 */
function MarkerFromPositionProps(props: MarkerPositionProps): React.ReactElement | null {
    const stateRef = useRef<MarkerState | null>(null);
    if (!stateRef.current) {
        stateRef.current = createMarkerState({
            position: props.position,
            id: props.id,
            zIndex: props.zIndex ?? null,
            clickable: props.clickable ?? true,
            draggable: props.draggable ?? false,
            icon: props.icon ?? null,
            animation: props.animation ?? null,
            extra: props.extra ?? null,
            onClick: props.onClick ?? null,
            onDragStart: props.onDragStart ?? null,
            onDrag: props.onDrag ?? null,
            onDragEnd: props.onDragEnd ?? null,
            onAnimateStart: props.onAnimateStart ?? null,
            onAnimateEnd: props.onAnimateEnd ?? null,
        });
    }
    const state = stateRef.current;

    useEffect(() => { state.position = props.position; }, [state, props.position]);
    useEffect(() => { state.setClickable(props.clickable ?? true); }, [state, props.clickable]);
    useEffect(() => { state.setDraggable(props.draggable ?? false); }, [state, props.draggable]);
    useEffect(() => { state.setIcon(props.icon ?? null); }, [state, props.icon]);
    useEffect(() => { state.setZIndex(props.zIndex ?? null); }, [state, props.zIndex]);
    useEffect(() => { state.animation = props.animation ?? null; }, [state, props.animation]);
    useEffect(() => { state.extra = props.extra ?? null; }, [state, props.extra]);
    useEffect(() => { state.onClick = props.onClick ?? null; }, [state, props.onClick]);
    useEffect(() => { state.onDragStart = props.onDragStart ?? null; }, [state, props.onDragStart]);
    useEffect(() => { state.onDrag = props.onDrag ?? null; }, [state, props.onDrag]);
    useEffect(() => { state.onDragEnd = props.onDragEnd ?? null; }, [state, props.onDragEnd]);
    useEffect(() => { state.onAnimateStart = props.onAnimateStart ?? null; }, [state, props.onAnimateStart]);
    useEffect(() => { state.onAnimateEnd = props.onAnimateEnd ?? null; }, [state, props.onAnimateEnd]);

    return <MarkerWithState state={state} />;
}
