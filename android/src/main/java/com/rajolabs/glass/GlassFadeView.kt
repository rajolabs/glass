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
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.annotation.RequiresApi
import kotlin.math.ceil
import com.facebook.react.views.view.ReactViewGroup

/**
 * Progressive blur: what lies under this view is blurred more and more
 * toward one edge, so content scrolling up under a header (or down under
 * a footer) melts away instead of being cut off.
 *
 * On Android 13 and up every row has a blur of its own, from nothing at
 * the inner side to the full strength at the edge ([FADE_SHADER]).
 *
 * On Android 12, four copies of the source, each blurred harder than the
 * last, are laid over each other; each fades in over its own quarter of
 * the height. Below that only the colour fade is drawn.
 */
class GlassFadeView(context: Context) : ReactViewGroup(context), GlassSurface {
  var sourceName: String? = null
    set(value) { field = value; invalidate() }
  var atTop = true
    set(value) { field = value; invalidate() }
  var blurDp = 24f
    set(value) { field = value; invalidate() }
  var fadeColor = Color.TRANSPARENT
    set(value) { field = value; invalidate() }

  private val density = resources.displayMetrics.density
  private val layers: Array<RenderNode>? =
    if (Build.VERSION.SDK_INT >= 31) Array(STEPS) { RenderNode("rajo-fade-$it") } else null
  // The steps, each masked to its band, put together at the small size.
  // The page behind, drawn once at the small size; every step blurs this
  // one copy instead of drawing the whole page again.
  private val base: RenderNode? =
    if (Build.VERSION.SDK_INT >= 31) RenderNode("rajo-fade-base") else null
  private val stack: RenderNode? =
    if (Build.VERSION.SDK_INT >= 31) RenderNode("rajo-fade-stack") else null
  private val mask = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN) }
  private val wash = Paint()
  private val here = IntArray(2)
  private val there = IntArray(2)

  init {
    setWillNotDraw(false)
  }

  override fun onSourceChanged() = invalidate()

  override fun dispatchDraw(canvas: Canvas) {
    drawFade(canvas)
    super.dispatchDraw(canvas)
  }

  /** A gradient running from the inner side (t = 0) to the edge (t = 1). */
  private fun ramp(from: Float, to: Float, inner: Int, outer: Int, h: Float = height.toFloat()): LinearGradient {
    val y0 = if (atTop) h else 0f
    val y1 = if (atTop) 0f else h
    return LinearGradient(
      0f, y0, 0f, y1,
      intArrayOf(inner, inner, outer, outer),
      floatArrayOf(0f, from, to, 1f),
      Shader.TileMode.CLAMP,
    )
  }

  private var across: Any? = null
  private var along: Any? = null
  private val at = Where()

  /**
   * Blurred in two passes, across and then along, at a third of the size:
   * where the blur is too light to hide that, the page itself shows.
   */
  @RequiresApi(33)
  private fun drawProgressive(canvas: Canvas, w: Int, h: Int, node: RenderNode) {
    val sw = ceil(w / SMALL).toInt().coerceAtLeast(1)
    val sh = ceil(h / SMALL).toInt().coerceAtLeast(1)
    val page = base!!
    page.setPosition(0, 0, sw, sh)
    val pc = page.beginRecording(sw, sh)
    try {
      pc.scale(1f / SMALL, 1f / SMALL)
      pc.concat(at.matrix)
      pc.drawRenderNode(node)
    } finally {
      page.endRecording()
    }
    val first = (across ?: RuntimeShader(FADE_SHADER).also { across = it }) as RuntimeShader
    val second = (along ?: RuntimeShader(FADE_SHADER).also { along = it }) as RuntimeShader
    for (s in arrayOf(first, second)) {
      s.setFloatUniform("size", sw.toFloat(), sh.toFloat())
      s.setFloatUniform("top", if (atTop) 1f else 0f)
      // The spread that Android's own blur gives for the same radius.
      s.setFloatUniform("most", blurDp.coerceAtLeast(0f) * density * 0.577f / SMALL)
      s.setColorUniform("wash", fadeColor)
    }
    first.setFloatUniform("way", 1f, 0f)
    first.setFloatUniform("last", 0f)
    second.setFloatUniform("way", 0f, 1f)
    second.setFloatUniform("last", 1f)
    page.setRenderEffect(
      RenderEffect.createChainEffect(
        RenderEffect.createRuntimeShaderEffect(second, "content"),
        RenderEffect.createRuntimeShaderEffect(first, "content"),
      ),
    )
    canvas.save()
    canvas.scale(w / sw.toFloat(), h / sh.toFloat())
    canvas.drawRenderNode(page)
    canvas.restore()
  }

  private fun drawFade(canvas: Canvas) {
    val w = width
    val h = height
    if (w <= 0 || h <= 0) return
    val source = GlassRegistry.find(sourceName, this)
    val node = source?.contentNode
    if (Build.VERSION.SDK_INT >= 33 && node != null && canvas.isHardwareAccelerated) {
      at.find(this, source)
      drawProgressive(canvas, w, h, node)
      return
    }
    if (Build.VERSION.SDK_INT >= 31 && layers != null && node != null && canvas.isHardwareAccelerated) {
      source.getLocationInWindow(there)
      getLocationInWindow(here)
      drawLayers(canvas, w, h, node, (there[0] - here[0]).toFloat(), (there[1] - here[1]).toFloat())
    }
    if (Color.alpha(fadeColor) > 0) {
      wash.shader = ramp(0f, 1f, fadeColor and 0x00FFFFFF, fadeColor)
      canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), wash)
    }
  }

  @RequiresApi(31)
  private fun drawLayers(canvas: Canvas, w: Int, h: Int, node: RenderNode, dx: Float, dy: Float) {
    val full = blurDp.coerceAtLeast(0f) * density
    if (full < 0.5f) return
    // The whole screen is drawn again every frame, blurs included, so they
    // are worked out on a picture a quarter the size and scaled up. A blur
    // has no fine detail to lose, and this costs about a sixteenth.
    val sw = ceil(w / SHRINK).toInt().coerceAtLeast(1)
    val sh = ceil(h / SHRINK).toInt().coerceAtLeast(1)
    val page = base!!
    page.setPosition(0, 0, sw, sh)
    page.setUseCompositingLayer(true, null)
    val pc = page.beginRecording(sw, sh)
    try {
      pc.scale(1f / SHRINK, 1f / SHRINK)
      pc.translate(dx, dy)
      pc.drawRenderNode(node)
    } finally {
      page.endRecording()
    }
    for (k in 0 until STEPS) {
      val layer = layers!![k]
      val r = full * (k + 1) / STEPS / SHRINK
      layer.setPosition(0, 0, sw, sh)
      layer.setRenderEffect(RenderEffect.createBlurEffect(r, r, Shader.TileMode.CLAMP))
      val c = layer.beginRecording(sw, sh)
      c.drawRenderNode(page)
      layer.endRecording()
    }
    val all = stack!!
    all.setPosition(0, 0, sw, sh)
    // Its own small layer: without one it would be put together at the
    // screen's full size, which is the cost this whole scheme avoids.
    all.setUseCompositingLayer(true, null)
    val sc = all.beginRecording(sw, sh)
    try {
      for (k in 0 until STEPS) {
        val save = sc.saveLayer(0f, 0f, sw.toFloat(), sh.toFloat(), null)
        sc.drawRenderNode(layers!![k])
        mask.shader = ramp(k / STEPS.toFloat(), (k + 1) / STEPS.toFloat(), Color.TRANSPARENT, Color.BLACK, sh.toFloat())
        sc.drawRect(0f, 0f, sw.toFloat(), sh.toFloat(), mask)
        sc.restoreToCount(save)
      }
    } finally {
      all.endRecording()
    }
    canvas.save()
    canvas.scale(w / sw.toFloat(), h / sh.toFloat())
    canvas.drawRenderNode(all)
    canvas.restore()
  }

  private companion object {
    const val STEPS = 4
    const val SHRINK = 4f
    const val SMALL = 3f
  }
}

