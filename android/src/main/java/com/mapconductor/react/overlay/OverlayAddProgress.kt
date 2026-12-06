/*
 * 一括追加（円・線・ポリゴン）の commit を、地図が描き終えた時点で JS に知らせる。
 * Compose の Circles() / Polylines() / Polygons() が onAddEnd に使う AddProgressTracker を
 * そのまま使い、同じ規則（各 state の onAdded と、タイルの描画が止まって 400 ms）で判定する。
 * RN のビューは Compose を通らないので、rememberAddProgress がしている配線をここで持つ。
 */
package com.mapconductor.react.overlay

import com.mapconductor.compose.AddProgressTracker
import com.mapconductor.core.ComponentState
import com.mapconductor.core.InternalMapConductorApi
import com.mapconductor.core.OverlayAddedListeners
import com.mapconductor.core.controller.BaseMapViewController
import com.mapconductor.core.controller.OverlayKind
import com.mapconductor.core.controller.overlayTileActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.launch
import kotlinx.coroutines.yield

private const val CHECKS_PER_YIELD = 4096

/**
 * 1 種類（[kind]）ぶん。[begin] は commit をコントローラへ渡す直前にメインスレッドで呼ぶ。
 * 描き終わると [onDrawn] が commit の世代で呼ばれる。カメラ移動でタイルを描いただけの
 * onAddEnd では呼ばれない。
 */
@OptIn(InternalMapConductorApi::class)
internal class OverlayAddProgress(
    private val kind: OverlayKind,
    private val scope: CoroutineScope,
    private val onDrawn: (generation: Int) -> Unit,
) {
    private val tracker = AddProgressTracker(scope)
    private val removeListener = OverlayAddedListeners.add(tracker::arrived)
    private var activityJob: Job? = null
    private var drawingGeneration: Int? = null

    init {
        tracker.onAddEnd = {
            drawingGeneration?.let { generation ->
                drawingGeneration = null
                onDrawn(generation)
            }
        }
    }

    /**
     * [states]（id は [ids]）を渡す直前。[newStates] はその中で前回の commit に無かったもの。
     * 空のあとの空では tracker が何も呼ばないので、空なら描くものが無いとしてすぐ返す。
     */
    fun begin(
        controller: BaseMapViewController?,
        generation: Int,
        states: List<ComponentState>,
        ids: Set<String>,
        newStates: List<ComponentState>,
    ) {
        follow(controller)
        tracker.track(states, ids, newStates)
        if (states.isEmpty()) {
            drawingGeneration = null
            onDrawn(generation)
        } else {
            drawingGeneration = generation
        }
    }

    /**
     * コントローラに渡し終えた後で、[newStates] のうち地図に載ったもの（[isOnMap]）を到着として数える。
     * Compose では CircleOverlay などの render がコントローラの後で到着を知らせる
     * （OverlayAddedTracker.synced）。RN はコントローラを直に呼ぶのでここで同じことをする。
     * 数十万件を調べるので、メインスレッドを 4096 件ごとに譲る（synced と同じ）。
     */
    suspend fun landed(
        newStates: List<ComponentState>,
        isOnMap: (ComponentState) -> Boolean,
    ) {
        if (newStates.isEmpty()) return
        val onMap = ArrayList<ComponentState>(newStates.size)
        newStates.forEachIndexed { index, state ->
            if ((index + 1) % CHECKS_PER_YIELD == 0) yield()
            if (isOnMap(state)) onMap.add(state)
        }
        tracker.arrived(onMap)
    }

    /** タイラーの忙しさを追う（rememberAddProgress と同じ）。コントローラが付いてから 1 回だけ。 */
    private fun follow(controller: BaseMapViewController?) {
        if (activityJob != null || controller == null) return
        val activity = controller.overlayTileActivity(kind)
        if (activity.isEmpty()) return
        activityJob =
            scope.launch {
                combine(activity) { busy -> busy.any { it } }
                    .distinctUntilChanged()
                    .collect { tracker.drawingChanged(it) }
            }
    }

    fun dispose() {
        activityJob?.cancel()
        activityJob = null
        removeListener()
        tracker.dispose()
    }
}
