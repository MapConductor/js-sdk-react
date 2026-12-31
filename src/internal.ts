/**
 * プロバイダパッケージ（`react-for-*`）と拡張パッケージ（`react-marker-clustering` 等）
 * だけが使う内部配線。**アプリケーションから import しないこと。**
 *
 * ここに置いてあるのは「プロバイダのビューが React コンポーネントである以上どこかに要る」
 * だけのフックで、SDK の利用者が呼ぶことはない。公開エントリ（`.`）から出すと
 * 使ってよい API に見えてしまうので分けてある。
 *
 * 予告なく変わる。semver の対象外。
 */
export { useMapViewScope } from './MapViewScope';
export { useCollectAndRenderOverlays } from './CollectAndRenderOverlays';
export { useCameraRestriction } from './hooks/useCameraRestriction';
export { useMapUISettings } from './hooks/useMapUISettings';
export { useObservedMapViewState } from './hooks/useObservedMapViewState';
export { usePolylineTilingOptions } from './hooks/usePolylineTilingOptions';
export { useCircleTilingOptions } from './hooks/useCircleTilingOptions';
export { useMarkerRenderingSupport } from './hooks/useMarkerRenderingSupport';
export { useMapViewStyle } from './hooks/useMapViewStyle';
export { useVectorStyleMutationSupport } from './hooks/useVectorStyleMutationSupport';
export type { StylePatchableGlMap } from './hooks/useVectorStyleMutationSupport';
export { stackInfoBubbles } from './info/InfoBubbleStacking';