/**
 * One pass of a Gaussian blur whose spread depends on the row. The last
 * pass also lays the colour over it and lets the page itself show where
 * there is no blur yet.
 */
private const val FADE_SHADER = """
uniform shader content;
uniform float2 size;
uniform float2 way;
uniform float top;
uniform float most;
uniform float last;
layout(color) uniform half4 wash;

half4 main(float2 at) {
  float t = clamp(at.y / size.y, 0.0, 1.0);
  t = mix(t, 1.0 - t, top);
  // Slow to start, so there is no line where it begins.
  float spread = most * t * sqrt(t);
  half4 sum = content.eval(at);
  float total = 1.0;
  if (spread > 0.2) {
    // Each look falls exactly between two pixels and takes in both, so all
    // of them count once and no lines show. Only as many looks as this
    // row's blur needs.
    float looks = min(ceil(spread * 1.3), 24.0);
    for (int i = 1; i <= 24; i++) {
      if (float(i) > looks) { break; }
      float d = 2.0 * float(i) - 0.5;
      float w = 2.0 * exp(-0.5 * d * d / (spread * spread));
      sum += half4(w) * content.eval(clamp(at + way * d, float2(0.5), size - 0.5));
      sum += half4(w) * content.eval(clamp(at - way * d, float2(0.5), size - 0.5));
      total += 2.0 * w;
    }
  }
  half4 c = sum / half(total);
  if (last < 0.5) return c;
  float shown = smoothstep(0.0, 1.0, spread);
  float cover = wash.a * t * t * (3.0 - 2.0 * t);
  half4 result = c * half(shown * (1.0 - cover)) + half4(wash.rgb * half(cover), half(cover));
  // A grain too fine to see, or a long dark fade would show in steps.
  float grain = fract(52.9829189 * fract(dot(at, float2(0.06711056, 0.00583715)))) - 0.5;
  result.rgb += half3(grain / 255.0) * result.a;
  return result;
}
"""
