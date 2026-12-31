import { sortInfoBubblesForStacking, toNativeHeading, type MapCameraPosition } from '@mapconductor/js-sdk-core';
import type { InfoBubbleEntry } from './InfoBubbleEntry';

/**
 * The bubbles in the order a provider's view draws them (back to front): each
 * stacked as the marker it belongs to, so the bubble of the marker in front is
 * in front (js-sdk-core's `sortInfoBubblesForStacking`, with the camera's heading).
 * Android's MapViewBase draws its bubbles in the same order.
 *
 * `@mapconductor/js-sdk-react/internal` から出す（react-for-* のビューが使う）。
 */
export function stackInfoBubbles<E extends InfoBubbleEntry>(
    entries: readonly E[],
    camera: MapCameraPosition | null | undefined,
): E[] {
    if (entries.length < 2) return [...entries];
    return sortInfoBubblesForStacking(entries, toNativeHeading(camera?.bearing ?? 0), camera?.position.longitude ?? 0);
}
