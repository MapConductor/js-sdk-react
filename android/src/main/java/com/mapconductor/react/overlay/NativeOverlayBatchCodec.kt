/*
 * 円・線・ポリゴン・地表画像の一括追加（appendOverlayComposition）のバッチを読む。
 * 形式は js-sdk-react の NativeOverlayBatch.ts と対になる。マーカーの
 * decodeNativeMarkerBatch と同じく、1 件 1 オブジェクトではなく配列の束で届く。
 */
package com.mapconductor.react.overlay

import android.content.Context
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.mapconductor.core.circle.CircleEvent
import com.mapconductor.core.circle.CircleState
import com.mapconductor.core.features.GeoPoint
import com.mapconductor.core.groundimage.GroundImageEvent
import com.mapconductor.core.groundimage.GroundImageState
import com.mapconductor.core.polygon.PolygonEvent
import com.mapconductor.core.polygon.PolygonState
import com.mapconductor.core.polyline.PolylineEvent
import com.mapconductor.core.polyline.PolylineState
import com.mapconductor.react.groundimage.groundImageStateFromReadableMap

fun decodeCircleBatch(
    payload: ReadableMap?,
    onClick: (String, CircleEvent) -> Unit,
): List<CircleState> {
    val ids = payload?.arrayOrNull("ids") ?: return emptyList()
    val centers = payload.arrayOrNull("centers") ?: return emptyList()
    val radiusMeters = payload.arrayOrNull("radiusMeters") ?: return emptyList()
    val clickable = payload.arrayOrNull("clickable")
    val geodesic = payload.arrayOrNull("geodesic")
    val strokeColor = payload.arrayOrNull("strokeColor")
    val strokeWidth = payload.arrayOrNull("strokeWidth")
    val fillColor = payload.arrayOrNull("fillColor")
    val zIndex = payload.arrayOrNull("zIndex")
    val colors = ColorCache()

    val result = ArrayList<CircleState>(ids.size())
    for (index in 0 until ids.size()) {
        val id = ids.getString(index) ?: continue
        val offset = index * 3
        if (offset + 2 >= centers.size()) break
        result.add(
            CircleState(
                id = id,
                center = GeoPoint(centers.getDouble(offset), centers.getDouble(offset + 1), centers.getDouble(offset + 2)),
                radiusMeters = radiusMeters.getDouble(index),
                clickable = clickable.booleanAt(index, true),
                geodesic = geodesic.booleanAt(index, true),
                strokeColor = colors[strokeColor.intAt(index, android.graphics.Color.RED)],
                strokeWidth = strokeWidth.doubleAt(index, 1.0).toFloat().dp,
                fillColor = colors[fillColor.intAt(index, 0x7FFFFFFF)],
                zIndex = zIndex.intOrNullAt(index),
                onClick = { event -> onClick(id, event) },
            ),
        )
    }
    return result
}

fun decodePolylineBatch(
    payload: ReadableMap?,
    onClick: (String, PolylineEvent) -> Unit,
): List<PolylineState> {
    val ids = payload?.arrayOrNull("ids") ?: return emptyList()
    val pointCounts = payload.arrayOrNull("pointCounts") ?: return emptyList()
    val points = payload.arrayOrNull("points") ?: return emptyList()
    val strokeColor = payload.arrayOrNull("strokeColor")
    val strokeWidth = payload.arrayOrNull("strokeWidth")
    val geodesic = payload.arrayOrNull("geodesic")
    val zIndex = payload.arrayOrNull("zIndex")
    val colors = ColorCache()

    val result = ArrayList<PolylineState>(ids.size())
    var cursor = 0
    for (index in 0 until ids.size()) {
        val count = pointCounts.getInt(index)
        val vertices = points.readGeoPoints(cursor, count)
        cursor += count * 3
        val id = ids.getString(index) ?: continue
        result.add(
            PolylineState(
                id = id,
                points = vertices,
                strokeColor = colors[strokeColor.intAt(index, android.graphics.Color.BLACK)],
                strokeWidth = strokeWidth.doubleAt(index, 1.0).toFloat().dp,
                geodesic = geodesic.booleanAt(index, false),
                zIndex = zIndex.doubleAt(index, 0.0).toInt(),
                onClick = { event -> onClick(id, event) },
            ),
        )
    }
    return result
}

