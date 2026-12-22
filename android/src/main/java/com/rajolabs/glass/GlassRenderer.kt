/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.annotation.RequiresApi
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/** Further than any screen reaches, px. */
internal const val FAR = 1e6f

/** One glass body in the drawing view's own coordinates (px). */
internal class GlassShape {
  var cx = 0f
  var cy = 0f
  var halfW = 0f
  var halfH = 0f
  var radius = 0f
  /** Finger glow: point as an offset from the centre (px), and strength 0..1. */
  var glowX = 0f
  var glowY = 0f
  var glow = 0f
}

internal class GlassStyle {
  var tint = Color.argb(20, 255, 255, 255)
  var bend = 0f
  var rim = 0f
  var unit = 1f
  var depth = 0f
  var dispersion = 0.10f
  var shine = 0.6f
  var frost = 0f
  var saturation = 1.5f
  /** Drop shadow: offset down (px), softness (px), strength 0..1. */
  var shadowY = 0f
  var shadowSoft = 0f
  var shadow = 0.16f
}

/**
 * Draws glass shapes that look through a [GlassSourceView].
 *
 * Android 13+: the source is replayed into an offscreen node and passed
 * through the refraction shader (plus an optional frost blur).
 * Android 12: frosted blur of the source, clipped to the shape.
 * Older: a tinted body with a light rim, so layouts still read clearly.
 */
internal class GlassRenderer {
  // If the device's graphics stack refuses the shader, glass falls back
  // to frosted blur instead of crashing, and later views skip the attempt.
  private val shader: Any? =
    if (Build.VERSION.SDK_INT < 33 || shaderFailed) {
      null
    } else {
      try {
        RuntimeShader(GLASS_SHADER)
      } catch (e: RuntimeException) {
        shaderFailed = true
        android.util.Log.e("RajoGlass", "Glass shader unavailable, using blur", e)
        null
      }
    }

  private companion object {
    @Volatile var shaderFailed = false
  }
  private val node: RenderNode? =
    if (Build.VERSION.SDK_INT >= 29) RenderNode("rajo-glass") else null
  // Frosted glass with an overlay is drawn in two passes: the page,
  // blurred, through the glass; then the overlay alone, bent the same way
  // but sharp, on top. Android drops a blur nested inside the shader's
  // input, so one pass would blur the overlay as well.
  private var overNode: RenderNode? = null
  private var overShader: Any? = null

  /**
   * Optional second source drawn over the first before the glass bends
   * them, placed by [overlayAt]. Set by the caller for each draw.
   */
  var overlay: RenderNode? = null
  /** The same source as a view, for Android 9 and older, which has no nodes. */
  var overlayView: GlassSourceView? = null
  val overlayAt = Where()

  private val shapeData = FloatArray(MAX_SHAPES * 4)
  private val radiusData = FloatArray(MAX_SHAPES)
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
  private val path = Path()
  private val rect = RectF()

  /**
   * @param at where the source lies, as seen from this view
   */
  /** Glass past this need not be drawn, in the view's coordinates. */
  val limit = RectF(-FAR, -FAR, FAR, FAR)

  fun draw(
    canvas: Canvas,
    width: Int,
    height: Int,
    shapes: List<GlassShape>,
    blend: Float,
    style: GlassStyle,
    source: GlassSourceView?,
    at: Where,
    lightX: Float,
    lightY: Float,
  ) {
    if (shapes.isEmpty()) return
    val sourceNode = source?.contentNode
    if (Build.VERSION.SDK_INT >= 33 && shader != null && canvas.isHardwareAccelerated && sourceNode != null) {
      drawRefracted(canvas, width, height, shapes, blend, style, sourceNode, at, lightX, lightY)
    } else if (Build.VERSION.SDK_INT >= 31 && canvas.isHardwareAccelerated && sourceNode != null) {
      drawFrosted(canvas, width, height, shapes, style, sourceNode, at)
    } else {
      drawPlain(canvas, shapes, style, solid(style.tint))
    }
  }

