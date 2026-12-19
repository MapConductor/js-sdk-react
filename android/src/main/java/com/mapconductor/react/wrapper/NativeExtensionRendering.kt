package com.mapconductor.react.wrapper

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import com.facebook.react.bridge.ReadableMap
import com.mapconductor.compose.MapViewScope
import com.mapconductor.compose.circle.LocalCircleCollector
import com.mapconductor.compose.groundimage.LocalGroundImageCollector
import com.mapconductor.compose.info.LocalInfoBubbleCollector
import com.mapconductor.compose.polygon.LocalPolygonCollector
import com.mapconductor.compose.polyline.LocalPolylineCollector
import com.mapconductor.compose.raster.LocalRasterLayerCollector
import com.mapconductor.core.InternalMapConductorApi
import com.mapconductor.core.controller.BaseMapViewController
import com.mapconductor.core.map.LocalMapOverlayRegistry
import com.mapconductor.core.map.LocalMapServiceRegistry
import com.mapconductor.core.map.LocalMapViewController
import com.mapconductor.core.map.MapOverlayRegistry
import com.mapconductor.core.map.MapViewBinder
import com.mapconductor.core.map.MutableMapServiceRegistry
import com.mapconductor.core.marker.MarkerState
import com.mapconductor.core.marker.MarkerTilingOptions
import com.mapconductor.react.codec.getBooleanOrNull
import com.mapconductor.react.codec.getIntOrNull
import com.mapconductor.react.marker.MarkerScaleBridge

/** マーカー取り込みのトレースログのタグ。 */
const val MARKER_TRACE_TAG = "MCMarkerTrace"

/**
 * 拡張モジュール（ヒートマップ / GeoJSON レイヤ / マーカークラスタリング）を Compose で重ねる。
 *
 * RN では**マーカーだけ** Compose を通さない（大量マーカーで固まるため
 * [MapConductorMapViewWrapperBase] がコントローラを直接叩く）が、拡張はここで描く。
 * コレクタとコントローラの配線は android-sdk-core の `MapViewBinder`（Compose の
 * MapViewBase・Longdo・MapTiler と同じもの）。ここは CompositionLocal の配布だけを持つ。
 */
@OptIn(InternalMapConductorApi::class)
@Composable
internal fun RenderNativeExtensions(
    scope: MapViewScope,
    registry: MapOverlayRegistry,
    controller: BaseMapViewController,
    serviceRegistry: MutableMapServiceRegistry,
    host: com.mapconductor.react.extensions.NativeMapExtensionHostState,
) {
    // The same wiring every provider view uses (core's MapViewBinder). Markers
    // stay out: the wrapper hands them to the controller itself.
    val bindingScope = rememberCoroutineScope()
    val binder = remember(scope, registry) { MapViewBinder(scope, registry, markers = false) }
    DisposableEffect(binder, controller) {
        binder.bindOverlays(controller, bindingScope)
        onDispose { binder.unbindOverlays() }
    }

    CompositionLocalProvider(
        LocalMapOverlayRegistry provides registry,
        LocalMapServiceRegistry provides serviceRegistry,
        LocalMapViewController provides controller,
        LocalInfoBubbleCollector provides scope.bubbleFlow,
        LocalCircleCollector provides scope.circleCollector,
        LocalPolylineCollector provides scope.polylineCollector,
        LocalPolygonCollector provides scope.polygonCollector,
        LocalGroundImageCollector provides scope.groundImageCollector,
        LocalRasterLayerCollector provides scope.rasterLayerCollector,
    ) {
        with(scope) {
            with(host) { RenderExtensions() }
        }
    }
}

/** JS から来たマーカータイリング設定を読む。全プロバイダ共通。 */
internal fun markerTilingOptionsFromReadableMap(
    map: ReadableMap?,
    viewId: Int,
): MarkerTilingOptions {
    if (map == null) return MarkerTilingOptions.Default
    val hasIconScaleCallback = map.getBooleanOrNull("hasIconScaleCallback") ?: false
    return MarkerTilingOptions.Default.copy(
        enabled = map.getBooleanOrNull("enabled") ?: MarkerTilingOptions.Default.enabled,
        debugTileOverlay = map.getBooleanOrNull("debugTileOverlay")
            ?: MarkerTilingOptions.Default.debugTileOverlay,
        minMarkerCount = map.getIntOrNull("minMarkerCount") ?: MarkerTilingOptions.Default.minMarkerCount,
        cacheSize = map.getIntOrNull("cacheSize") ?: MarkerTilingOptions.Default.cacheSize,
        iconScaleCallback =
            if (hasIconScaleCallback) {
                { state: MarkerState, zoom: Int -> MarkerScaleBridge.requestScale(viewId, state.id, zoom) }
            } else {
                null
            },
    )
}
