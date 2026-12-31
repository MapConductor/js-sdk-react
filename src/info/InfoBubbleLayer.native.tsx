import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Offset } from '@mapconductor/js-sdk-core';
import { markerIconExtentPx } from '@mapconductor/js-sdk-core';
import type { MapViewScope } from '../MapViewScope.native';
import type { InfoBubbleEntry } from './InfoBubbleEntry';
import { InfoBubbleOverlay } from './InfoBubbleOverlay.native';
import { stackInfoBubbles } from './InfoBubbleStacking';

export type MarkerScreenPositionMap = ReadonlyMap<string, Offset>;
export type InfoBubbleScreenPositionMap = ReadonlyMap<string, Offset>;
export interface InfoBubblePositionRequest {
  id: string;
  latitude: number;
  longitude: number;
  altitude?: number | null;
}

export function InfoBubbleLayer({
  scope,
  markerScreenPositions,
  infoBubbleScreenPositions,
  onPositionRequestsChange,
}: {
  scope: MapViewScope;
  markerScreenPositions: MarkerScreenPositionMap;
  infoBubbleScreenPositions: InfoBubbleScreenPositionMap;
  onPositionRequestsChange?: (positions: InfoBubblePositionRequest[]) => void;
}) {
  const [entries, setEntries] = useState<InfoBubbleEntry[]>([]);

  useEffect(() => {
    return scope.bubbleCollector.subscribe((map) => setEntries(Array.from(map.values())));
  }, [scope]);

  const positionRequests = useMemo(
    () =>
      entries.map((entry) => {
        const position = entry.positionProvider();
        return {
          id: entry.id,
          latitude: position.latitude,
          longitude: position.longitude,
          altitude: position.altitude ?? null,
        };
      }),
    [entries]
  );

  useEffect(() => {
    onPositionRequestsChange?.(positionRequests);
  }, [onPositionRequestsChange, positionRequests]);

  if (entries.length === 0) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {/* Stacked as their markers (north up: this layer is not told the camera's heading). */}
      {stackInfoBubbles(entries, null).map((entry) => {
        const markerId = entry.markerId ?? entry.id;
        const offset = infoBubbleScreenPositions.get(entry.id) ?? markerScreenPositions.get(markerId);
        if (!offset) return null;
        // anchor / infoAnchor はアイコンの実寸に対する割合（web と同じ。InfoBubbleOverlay を参照）。
        const iconSizeValue = markerIconExtentPx(entry.icon);
        const iconOffset = entry.icon?.anchor ?? { x: 0.5, y: 0.5 };
        const infoAnchorOffset = entry.icon?.infoAnchor ?? { x: 0.5, y: 0.5 };

        return (
          <InfoBubbleOverlay
            key={entry.id}
            positionOffset={offset}
            iconSize={iconSizeValue}
            iconOffset={iconOffset}
            infoAnchorOffset={infoAnchorOffset}
            tailOffset={entry.tailOffset}
            style={styles.bubble}
          >
            {entry.content}
          </InfoBubbleOverlay>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    maxWidth: 260,
  },
});