  @RequiresApi(33)
  private fun drawRefracted(
    canvas: Canvas,
    width: Int,
    height: Int,
    shapes: List<GlassShape>,
    blend: Float,
    style: GlassStyle,
    sourceNode: RenderNode,
    at: Where,
    lightX: Float,
    lightY: Float,
  ) {
    val n = node!!
    val s = shader as RuntimeShader

    // The node covers only the shapes plus room for the bend, the blur and
    // no more, not the whole view: a full-screen container holding one
    // small pill must not pay for a full-screen effect.
    val count = min(shapes.size, MAX_SHAPES)
    var left = Float.POSITIVE_INFINITY
    var top = Float.POSITIVE_INFINITY
    var right = Float.NEGATIVE_INFINITY
    var bottom = Float.NEGATIVE_INFINITY
    for (i in 0 until count) {
      val a = shapes[i]
      left = min(left, a.cx - a.halfW)
      top = min(top, a.cy - a.halfH)
      right = max(right, a.cx + a.halfW)
      bottom = max(bottom, a.cy + a.halfH)
    }
    if (style.shadow > 0f) drawShadow(canvas, shapes, count, blend, style, left, top, right, bottom)
    // Glass that bends inward only ever looks at what is under it. Bending
    // outward it looks past its rim, and the blur needs a little to work with.
    val pad = ceil(max(-style.bend * 1.6f, 0f) + style.frost + max(blend, 0f) + 2f)
    val x0 = floor(max(left, limit.left) - pad).toInt()
    val y0 = floor(max(top, limit.top) - pad).toInt()
    val x1 = ceil(min(right, limit.right) + pad).toInt()
    val y1 = ceil(min(bottom, limit.bottom) + pad).toInt()
    if (x1 - x0 <= pad * 2f || y1 - y0 <= pad * 2f) return

    n.setPosition(x0, y0, x1, y1)
    val frosted = style.frost >= 0.5f
    val twoPass = frosted && overlay != null
    val rc = n.beginRecording()
    try {
      rc.translate(-x0.toFloat(), -y0.toFloat())
      rc.save()
      rc.concat(at.matrix)
      rc.drawRenderNode(sourceNode)
      rc.restore()
      if (!twoPass) {
        overlay?.let {
          rc.concat(overlayAt.matrix)
          rc.drawRenderNode(it)
        }
      }
    } finally {
      n.endRecording()
    }

    shapeData.fill(0f)
    radiusData.fill(0f)
    for (i in 0 until count) {
      val shape = shapes[i]
      shapeData[i * 4] = shape.cx - x0
      shapeData[i * 4 + 1] = shape.cy - y0
      shapeData[i * 4 + 2] = shape.halfW
      shapeData[i * 4 + 3] = shape.halfH
      radiusData[i] = shape.radius
    }
    putUniforms(s, style, count, blend, lightX, lightY, shapes, x0, y0, plain = false)
    var effect = RenderEffect.createRuntimeShaderEffect(s, "content")
    if (frosted) {
      effect = RenderEffect.createChainEffect(
        effect,
        RenderEffect.createBlurEffect(style.frost, style.frost, Shader.TileMode.CLAMP),
      )
    }
    n.setRenderEffect(effect)
    canvas.drawRenderNode(n)

    val over = overlay
    if (twoPass && over != null) {
      val o = overNode ?: RenderNode("rajo-glass-overlay").also { overNode = it }
      val os = (overShader ?: RuntimeShader(GLASS_SHADER).also { overShader = it }) as RuntimeShader
      o.setPosition(x0, y0, x1, y1)
      val oc = o.beginRecording()
      try {
        oc.translate(-x0.toFloat(), -y0.toFloat())
        oc.concat(overlayAt.matrix)
        oc.drawRenderNode(over)
      } finally {
        o.endRecording()
      }
      putUniforms(os, style, count, blend, lightX, lightY, shapes, x0, y0, plain = true)
      o.setRenderEffect(RenderEffect.createRuntimeShaderEffect(os, "content"))
      canvas.drawRenderNode(o)
    }
  }

  private var shadowShader: Any? = null
  private val shadowPaint = Paint()

  @RequiresApi(33)
  private fun drawShadow(
    canvas: Canvas,
    shapes: List<GlassShape>,
    count: Int,
    blend: Float,
    style: GlassStyle,
    left: Float,
    top: Float,
    right: Float,
    bottom: Float,
  ) {
    val s = (shadowShader ?: RuntimeShader(SHADOW_SHADER).also { shadowShader = it }) as RuntimeShader
    shapeData.fill(0f)
    radiusData.fill(0f)
    for (i in 0 until count) {
      val shape = shapes[i]
      shapeData[i * 4] = shape.cx
      shapeData[i * 4 + 1] = shape.cy
      shapeData[i * 4 + 2] = shape.halfW
      shapeData[i * 4 + 3] = shape.halfH
      radiusData[i] = shape.radius
    }
    s.setFloatUniform("shapes", shapeData)
    s.setFloatUniform("radii", radiusData)
    s.setFloatUniform("count", count.toFloat())
    s.setFloatUniform("blend", max(blend, 0f))
    s.setFloatUniform("shadow", style.shadowY, style.shadowSoft, style.shadow)
    shadowPaint.shader = s
    // Past three times its softness the shadow is too faint to see.
    val reach = abs(style.shadowY) + style.shadowSoft * 3f + max(blend, 0f)
    canvas.drawRect(left - reach, top - reach, right + reach, bottom + reach, shadowPaint)
  }

