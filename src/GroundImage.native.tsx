import React, { useEffect, useMemo, useRef } from 'react';
import { OwnedOverlays } from './OwnedOverlays';
import {
  createGroundImageState,
  GROUND_IMAGE_DEFAULT_TILE_SIZE,
  type GeoRectBounds,
  type GroundImageState,
  type OnGroundImageEventHandler,
  type Serializable,
} from '@mapconductor/js-sdk-core';
import { useMapViewScope } from './MapViewScope.native';

export interface GroundImageStateProps {
  state: GroundImageState;
  bounds?: never;
  imageUrl?: never;
}

function GroundImageWithState({ state }: GroundImageStateProps): null {
  const { groundImageCollector } = useMapViewScope();

  useEffect(() => {
    groundImageCollector.add(state);
  }, [state, groundImageCollector]);

  useEffect(
    () => () => {
      groundImageCollector.remove(state.id);
    },
    [state.id, groundImageCollector]
  );

  return null;
}

export interface GroundImageBoundsProps<TExtra extends Serializable = Serializable> {
  state?: never;
  bounds: GeoRectBounds;
  imageUrl: string;
  opacity?: number;
  tileSize?: number;
  id?: string | null;
  extra?: TExtra | null;
  onClick?: OnGroundImageEventHandler<TExtra> | null;
}

export type GroundImageProps = GroundImageStateProps | GroundImageBoundsProps;

export function GroundImage(props: GroundImageStateProps): null;
export function GroundImage<TExtra extends Serializable = Serializable>(props: GroundImageBoundsProps<TExtra>): React.ReactElement | null;
export function GroundImage(props: GroundImageProps): React.ReactElement | null {
  if (props.state === undefined) return <GroundImageFromBoundsProps {...props} />;
  return <GroundImageWithState state={props.state} />;
}

function GroundImageFromBoundsProps(
  props: GroundImageBoundsProps
): React.ReactElement | null {
  const stateRef = useRef<GroundImageState | null>(null);
  if (!stateRef.current) {
    stateRef.current = createGroundImageState({
      bounds: props.bounds,
      imageUrl: props.imageUrl,
      opacity: props.opacity ?? 1.0,
      tileSize: props.tileSize,
      id: props.id,
      extra: props.extra ?? null,
      onClick: props.onClick ?? null,
    });
  }
  const state = stateRef.current;

  useEffect(() => {
    if (state.bounds !== props.bounds) state.bounds = props.bounds;
  }, [state, props.bounds]);
  useEffect(() => {
    if (state.imageUrl !== props.imageUrl) state.imageUrl = props.imageUrl;
  }, [state, props.imageUrl]);
  useEffect(() => {
    const opacity = props.opacity ?? 1.0;
    if (state.opacity !== opacity) state.opacity = opacity;
  }, [state, props.opacity]);
  useEffect(() => {
    const tileSize = props.tileSize ?? GROUND_IMAGE_DEFAULT_TILE_SIZE;
    if (state.tileSize !== tileSize) state.tileSize = tileSize;
  }, [state, props.tileSize]);
  useEffect(() => {
    const extra = props.extra ?? null;
    if (state.extra !== extra) state.extra = extra;
  }, [state, props.extra]);
  useEffect(() => {
    const onClick = props.onClick ?? null;
    if (state.onClick !== onClick) state.onClick = onClick;
  }, [state, props.onClick]);

  return <GroundImageWithState state={state} />;
}

interface GroundImagesProps {
  /** An array or a collection that can be iterated again on remount. */
  states: Iterable<GroundImageState>;
}

/**
 * Efficiently registers many groundImages without per-groundImage effects, the same way
 * `<Markers>` does: one diff against the previous list and one collector update.
 * The native bridge then sends them in batches with an ACK per batch (see
 * `NativeOverlayBatch.ts`), so tens of thousands reach the map without one huge
 * bridge message. Mirrors `GroundImages(states)` on Android and iOS.
 *
 * Only this instance's ids are added and removed, so several `<GroundImages>` and
 * `<GroundImage>` can share one map; unmounting removes this instance's groundImages
 * and no others.
 */
export function GroundImages({ states }: GroundImagesProps): null {
  const { groundImageCollector } = useMapViewScope();
  const owned = useMemo(
    () => new OwnedOverlays(groundImageCollector, syncGroundImageState),
    [groundImageCollector]
  );

  useEffect(() => {
    owned.set(states);
  }, [states, owned]);

  useEffect(() => () => owned.clear(), [owned]);

  return null;
}

function syncGroundImageState(target: GroundImageState, source: GroundImageState): void {
  if (target.bounds !== source.bounds) target.bounds = source.bounds;
  if (target.imageUrl !== source.imageUrl) target.imageUrl = source.imageUrl;
  if (target.opacity !== source.opacity) target.opacity = source.opacity;
  if (target.tileSize !== source.tileSize) target.tileSize = source.tileSize;
  if (target.clickable !== source.clickable) target.clickable = source.clickable;
  if (target.extra !== source.extra) target.extra = source.extra;
  if (target.onClick !== source.onClick) target.onClick = source.onClick;
}
