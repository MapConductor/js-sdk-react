import { useCallback, useEffect, useRef, useState } from 'react';
import {
    AddProgressTracker,
    subscribeOverlaysAdded,
    type AddProgressCallbacks,
    type TileActivity,
} from '@mapconductor/js-sdk-core';

export type { AddProgressCallbacks };

/**
 * Tracks the states one collection hands over. Call the returned function from
 * the effect that hands a list to the collector, with the states it added, the
 * ids it removed and how many states the collection now has. With `activity`
 * (see `useOverlayTileActivity`), it also follows the map's tiler for this
 * kind of overlay: busy while it draws tiles.
 */
export function useAddProgress({ onAddStart, onAddProgress, onAddEnd }: AddProgressCallbacks, activity?: TileActivity | null) {
    const callbacks = useRef<AddProgressCallbacks>({});
    callbacks.current = { onAddStart, onAddProgress, onAddEnd };
    const wanted = onAddStart != null || onAddProgress != null || onAddEnd != null;
    const [tracker] = useState(() => new AddProgressTracker(() => callbacks.current));

    useEffect(() => {
        if (!wanted) return;
        const unsubscribeAdded = subscribeOverlaysAdded(states => tracker.arrived(states));
        const unsubscribeDelivered = subscribeOverlaysDelivered(states => tracker.arrived(states));
        return () => {
            unsubscribeAdded();
            unsubscribeDelivered();
        };
    }, [wanted, tracker]);

    useEffect(() => {
        if (!wanted || !activity) return;
        tracker.drawingChanged(activity.active);
        const unsubscribe = activity.subscribe(busy => tracker.drawingChanged(busy));
        return () => {
            unsubscribe();
            tracker.drawingChanged(false);
        };
    }, [wanted, activity, tracker]);

    useEffect(() => () => tracker.dispose(), [tracker]);

    return useCallback(
        (added: readonly { id: string }[], removedIds: readonly string[], size: number) => {
            if (wanted) tracker.track(added, removedIds, size);
        },
        [wanted, tracker],
    );
}

const deliveredListeners = new Set<(states: readonly object[]) => void>();

/**
 * States that native has received, for progress only: the React Native bridge
 * sends a large list in batches, and native puts the whole list on the map at
 * once at the end (the bridge's tile activity stays busy until then, so
 * `onAddEnd` waits for it). Unlike `notifyOverlaysAdded`, this does not call
 * the states' `onAdded`.
 *
 * @internal
 */
export function notifyOverlaysDelivered(states: readonly object[]): void {
    if (states.length === 0) return;
    for (const listener of [...deliveredListeners]) listener(states);
}

function subscribeOverlaysDelivered(listener: (states: readonly object[]) => void): () => void {
    deliveredListeners.add(listener);
    return () => {
        deliveredListeners.delete(listener);
    };
}
