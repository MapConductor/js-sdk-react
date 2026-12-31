import { useSyncExternalStore } from 'react';
import { mapViewStateInternal } from '@mapconductor/js-sdk-core';
import type { MapDesignTypeInterface, MapViewStateInterface } from '@mapconductor/js-sdk-core';

/**
 * Re-renders the calling component whenever `state`'s camera, design or
 * gesture settings change, so `state.cameraPosition` read in JSX is current.
 *
 * Every provider's state hook (`useGoogleMapViewState`, …) calls this for the
 * component that holds the state -- the way an iOS view holding the state as
 * `@StateObject` is re-evaluated on every `@Published` change. The camera is
 * the one the map reported: a `moveCameraTo` shows up here when the map has
 * moved, not when it was asked to, as on android and iOS.
 */
export function useObservedMapViewState(
  state: MapViewStateInterface<MapDesignTypeInterface<unknown>>,
): void {
  const internal = mapViewStateInternal(state);
  useSyncExternalStore(
    (listener) => internal.subscribe(listener),
    () => internal.getRevision(),
    () => internal.getRevision(),
  );
}
