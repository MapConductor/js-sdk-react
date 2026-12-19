import type { ReactNode } from 'react';
import type { InfoBubbleEntry as CoreInfoBubbleEntry } from '@mapconductor/js-sdk-core';

/** js-sdk-core's `InfoBubbleEntry` with the bubble as a `ReactNode`. */
export interface InfoBubbleEntry extends CoreInfoBubbleEntry {
    /** The marker the bubble belongs to, when its id differs from the bubble's (React Native). */
    readonly markerId?: string | null;
    readonly content: ReactNode;
}
