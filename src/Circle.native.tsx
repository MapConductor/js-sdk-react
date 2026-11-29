import React, { useEffect, useRef } from 'react';
import {
  createCircleState,
  type CircleState,
  type GeoPoint,
  type OnCircleEventHandler,
  type Serializable,
} from '@mapconductor/js-sdk-core';
import { useMapViewScope } from './MapViewScope.native';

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
