import { ScreenProjectionRequirement } from '@mapconductor/js-sdk-core';
import { useMapServiceRegistry } from '../map/MapServiceRegistryContext';
import { useEffect, useRef } from 'react';
import {
  bounceInterpolation,
  MarkerAnimation,
  type MarkerAnimationOverlayEntry,
  type Offset,
} from '@mapconductor/js-sdk-core';

type ResolveScreenOffset = (
  entry: MarkerAnimationOverlayEntry,
) => Offset | null | Promise<Offset | null>;

/**
 * Animates a single marker's icon in screen space: starts above the top edge
 * of the map and translates down to the marker's projected screen position,
 * re-projecting every frame so the animation tracks camera movement, tilt,
 * rotation, or globe/3D perspective correctly (unlike interpolating lat/lng).
 * Mirrors Android's `MarkerAnimationLayer.kt` (compose/marker).
 */
function AnimatedMarkerImage({
  entry,
  resolveScreenOffset,
}: {
  entry: MarkerAnimationOverlayEntry;
  resolveScreenOffset: ResolveScreenOffset;
}) {
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let cancelled = false;
    const startTime = performance.now();
    const duration = Math.max(1, entry.durationMillis);
    const interpolate = entry.animation === MarkerAnimation.Bounce ? bounceInterpolation : (t: number) => t;
    const { anchor, size } = entry.bitmapIcon;

    const tick = async () => {
      if (cancelled) return;
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      const t = Math.min(1, Math.max(0, interpolate(progress)));

      const target = await Promise.resolve(resolveScreenOffset(entry));
      if (cancelled) return;

      const img = imgRef.current;
      if (img) {
        if (target == null) {
          img.style.opacity = '0';
        } else {
          const endX = target.x - anchor.x * size.width;
          const endY = target.y - anchor.y * size.height;
          const startY = -size.height;
          const y = startY + (endY - startY) * t;
          img.style.opacity = '1';
          img.style.transform = `translate(${endX}px, ${y}px)`;
        }
      }

      if (progress < 1) {
        requestAnimationFrame(() => void tick());
      } else {
        entry.onFinished();
      }
    };

    void tick();
    return () => {
      cancelled = true;
    };
    // One run per entry: the layer keys this view by id and serial, so a new
    // animation of the marker mounts a new view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry]);

  return (
    <img
      ref={imgRef}
      src={entry.bitmapIcon.url}
      width={entry.bitmapIcon.size.width}
      height={entry.bitmapIcon.size.height}
      draggable={false}
      alt=""
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        opacity: 0,
        willChange: 'transform',
      }}
    />
  );
}

/**
 * Which run of its marker's animations [entry] is: js-sdk-core's store gives
 * each start a larger `serial` (a core without it gives none, and the view is
 * keyed by id alone, as before).
 */
const runOf = (entry: MarkerAnimationOverlayEntry): number =>
  (entry as MarkerAnimationOverlayEntry & { serial?: number }).serial ?? 0;

/**
 * Screen-space marker-animation overlay: a sibling layer sandwiched between
 * the native map view and InfoBubbles (same DOM position both render into).
 * Renders nothing while no animation is in flight.
 */
export function MarkerAnimationLayer({
  entries,
  resolveScreenOffset,
}: {
  entries: MarkerAnimationOverlayEntry[];
  resolveScreenOffset: ResolveScreenOffset;
}) {
  // 同期投影を持たないと**宣言している**プロバイダではアニメーションを出せない。
  // resolveScreenOffset が null を返すだけだと「画面外」と区別できず、
  // 何のログも出ないまま無反応になる。ScreenProjectionRequirement を参照。
  const registry = useMapServiceRegistry();
  const canProject = ScreenProjectionRequirement.check(
    registry,
    'this provider',
    'marker animation overlay',
  );

  if (entries.length === 0 || !canProject) return null;

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      {entries.map((entry) => (
        <AnimatedMarkerImage
          key={`${entry.id}:${runOf(entry)}`}
          entry={entry}
          resolveScreenOffset={resolveScreenOffset}
        />
      ))}
    </div>
  );
}