fun decodePolygonBatch(
    payload: ReadableMap?,
    onClick: (String, PolygonEvent) -> Unit,
): List<PolygonState> {
    val ids = payload?.arrayOrNull("ids") ?: return emptyList()
    val pointCounts = payload.arrayOrNull("pointCounts") ?: return emptyList()
    val points = payload.arrayOrNull("points") ?: return emptyList()
    val holeCounts = payload.arrayOrNull("holeCounts")
    val holePointCounts = payload.arrayOrNull("holePointCounts")
    val holePoints = payload.arrayOrNull("holePoints")
    val strokeColor = payload.arrayOrNull("strokeColor")
    val strokeWidth = payload.arrayOrNull("strokeWidth")
    val fillColor = payload.arrayOrNull("fillColor")
    val geodesic = payload.arrayOrNull("geodesic")
    val zIndex = payload.arrayOrNull("zIndex")
    val colors = ColorCache()

    val result = ArrayList<PolygonState>(ids.size())
    var cursor = 0
    var holeIndex = 0
    var holeCursor = 0
    for (index in 0 until ids.size()) {
        val count = pointCounts.getInt(index)
        val vertices = points.readGeoPoints(cursor, count)
        cursor += count * 3
        val holes =
            List(holeCounts.intAt(index, 0)) {
                val holeCount = holePointCounts?.getInt(holeIndex++) ?: 0
                val hole = holePoints?.readGeoPoints(holeCursor, holeCount) ?: emptyList()
                holeCursor += holeCount * 3
                hole
            }
        val id = ids.getString(index) ?: continue
        result.add(
            PolygonState(
                id = id,
                points = vertices,
                holes = holes,
                strokeColor = colors[strokeColor.intAt(index, android.graphics.Color.BLACK)],
                strokeWidth = strokeWidth.doubleAt(index, 1.0).toFloat().dp,
                fillColor = colors[fillColor.intAt(index, android.graphics.Color.TRANSPARENT)],
                geodesic = geodesic.booleanAt(index, false),
                zIndex = zIndex.doubleAt(index, 0.0).toInt(),
                onClick = { event -> onClick(id, event) },
            ),
        )
    }
    return result
}

/** 地表画像は件数が少なく 1 枚ずつ画像を読むので、単体のデコーダをそのまま使う。 */
fun decodeGroundImageBatch(
    payload: ReadableMap?,
    context: Context,
    onClick: (String, GroundImageEvent) -> Unit,
): List<GroundImageState> {
    val items = payload?.arrayOrNull("items") ?: return emptyList()
    return (0 until items.size()).mapNotNull { index ->
        groundImageStateFromReadableMap(items.getMap(index), context, onClick)
    }
}

/** 同じ色の Color を件数分作らない（数十万件の円はほぼ数色しか使わない）。 */
private class ColorCache {
    private val colors = HashMap<Int, Color>()

    operator fun get(argb: Int): Color = colors.getOrPut(argb) { Color(argb) }
}

private fun ReadableArray.readGeoPoints(
    start: Int,
    count: Int,
): List<GeoPoint> {
    if (count <= 0 || start + count * 3 > size()) return emptyList()
    return List(count) { i ->
        val offset = start + i * 3
        GeoPoint(getDouble(offset), getDouble(offset + 1), getDouble(offset + 2))
    }
}

private fun ReadableMap.arrayOrNull(key: String): ReadableArray? = if (hasKey(key) && !isNull(key)) getArray(key) else null

private fun ReadableArray?.booleanAt(
    index: Int,
    fallback: Boolean,
): Boolean = if (this != null && index < size() && !isNull(index)) getBoolean(index) else fallback

private fun ReadableArray?.intAt(
    index: Int,
    fallback: Int,
): Int = if (this != null && index < size() && !isNull(index)) getDouble(index).toLong().toInt() else fallback

private fun ReadableArray?.doubleAt(
    index: Int,
    fallback: Double,
): Double = if (this != null && index < size() && !isNull(index)) getDouble(index) else fallback

private fun ReadableArray?.intOrNullAt(index: Int): Int? =
    if (this != null && index < size() && !isNull(index)) getDouble(index).toInt() else null
