import { useEffect, useRef } from 'react';
import { unionHolesInPlace, type OverlayCollector, type PolygonState, syncPolygonState } from '@mapconductor/js-sdk-core';
import { useAddProgress, type AddProgressCallbacks } from './AddProgress';
import { useOverlayTileActivity } from './OverlayTileActivity';

/**
 * The body of `<Polygons>`, shared with `<Rectangles>`, whose states are drawn
 * by the polygons they hold (`polygonOf`). Mirrors android-sdk's internal
 * `PolygonCollection`. Progress is tracked on the polygons, since those are
 * what reach the map.
 *
 * Only the ids this collection added are added and removed, so several
 * collections and single polygons can share one map's collector. A polygon
 * whose id stays from one list to the next keeps its first object, which takes
 * the new values in place.
 */
export function usePolygonCollection<S>(
    polygonCollector: OverlayCollector<PolygonState>,
    states: readonly S[],
    polygonOf: (state: S) => PolygonState,
    { onAddStart, onAddProgress, onAddEnd }: AddProgressCallbacks,
): void {
    const trackAdd = useAddProgress({ onAddStart, onAddProgress, onAddEnd }, useOverlayTileActivity('polygon'));
    const stableStatesRef = useRef<Map<string, PolygonState>>(new Map());
    const polygonOfRef = useRef(polygonOf);
    polygonOfRef.current = polygonOf;

    useEffect(() => {
        polygonCollector.batchChanges(() => {
            const nextIds = new Set<string>();
            const added: PolygonState[] = [];
            for (const source of states) {
                const state = polygonOfRef.current(source);
                nextIds.add(state.id);
                const stableState = stableStatesRef.current.get(state.id);
                if (!stableState) {
                    if (state.holes.length > 1) unionHolesInPlace(state);
                    stableStatesRef.current.set(state.id, state);
                    added.push(state);
                } else if (stableState !== state) {
                    syncPolygonState(stableState, state);
                }
            }

            // Remove only the ids this instance owns, as <Markers> does, so
            // several <Polygons>/<Polygon> can share one map's collector.
            const removedIds: string[] = [];
            for (const id of stableStatesRef.current.keys()) {
                if (!nextIds.has(id)) removedIds.push(id);
            }
            for (const id of removedIds) stableStatesRef.current.delete(id);

            if (added.length > 0 || removedIds.length > 0) {
                polygonCollector.applyDiff(added, removedIds);
            }
            trackAdd(added, removedIds, stableStatesRef.current.size);
        });
    }, [states, polygonCollector, trackAdd]);

    useEffect(() => {
        const ownStates = stableStatesRef.current;
        return () => {
            // Remove only our own polygons on unmount, never the whole collection.
            polygonCollector.applyDiff([], [...ownStates.keys()]);
            ownStates.clear();
        };
    }, [polygonCollector]);
}
