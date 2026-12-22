/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.content.Context
import android.graphics.Canvas
import android.graphics.RenderNode
import android.os.Build
import android.view.View
import com.facebook.react.views.view.ReactViewGroup
import java.util.WeakHashMap
import kotlin.math.max

/** Past this many pixels a side, a phone may refuse the texture. */
private const val LARGEST_LAYER = 4096

/**
 * Wraps the content that glass surfaces look through.
 *
 * Each time it draws, the content is recorded into its own node and then
 * shown. Glass surfaces replay that node under their shader.
 *
 * Glass is drawn through an offscreen layer (the shader needs one), and
 * that layer is only repainted when the glass itself is invalidated. So
 * whenever anything inside the source changes (a scroll, an image that
 * finished loading, text that laid out late) the glass watching it is told
 * to redraw.
 */
class GlassSourceView(context: Context) : ReactViewGroup(context) {
  internal val contentNode: RenderNode? =
    if (Build.VERSION.SDK_INT >= 29) RenderNode("rajo-glass-source") else null

  private var registeredName: String? = null
  private val watchers = WeakHashMap<GlassSurface, Boolean>()
  private var notifying = false

  internal fun watch(surface: GlassSurface) {
    watchers[surface] = true
  }

  internal fun notifyWatchers() {
    if (notifying || watchers.isEmpty()) return
    notifying = true
    try {
      for (surface in watchers.keys.toList()) surface.onSourceChanged()
    } finally {
      notifying = false
    }
  }

  override fun onDescendantInvalidated(child: View, target: View) {
    super.onDescendantInvalidated(child, target)
    notifyWatchers()
  }

  /** Recorded for glass, but not drawn on screen. */
  var hidden = false
    set(value) {
      if (field == value) return
      field = value
      invalidate()
    }

  var name: String = GlassRegistry.DEFAULT
    set(value) {
      if (field == value) return
      if (isAttachedToWindow) registeredName?.let { GlassRegistry.unregister(it, this) }
      field = value
      if (isAttachedToWindow) {
        GlassRegistry.register(value, this)
        registeredName = value
      }
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    GlassRegistry.register(name, this)
    registeredName = name
  }

  override fun onDetachedFromWindow() {
    registeredName?.let { GlassRegistry.unregister(it, this) }
    registeredName = null
    super.onDetachedFromWindow()
  }

  /** Draws the content straight onto another view's canvas. */
  internal fun drawContent(canvas: Canvas) = super.dispatchDraw(canvas)

  // Recording happens in dispatchDraw, not draw: React Native resets the
  // view's background on prop updates, and Android then skips draw() for
  // a view with nothing of its own to paint. dispatchDraw always runs.
  override fun dispatchDraw(canvas: Canvas) {
    val node = contentNode
    if (node == null || !canvas.isHardwareAccelerated || Build.VERSION.SDK_INT < 29) {
      if (!hidden) super.dispatchDraw(canvas)
      return
    }
    node.setPosition(0, 0, width, height)
    // Kept as one picture on the graphics side. Every glass surface looks
    // at the source again each frame, and without this each look would draw
    // the whole page anew.
    node.setUseCompositingLayer(max(width, height) <= LARGEST_LAYER, null)
    val recording = node.beginRecording(width, height)
    try {
      super.dispatchDraw(recording)
    } finally {
      node.endRecording()
    }
    if (!hidden) canvas.drawRenderNode(node)
    notifyWatchers()
  }
}
