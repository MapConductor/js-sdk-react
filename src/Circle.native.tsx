import React, { useEffect, useMemo, useRef } from 'react';
import { OwnedOverlays } from './OwnedOverlays';
import {
  createCircleState,
  type CircleState,
  type GeoPoint,
  type OnCircleEventHandler,
  type Serializable,
} from '@mapconductor/js-sdk-core';
import { useMapViewScope } from './MapViewScope.native';
import { useAddProgress, type AddProgressCallbacks } from './AddProgress';
import { useOverlayTileActivity } from './OverlayTileActivity';

export interface CircleStateProps {
  state: CircleState;
  center?: never;
  radiusMeters?: never;
}

function CircleWithState({ state }: CircleStateProps): null {
  const { circleCollector } = useMapViewScope();

  useEffect(() => {
    circleCollector.add(state);
  }, [state, circleCollector]);

  useEffect(
    () => () => {
      circleCollector.remove(state.id);
    },
    [state.id, circleCollector]
  );

  return null;
}

export interface CirclePositionProps<TExtra extends Serializable = Serializable> {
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

export type CircleProps = CircleStateProps | CirclePositionProps;

export function Circle(props: CircleStateProps): null;
export function Circle<TExtra extends Serializable = Serializable>(props: CirclePositionProps<TExtra>): React.ReactElement | null;
export function Circle(props: CircleProps): React.ReactElement | null {
  if (isCirclePositionProps(props)) return <CircleFromPositionProps {...props} />;
  return <CircleWithState state={props.state} />;
}

function isCirclePositionProps(props: CircleProps): props is CirclePositionProps {
  return props.state === undefined;
}

function CircleFromPositionProps(props: CirclePositionProps): React.ReactElement | null {
  const stateRef = useRef<CircleState | null>(null);
  if (!stateRef.current) {
    stateRef.current = createCircleState({
      center: props.center,
      radiusMeters: props.radiusMeters,
      id: props.id,
      strokeColor: props.strokeColor ?? '#FF0000',
      strokeWidth: props.strokeWidth ?? 1,
      fillColor: props.fillColor ?? 'rgba(255,255,255,0.5)',
      zIndex: props.zIndex ?? null,
      geodesic: props.geodesic ?? true,
      clickable: props.clickable ?? true,
      extra: props.extra ?? null,
      onClick: props.onClick ?? null,
    });
  }
  const state = stateRef.current;

  useEffect(() => {
    state.center = props.center;
  }, [state, props.center]);
  useEffect(() => {
    state.radiusMeters = props.radiusMeters;
  }, [state, props.radiusMeters]);
  useEffect(() => {
    state.strokeColor = props.strokeColor ?? '#FF0000';
  }, [state, props.strokeColor]);
  useEffect(() => {
    state.strokeWidth = props.strokeWidth ?? 1;
  }, [state, props.strokeWidth]);
  useEffect(() => {
    state.fillColor = props.fillColor ?? 'rgba(255,255,255,0.5)';
  }, [state, props.fillColor]);
  useEffect(() => {
    state.zIndex = props.zIndex ?? null;
  }, [state, props.zIndex]);
  useEffect(() => {
    state.geodesic = props.geodesic ?? true;
  }, [state, props.geodesic]);
  useEffect(() => {
    state.clickable = props.clickable ?? true;
  }, [state, props.clickable]);
  useEffect(() => {
    state.extra = props.extra ?? null;
  }, [state, props.extra]);
  useEffect(() => {
    state.onClick = props.onClick ?? null;
  }, [state, props.onClick]);

  return <CircleWithState state={state} />;
}

interface CirclesProps extends AddProgressCallbacks {
  /** An array or a collection that can be iterated again on remount. */
  states: Iterable<CircleState>;
}

/**
 * Efficiently registers many circles without per-circle effects, the same way
 * `<Markers>` does: one diff against the previous list and one collector update.
 * The native bridge then sends them in batches with an ACK per batch
 * (see `NativeOverlayBatch.ts`), so tens of thousands reach the map without one
 * huge bridge message. Mirrors `Circles(states)` on Android and iOS.
 *
 * Only this instance's ids are added and removed, so several `<Circles>` and
 * `<Circle>` can share one map; unmounting removes this instance's circles
 * and no others.
 */
export function Circles({ states, onAddStart, onAddProgress, onAddEnd }: CirclesProps): null {
  const { circleCollector } = useMapViewScope();
  const owned = useMemo(
    () => new OwnedOverlays(circleCollector, syncCircleState),
    [circleCollector]
  );

  const trackAdd = useAddProgress(
    { onAddStart, onAddProgress, onAddEnd },
    useOverlayTileActivity('circle')
  );

  useEffect(() => {
    const { added, removedIds } = owned.set(states);
    trackAdd(added, removedIds, owned.size);
  }, [states, owned, trackAdd]);

  useEffect(() => () => owned.clear(), [owned]);

  return null;
}

function syncCircleState(target: CircleState, source: CircleState): void {
  if (target.center !== source.center) target.center = source.center;
  if (target.radiusMeters !== source.radiusMeters) target.radiusMeters = source.radiusMeters;
  if (target.strokeColor !== source.strokeColor) target.strokeColor = source.strokeColor;
  if (target.strokeWidth !== source.strokeWidth) target.strokeWidth = source.strokeWidth;
  if (target.fillColor !== source.fillColor) target.fillColor = source.fillColor;
  if (target.geodesic !== source.geodesic) target.geodesic = source.geodesic;
  if (target.clickable !== source.clickable) target.clickable = source.clickable;
  if (target.zIndex !== source.zIndex) target.zIndex = source.zIndex;
  if (target.extra !== source.extra) target.extra = source.extra;
  if (target.onClick !== source.onClick) target.onClick = source.onClick;
}
