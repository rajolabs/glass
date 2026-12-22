/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.content.Context
import android.graphics.RectF
import android.os.Build
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.widget.ScrollView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.NativeGestureUtil
import com.facebook.react.views.view.ReactViewGroup
import kotlin.math.abs
import kotlin.math.exp

/**
 * Tells how far a page that is already at its top is pulled down, and moves
 * the page a little with the finger. A list takes a drag for itself before
 * JavaScript hears of it, so this has to look at touches first.
 */
class GlassPullView(context: Context) : ReactViewGroup(context) {
  private val density = resources.displayMetrics.density
  private val slop = ViewConfiguration.get(context).scaledTouchSlop

  var pullEnabled = true
  var holdDp = 0f
    set(value) {
      field = value
      if (!pulling) rest()
    }

  /** The page under the finger, and the one that is out of its place. */
  private var page: View? = null
  private var moved: View? = null
  private var pulling = false
  private var startX = 0f
  private var startY = 0f
  /** The finger that pulls. Others may come and go. */
  private var finger = 0
  private var distance = 0f
  private val offset = Spring(260f, 27f)
  private var last = 0L

  override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
    when (ev.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        finger = ev.getPointerId(0)
        startX = ev.x
        startY = ev.y
        page = if (pullEnabled) pageAt(this, ev.x, ev.y) else null
        // Now, not when it was made: the screen may have slid in since.
        if (page != null) findCamera()
      }
      // Two fingers are a pinch or an accident, not a pull.
      MotionEvent.ACTION_POINTER_DOWN -> page = null
      MotionEvent.ACTION_MOVE -> page?.let {
        val dx = ev.x - startX
        val dy = ev.y - startY
        if (dy > slop && dy > abs(dx) && !it.canScrollVertically(-1)) {
          begin(it, ev)
          return true
        }
        // It has turned into something else: a scroll, or a swipe.
        if (abs(dx) > slop || dy < -slop) page = null
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> page = null
    }
    return super.onInterceptTouchEvent(ev)
  }

  override fun onTouchEvent(ev: MotionEvent): Boolean {
    if (!pulling) return super.onTouchEvent(ev)
    when (ev.actionMasked) {
      MotionEvent.ACTION_MOVE -> {
        // The further it is, the harder it gets.
        val at = ev.findPointerIndex(finger)
        if (at < 0) return true
        val pulled = (ev.getY(at) - startY).coerceAtLeast(0f) / density
        distance = MOST * (1f - exp(-pulled * 0.85f / MOST))
        offset.snapTo(distance * FOLLOW)
        moved?.translationY = offset.value * density
        send("topPull") { putDouble("distance", distance.toDouble()) }
      }
      MotionEvent.ACTION_POINTER_UP -> if (ev.getPointerId(ev.actionIndex) == finger) {
        // Another finger takes over from where this one left the page.
        val next = if (ev.actionIndex == 0) 1 else 0
        startY += ev.getY(next) - ev.getY(ev.actionIndex)
        finger = ev.getPointerId(next)
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        pulling = false
        page = null
        NativeGestureUtil.notifyNativeGestureEnded(this, ev)
        send("topPullEnd") { putDouble("distance", distance.toDouble()) }
        rest()
      }
    }
    return true
  }

  private fun begin(target: View, ev: MotionEvent) {
    if (moved !== target) moved?.translationY = 0f
    moved = target
    pulling = true
    startY = ev.y
    distance = 0f
    NativeGestureUtil.notifyNativeGestureStarted(this, ev)
    parent?.requestDisallowInterceptTouchEvent(true)
  }

  private fun rest() {
    offset.target = holdDp
    if (moved == null || offset.isAtRest) return
    last = 0L
    removeCallbacks(step)
    postOnAnimation(step)
  }

  private val step = object : Runnable {
    override fun run() {
      if (pulling) return
      val now = System.nanoTime()
      val moving = offset.step(if (last == 0L) 1f / 60f else (now - last) / 1e9f)
      last = now
      moved?.translationY = offset.value * density
      if (moving) postOnAnimation(this)
    }
  }

  /** The list that would scroll if the finger moved up from here. */
  private fun pageAt(group: ViewGroup, x: Float, y: Float): View? {
    for (i in group.childCount - 1 downTo 0) {
      val child = group.getChildAt(i)
      if (child.visibility != VISIBLE || child.alpha == 0f) continue
      val cx = x + group.scrollX - child.left - child.translationX
      val cy = y + group.scrollY - child.top - child.translationY
      if (cx < 0 || cy < 0 || cx >= child.width || cy >= child.height) continue
      if (child is ScrollView) return child
      if (child is ViewGroup) pageAt(child, cx, cy)?.let { return it }
    }
    return null
  }

  override fun onDetachedFromWindow() {
    removeCallbacks(step)
    moved?.translationY = 0f
    moved = null
    pulling = false
    super.onDetachedFromWindow()
  }

  private var cameraX = Float.NaN
  private var cameraY = Float.NaN

  private fun findCamera() {
    if (Build.VERSION.SDK_INT < 29) return
    val cutout = rootWindowInsets?.displayCutout ?: return
    val box = RectF()
    if (Build.VERSION.SDK_INT >= 31) cutout.cutoutPath?.computeBounds(box, true)
    // Older phones only tell the box around it, which may reach the edge.
    if (box.isEmpty) box.set(cutout.boundingRectTop)
    if (box.isEmpty) return
    val at = IntArray(2)
    getLocationInWindow(at)
    val x = (box.centerX() - at[0]) / density
    val y = (box.centerY() - at[1]) / density
    if (x == cameraX && y == cameraY) return
    cameraX = x
    cameraY = y
    send("topCamera") {
      putDouble("x", x.toDouble())
      putDouble("y", y.toDouble())
    }
  }

  private fun send(name: String, fill: WritableMap.() -> Unit) {
    val context = context as? com.facebook.react.bridge.ReactContext ?: return
    UIManagerHelper.getEventDispatcherForReactTag(context, id)
      ?.dispatchEvent(PullEvent(UIManagerHelper.getSurfaceId(this), id, name, Arguments.createMap().apply(fill)))
  }

  private companion object {
    /** No finger pulls further than this, dp. */
    const val MOST = 170f
    /** How much of the pull the page follows. */
    const val FOLLOW = 0.45f
  }
}

private class PullEvent(
  surfaceId: Int,
  viewId: Int,
  private val name: String,
  private val data: WritableMap,
) : Event<PullEvent>(surfaceId, viewId) {
  override fun getEventName() = name
  override fun getEventData() = data
}
