import React, { createContext, useContext } from 'react';
import { MapViewScope as CoreMapViewScope } from '@mapconductor/js-sdk-core';
import type { InfoBubbleEntry } from './info/InfoBubbleEntry';

/**
 * The overlay collectors of one map: js-sdk-core's `MapViewScope` (Android's
 * core `MapViewScope`), with React's info bubble entries.
 */
export class MapViewScope extends CoreMapViewScope<InfoBubbleEntry> {}

const MapViewScopeContext = createContext<MapViewScope | null>(null);

export function MapViewScopeProvider({
    scope,
    children,
}: {
    scope: MapViewScope;
    children: React.ReactNode;
}) {
    return (
        <MapViewScopeContext.Provider value={scope}>
            {children}
        </MapViewScopeContext.Provider>
    );
}

export function useMapViewScope(): MapViewScope {
    const scope = useContext(MapViewScopeContext);
    if (!scope) throw new Error('useMapViewScope must be used within a MapViewScopeProvider');
    return scope;
}