  /**
   * @param plain only bend the content: no tint, rim light, inner shade,
   *   or finger glow (the overlay pass, laid over a full pass).
   */
  @RequiresApi(33)
  private fun putUniforms(
    s: RuntimeShader,
    style: GlassStyle,
    count: Int,
    blend: Float,
    lightX: Float,
    lightY: Float,
    shapes: List<GlassShape>,
    x0: Int,
    y0: Int,
    plain: Boolean,
  ) {
    s.setFloatUniform("shapes", shapeData)
    s.setFloatUniform("radii", radiusData)
    s.setFloatUniform("count", count.toFloat())
    s.setFloatUniform("blend", blend)
    s.setFloatUniform("bend", style.bend)
    s.setFloatUniform("rim", style.rim)
    s.setFloatUniform("unit", style.unit)
    s.setFloatUniform("depth", if (plain) 0f else style.depth)
    s.setFloatUniform("dispersion", style.dispersion)
    s.setFloatUniform(
      "tint",
      Color.red(style.tint) / 255f,
      Color.green(style.tint) / 255f,
      Color.blue(style.tint) / 255f,
      if (plain) 0f else Color.alpha(style.tint) / 255f,
    )
    s.setFloatUniform("shine", if (plain) 0f else style.shine)
    s.setFloatUniform("light", lightX, lightY)
    s.setFloatUniform("saturation", style.saturation)
    var lit: GlassShape? = null
    for (i in 0 until count) if (shapes[i].glow > (lit?.glow ?: 0.001f)) lit = shapes[i]
    if (lit != null && !plain) {
      s.setFloatUniform(
        "glow",
        lit.cx + lit.glowX - x0,
        lit.cy + lit.glowY - y0,
        min(lit.halfW, lit.halfH) * 1.6f,
        lit.glow,
      )
    } else {
      s.setFloatUniform("glow", 0f, 0f, 1f, 0f)
    }

  }

  @RequiresApi(31)
  private fun drawFrosted(
    canvas: Canvas,
    width: Int,
    height: Int,
    shapes: List<GlassShape>,
    style: GlassStyle,
    sourceNode: RenderNode,
    at: Where,
  ) {
    val n = node!!
    val blur = max(style.frost, 12f)
    val pad = ceil(blur * 3f).toInt()
    n.setPosition(-pad, -pad, width + pad, height + pad)
    val rc = n.beginRecording()
    try {
      rc.translate(pad.toFloat(), pad.toFloat())
      rc.concat(at.matrix)
      rc.drawRenderNode(sourceNode)
    } finally {
      n.endRecording()
    }
    n.setRenderEffect(RenderEffect.createBlurEffect(blur, blur, Shader.TileMode.CLAMP))

    buildPath(shapes)
    canvas.save()
    canvas.clipPath(path)
    canvas.drawRenderNode(n)
    canvas.restore()
    drawPlain(canvas, shapes, style, style.tint)
  }

  /**
   * Tint, overlay and rim, with nothing bent. Drawn over the blur on
   * Android 12, and alone on older phones.
   */
  private fun drawPlain(canvas: Canvas, shapes: List<GlassShape>, style: GlassStyle, tint: Int) {
    buildPath(shapes)
    fill.color = tint
    canvas.drawPath(path, fill)
    drawOverlay(canvas)
    stroke.strokeWidth = 1.5f
    stroke.color = Color.argb((90 * style.shine).toInt().coerceIn(0, 255), 255, 255, 255)
    canvas.drawPath(path, stroke)
  }

  /** The overlay as it is, sharp, cut to the glass. */
  private fun drawOverlay(canvas: Canvas) {
    val node = overlay
    val view = overlayView
    if (node == null && view == null) return
    canvas.save()
    canvas.clipPath(path)
    canvas.concat(overlayAt.matrix)
    if (Build.VERSION.SDK_INT >= 29 && node != null && canvas.isHardwareAccelerated) {
      canvas.drawRenderNode(node)
    } else {
      view?.drawContent(canvas)
    }
    canvas.restore()
  }

  /** With no blur to calm the page behind, a tint has to hide more of it. */
  private fun solid(tint: Int): Int {
    val a = Color.alpha(tint)
    if (a < 64) return tint
    return (tint and 0x00FFFFFF) or ((255 - (255 - a) / 4) shl 24)
  }

  private fun buildPath(shapes: List<GlassShape>) {
    path.reset()
    for (shape in shapes) {
      rect.set(shape.cx - shape.halfW, shape.cy - shape.halfH, shape.cx + shape.halfW, shape.cy + shape.halfH)
      val r = min(shape.radius, min(shape.halfW, shape.halfH))
      path.addRoundRect(rect, r, r, Path.Direction.CW)
    }
  }
}
