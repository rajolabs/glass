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
import android.graphics.RectF
import android.view.View
import android.view.ViewGroup
import com.facebook.react.views.view.ReactViewGroup

/**
 * Draws its direct [GlassView] children as one liquid body. Surfaces closer
 * than [spacingDp] start to bridge, and they flow together as they touch.
 * Each child keeps its own springs, so a pressed or dragged drop pulls on
 * its neighbours as it moves.
 *
 * Children share the look of the first glass child (tint, refraction,
 * frost, shine). Up to 8 surfaces merge; the rest are ignored.
 */
class GlassContainerView(context: Context) : ReactViewGroup(context), GlassSurface {
  private val density = resources.displayMetrics.density
  /** One for each group of shapes that touch. */
  private val renderers = ArrayList<GlassRenderer>()
  private val pool = ArrayList<GlassShape>()
  private val shapes = ArrayList<GlassShape>()
  private val at = Where()

  var sourceName: String? = null
    set(value) { field = value; invalidate() }
  var spacingDp = 16f
    set(value) { field = value; invalidate() }

  init {
    setWillNotDraw(false)
  }

  override fun onSourceChanged() = invalidate()

  override fun dispatchDraw(canvas: Canvas) {
    drawBodies(canvas)
    super.dispatchDraw(canvas)
  }

  private val members = ArrayList<GlassView>()

  /** Glass surfaces this container draws: any depth, not inside another container. */
  private fun collect(group: ViewGroup) {
    for (i in 0 until group.childCount) {
      if (members.size == MAX_SHAPES) return
      val child = group.getChildAt(i)
      if (child.visibility != VISIBLE) continue
      when (child) {
        is GlassContainerView -> Unit
        // Never reach into a source: its content is what glass looks at.
        is GlassSourceView -> Unit
        is GlassView -> if (child.width > 0 && child.height > 0) members.add(child)
        is ViewGroup -> collect(child)
      }
    }
  }

  private fun drawBodies(canvas: Canvas) {
    shapes.clear()
    members.clear()
    collect(this)
    if (members.isEmpty()) return
    val style = members[0].style
    val tilt = members[0].tiltShine
    for (member in members) {
      val shape = if (pool.size > shapes.size) pool[shapes.size] else GlassShape().also { pool.add(it) }
      member.currentShape(shape)
      // Walk up to this container, applying each view's offset and the
      // transform it may be animating with (translate, scale).
      var v: View = member
      while (v !== this) {
        val parentView = v.parent as? View ?: break
        // Scale about the view's real pivot, and account for a scrolled
        // parent. Mirrored scales keep a positive size.
        val sx = v.scaleX
        val sy = v.scaleY
        shape.cx = v.left + v.translationX - parentView.scrollX + v.pivotX * (1f - sx) + shape.cx * sx
        shape.cy = v.top + v.translationY - parentView.scrollY + v.pivotY * (1f - sy) + shape.cy * sy
        shape.halfW *= kotlin.math.abs(sx)
        shape.halfH *= kotlin.math.abs(sy)
        shape.glowX *= sx
        shape.glowY *= sy
        shape.radius *= minOf(kotlin.math.abs(sx), kotlin.math.abs(sy))
        v = parentView
      }
      // Shrunk to nothing: only its shadow would show, as a smudge.
      if (minOf(shape.halfW, shape.halfH) >= density) shapes.add(shape)
    }

    if (shapes.isEmpty()) return

    // A container inside its own source would draw itself into itself.
    val source = GlassRegistry.find(sourceName, this)?.takeUnless { isInside(it) }
    if (source != null) at.find(this, source)
    val lx = if (tilt) TiltLight.x else GlassView.DEFAULT_LIGHT_X
    val ly = if (tilt) TiltLight.y else GlassView.DEFAULT_LIGHT_Y
    val blend = spacingDp * density
    findLimit(source)
    // Shapes too far apart to affect each other are drawn on their own, so
    // neither the empty room between them nor one off the screen costs.
    var used = 0
    while (shapes.isNotEmpty()) {
      group.clear()
      group.add(shapes.removeAt(0))
      var i = 0
      while (i < group.size) {
        val near = group[i++]
        for (j in shapes.indices.reversed()) {
          if (gap(near, shapes[j]) < blend) group.add(shapes.removeAt(j))
        }
      }
      if (used == renderers.size) renderers.add(GlassRenderer())
      renderers[used].limit.set(limit)
      renderers[used++].draw(canvas, width, height, group, blend, style, source, at, lx, ly)
    }
  }

  private val group = ArrayList<GlassShape>()
  private val limit = RectF()

  /**
   * Where a source fills the screen from side to side, or from top to
   * bottom, whatever lies past it is off the screen too.
   */
  private fun findLimit(source: GlassSourceView?) {
    limit.set(-FAR, -FAR, FAR, FAR)
    if (source == null) return
    val box = RectF(0f, 0f, source.width.toFloat(), source.height.toFloat())
    at.matrix.mapRect(box)
    if (source.width >= rootView.width) {
      limit.left = box.left
      limit.right = box.right
    }
    if (source.height >= rootView.height) {
      limit.top = box.top
      limit.bottom = box.bottom
    }
  }

  /** How far apart two shapes are, by their boxes. Never more than they really are. */
  private fun gap(a: GlassShape, b: GlassShape) = maxOf(
    kotlin.math.abs(a.cx - b.cx) - a.halfW - b.halfW,
    kotlin.math.abs(a.cy - b.cy) - a.halfH - b.halfH,
  )

  private fun isInside(source: GlassSourceView): Boolean {
    var p = parent
    while (p != null) {
      if (p === source) return true
      p = p.parent
    }
    return false
  }
}
