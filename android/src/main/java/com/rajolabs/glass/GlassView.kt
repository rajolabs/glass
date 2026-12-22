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
import android.graphics.Matrix
import android.os.Build
import android.os.SystemClock
import android.util.Log
import android.view.Choreographer
import android.content.res.Configuration
import android.view.MotionEvent
import android.view.View
import android.view.ViewTreeObserver
import com.facebook.react.views.view.ReactViewGroup
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

/**
 * A glass surface. Children draw on top of it.
 *
 * The body is driven by springs:
 *  - press: the body swells slightly while a finger is down
 *  - pull: the body leans toward the finger and snaps back with a wobble
 *  - stretch: the body lengthens along the direction it is pulled or moved
 *    and narrows across it, keeping its area, like a drop of liquid
 *
 * Inside a [GlassContainerView] the container draws the body instead, so
 * neighbouring surfaces can merge.
 */
class GlassView(context: Context) : ReactViewGroup(context), GlassSurface {
  private val density = resources.displayMetrics.density

  internal val style = GlassStyle()
  private val renderer = GlassRenderer()
  private val shapeList = ArrayList<GlassShape>(1).apply { add(GlassShape()) }

  // Props
  var sourceName: String? = null
    set(value) { field = value; invalidate() }
  var overlayName: String? = null
    set(value) { field = value; invalidate() }
  var cornerRadiusDp = -1f
    set(value) { field = value; invalidateBody() }
  var refraction = 1f
    set(value) { field = value; updateStyle() }
  var frostDp = 2f
    set(value) { field = value; updateStyle() }
  var edgeDp = 14f
    set(value) { field = value; updateStyle() }
  /**
   * Report when the picture behind turns light or dark (Android 10+), so
   * the content on the glass can switch colour.
   */
  var adaptive = false
    set(value) {
      field = value
      if (value) startProbe() else stopProbe()
    }
  private var probe: Any? = null
  private var light: Boolean? = null
  // Something behind the glass changed since the last look. While nothing
  // does, nothing is measured, and a still screen costs nothing.
  private var unseen = true
  private var changedAt = 0L
  private var lookedAt = 0L
  private val probeTick = object : Runnable {
    override fun run() {
      if (!adaptive || !isAttachedToWindow) return
      // Looking makes this thread wait for the graphics thread, so it is
      // left for a calm moment, or once a second if none comes.
      val now = SystemClock.uptimeMillis()
      if (unseen && (now - changedAt > CALM_MS || now - lookedAt > LOOK_ANYWAY_MS)) {
        lookedAt = now
        sampleBehind()
      }
      postDelayed(this, PROBE_EVERY_MS)
    }
  }
  var depth = 0f
    set(value) { field = value; updateStyle() }
  var shadow = 0.16f
    set(value) { field = value; updateStyle() }
  var interactive = true
  var elasticity = 1f
  var tiltShine = true
    set(value) { field = value; updateTiltListener() }

  fun setGlassTint(color: Int?) {
    style.tint = color ?: DEFAULT_TINT
    invalidateBody()
  }

  fun setDispersion(value: Float) {
    style.dispersion = value
    invalidateBody()
  }

  fun setShine(value: Float) {
    style.shine = value
    invalidateBody()
  }

  // Physics
  private val press = Spring(stiffness = 420f, damping = 28f)
  // About half critical damping: one clear wobble, then still, like a
  // drop settling, instead of ringing on.
  private val pullX = Spring(stiffness = 260f, damping = 18f)
  private val pullY = Spring(stiffness = 260f, damping = 18f)
  private val stretchX = Spring(stiffness = 300f, damping = 18f)
  private val stretchY = Spring(stiffness = 300f, damping = 18f)
  private val springs = arrayOf(press, pullX, pullY, stretchX, stretchY)

  private var animating = false
  private var lastFrameNanos = 0L
  private val frameCallback = object : Choreographer.FrameCallback {
    override fun doFrame(frameTimeNanos: Long) {
      val dt = if (lastFrameNanos == 0L) 1f / 60f else (frameTimeNanos - lastFrameNanos) / 1e9f
      lastFrameNanos = frameTimeNanos
      var moving = false
      for (s in springs) {
        if (s.step(dt)) moving = true
      }
      invalidateBody()
      if (moving) {
        Choreographer.getInstance().postFrameCallback(this)
      } else {
        animating = false
        lastFrameNanos = 0L
      }
    }
  }

  private fun startAnimating() {
    if (animating) return
    animating = true
    lastFrameNanos = 0L
    Choreographer.getInstance().postFrameCallback(frameCallback)
  }

  // Movement tracking: a surface that slides over its background stretches
  // along its path and wobbles when it stops.
  private val windowPos = IntArray(2)
  private var lastX = Int.MIN_VALUE
  private var lastY = Int.MIN_VALUE
  private var lastMoveTime = 0L
  private var skipped = false
  private val placeDrawn = Matrix()
  private val overDrawn = Matrix()
  private val place = Where()
  private var ridesOn: GlassSourceView? = null

  private val preDraw = ViewTreeObserver.OnPreDrawListener {
    val gone = fadedOut()
    if (gone != skipped) {
      skipped = gone
      invalidateBody()
    }
    if (gone) {
      // Not worked out while it cannot be seen, nor pushed by the jump
      // to wherever it shows up next.
      lastX = Int.MIN_VALUE
      return@OnPreDrawListener true
    }
    // Everything is measured against what the glass looks through. A page
    // that slides in with both of them on it changes nothing in the glass,
    // so there it neither wobbles nor needs to be drawn again.
    val group = container
    val source = if (group == null) GlassRegistry.look(sourceName, this)
    else GlassRegistry.look(group.sourceName, group)
    if (source !== ridesOn) {
      ridesOn = source
      lastX = Int.MIN_VALUE
    }
    getLocationInWindow(windowPos)
    if (source != null) {
      source.getLocationInWindow(sourcePos)
      windowPos[0] -= sourcePos[0]
      windowPos[1] -= sourcePos[1]
    }
    val now = SystemClock.uptimeMillis()
    if (lastX != Int.MIN_VALUE && (windowPos[0] != lastX || windowPos[1] != lastY)) {
      val dt = max(now - lastMoveTime, 8L) / 1000f
      val vx = (windowPos[0] - lastX) / dt
      val vy = (windowPos[1] - lastY) / dt
      kick(vx, vy, dt)
    }
    // Redraw for any change of place or scale that could be seen: what
    // shows through the glass must not move along with it.
    var moved = movedFrom(source, placeDrawn)
    val over = overlayName?.let { GlassRegistry.look(it, this) }
    if (over != null && movedFrom(over, overDrawn)) moved = true
    if (moved) {
      behindChanged()
      invalidateBody()
    }
    lastX = windowPos[0]
    lastY = windowPos[1]
    lastMoveTime = now
    true
  }

  private val valuesNow = FloatArray(9)
  private val valuesDrawn = FloatArray(9)

  /** Whether [other] lies elsewhere than in [drawn], which is then updated. */
  private fun movedFrom(other: GlassSourceView?, drawn: Matrix): Boolean {
    if (other != null) place.find(this, other) else Where.toRoot(this, place.matrix)
    place.matrix.getValues(valuesNow)
    drawn.getValues(valuesDrawn)
    for (i in 0 until 9) {
      // Working a place out twice can differ in the last digits.
      val slack = if (i == Matrix.MTRANS_X || i == Matrix.MTRANS_Y) 0.02f else 0.00002f
      if (abs(valuesNow[i] - valuesDrawn[i]) > slack) {
        drawn.set(place.matrix)
        return true
      }
    }
    return false
  }

  /**
   * A push from movement. Measured as distance moved this frame in dp, so
   * the same gesture gives the same wobble at 60 or 120 Hz and on any
   * screen density. Capped so a sudden layout jump is not a hard hit.
   */
  private fun kick(vx: Float, vy: Float, dt: Float) {
    if (elasticity <= 0f || !motionAllowed()) return
    val dx = (abs(vx) * dt / density).coerceAtMost(32f)
    val dy = (abs(vy) * dt / density).coerceAtMost(32f)
    val gain = 0.01485f * elasticity
    stretchX.velocity += (dx - 0.5f * dy) * gain
    stretchY.velocity += (dy - 0.5f * dx) * gain
    startAnimating()
  }

  /** False when the phone's "Remove animations" setting is on. */
  private fun motionAllowed() =
    Build.VERSION.SDK_INT < 26 || android.animation.ValueAnimator.areAnimatorsEnabled()

  private val tiltListener: () -> Unit = { invalidateBody() }
  private var tiltRegistered = false

  init {
    updateStyle()
    setWillNotDraw(false)
  }

  private fun updateStyle() {
    style.bend = 16f * density * refraction
    style.rim = edgeDp.coerceAtLeast(1f) * density
    style.unit = density
    style.depth = depth.coerceIn(0f, 1f)
    style.frost = frostDp * density
    style.shadowY = 3f * density
    style.shadowSoft = 9f * density
    style.shadow = shadow.coerceIn(0f, 1f)
    invalidateBody()
  }

  private fun updateTiltListener() {
    val want = tiltShine && isAttachedToWindow
    if (want && !tiltRegistered) {
      TiltLight.add(context, tiltListener)
      tiltRegistered = true
    } else if (!want && tiltRegistered) {
      TiltLight.remove(tiltListener)
      tiltRegistered = false
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    viewTreeObserver.addOnPreDrawListener(preDraw)
    updateTiltListener()
    if (adaptive) startProbe()
  }

  private fun startProbe() {
    if (Build.VERSION.SDK_INT < 29 || !isAttachedToWindow) return
    if (probe == null) probe = BrightnessProbe { heard(it) }
    removeCallbacks(probeTick)
    unseen = true
    post(probeTick)
  }

  private fun stopProbe() {
    removeCallbacks(probeTick)
    if (Build.VERSION.SDK_INT >= 29) (probe as? BrightnessProbe)?.close()
    probe = null
    light = null
  }

  private fun behindChanged() {
    unseen = true
    changedAt = SystemClock.uptimeMillis()
  }

  private fun sampleBehind() {
    if (Build.VERSION.SDK_INT < 29) return
    val p = probe as? BrightnessProbe ?: return
    val source = GlassRegistry.find(sourceName, this) ?: return
    val node = source.contentNode ?: return
    source.getLocationInWindow(sourcePos)
    getLocationInWindow(windowPos)
    unseen = false
    p.sample(
      node,
      (sourcePos[0] - windowPos[0]).toFloat(),
      (sourcePos[1] - windowPos[1]).toFloat(),
      width,
      height,
      android.graphics.Color.GRAY,
    )
  }

  // A gap between the two thresholds, so a picture right at the middle
  // does not flicker between light and dark. The first reading may come
  // before the picture has loaded, so it starts from the phone's own mode.
  private fun heard(v: Float) {
    val night = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
    val was = light ?: (night != Configuration.UI_MODE_NIGHT_YES)
    val now = v > if (was) 0.42f else 0.58f
    if (now == light) return
    light = now
    val ctx = context as? com.facebook.react.bridge.ReactContext ?: return
    val surface = com.facebook.react.uimanager.UIManagerHelper.getSurfaceId(ctx)
    com.facebook.react.uimanager.UIManagerHelper.getEventDispatcherForReactTag(ctx, id)
      ?.dispatchEvent(BrightnessEvent(surface, id, now, v))
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(preDraw)
    stopProbe()
    Choreographer.getInstance().removeFrameCallback(frameCallback)
    animating = false
    lastX = Int.MIN_VALUE
    if (tiltRegistered) {
      TiltLight.remove(tiltListener)
      tiltRegistered = false
    }
    super.onDetachedFromWindow()
  }

  override fun onSourceChanged() {
    behindChanged()
    invalidateBody()
  }

  private val container: GlassContainerView?
    get() {
      var p = parent
      while (p != null) {
        if (p is GlassContainerView) return p
        if (p is GlassSourceView) return null
        p = p.parent
      }
      return null
    }

  internal fun invalidateBody() {
    val c = container
    if (c != null) c.invalidate() else invalidate()
  }

  /** Current body, in this view's coordinates, after physics. */
  internal fun currentShape(out: GlassShape) {
    val w = width.toFloat()
    val h = height.toFloat()
    val grow = 1f + 0.045f * press.value
    // Area-preserving squash and stretch.
    // Squash and stretch keep the area: wider means flatter, as a drop of
    // the same amount of liquid would be.
    val strain = (stretchX.value - stretchY.value).coerceIn(-0.3f, 0.3f)
    val sx = kotlin.math.exp(strain)
    val sy = 1f / sx
    out.cx = w / 2f + pullX.value
    out.cy = h / 2f + pullY.value
    out.halfW = w / 2f * grow * sx
    out.halfH = h / 2f * grow * sy
    out.radius = if (cornerRadiusDp < 0f) min(out.halfW, out.halfH) else cornerRadiusDp * density * grow
    out.glowX = touchX - out.cx
    out.glowY = touchY - out.cy
    out.glow = press.value.coerceIn(0f, 1f)
  }

  /** Glass inside something faded to nothing is not worth working out. */
  private fun fadedOut(): Boolean {
    var v: View? = this
    while (v != null) {
      if (v.alpha <= 0f) return true
      v = v.parent as? View
    }
    return false
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (container == null && !skipped) drawBody(canvas)
    super.dispatchDraw(canvas)
  }

  private val sourcePos = IntArray(2)
  private val at = Where()
  private var warnedNested = false

  private fun drawBody(canvas: Canvas) {
    val source = GlassRegistry.find(sourceName, this)
    if (source != null && isInside(source)) {
      if (!warnedNested) {
        Log.w(TAG, "GlassView is inside its own GlassSource \"${source.name}\". Place it next to the source, not in it.")
        warnedNested = true
      }
      renderer.draw(canvas, width, height, shapes(), 0f, style, null, at, TiltLight.x, TiltLight.y)
      return
    }
    if (source != null) at.find(this, source)
    // A second, usually hidden, source drawn over the first.
    renderer.overlay = null
    renderer.overlayView = null
    val over = overlayName?.let { GlassRegistry.find(it, this) }
    if (over != null && !isInside(over)) {
      renderer.overlay = over.contentNode
      renderer.overlayView = over
      renderer.overlayAt.find(this, over)
    }
    val lx = if (tiltShine) TiltLight.x else DEFAULT_LIGHT_X
    val ly = if (tiltShine) TiltLight.y else DEFAULT_LIGHT_Y
    renderer.draw(canvas, width, height, shapes(), 0f, style, source, at, lx, ly)
  }

  private fun shapes(): List<GlassShape> {
    currentShape(shapeList[0])
    return shapeList
  }

  private fun isInside(source: GlassSourceView): Boolean {
    var p = parent
    while (p != null) {
      if (p === source) return true
      p = p.parent
    }
    return false
  }

  // Touch: observe only. Events continue to React Native unchanged, so
  // Pressable and gesture handlers inside the glass keep working.
  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    if (interactive && isEnabled && motionAllowed()) track(event)
    return super.dispatchTouchEvent(event)
  }

  private fun track(event: MotionEvent) {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        press.target = 1f
        follow(event.x, event.y)
        startAnimating()
      }
      MotionEvent.ACTION_MOVE -> {
        follow(event.x, event.y)
        startAnimating()
      }
      MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
        press.target = 0f
        pullX.target = 0f
        pullY.target = 0f
        stretchX.target = 0f
        stretchY.target = 0f
        startAnimating()
      }
    }
  }

  private var touchX = 0f
  private var touchY = 0f

  private fun follow(x: Float, y: Float) {
    val w = width.toFloat()
    val h = height.toFloat()
    if (w <= 0f || h <= 0f) return
    touchX = x.coerceIn(0f, w)
    touchY = y.coerceIn(0f, h)
    val e = elasticity
    val offX = x - w / 2f
    val offY = y - h / 2f
    // Rubber band: the further the finger goes, the less the body follows.
    val limit = min(w, h) * 0.22f * e
    pullX.target = rubber(offX * 0.14f * e, limit)
    pullY.target = rubber(offY * 0.14f * e, limit)
    val dist = hypot(offX, offY)
    stretchX.target = 0f
    stretchY.target = 0f
    if (dist > 1f) {
      val reach = (dist / max(w, h)).coerceAtMost(1.2f)
      stretchX.target = 0.10f * e * reach * abs(offX) / dist
      stretchY.target = 0.10f * e * reach * abs(offY) / dist
    }
  }

  private fun rubber(v: Float, limit: Float): Float {
    if (limit <= 0f) return 0f
    val a = abs(v)
    val r = limit * (1f - 1f / (a / limit + 1f))
    return if (v < 0f) -r else r
  }

  companion object {
    private const val TAG = "RajoGlass"
    internal val DEFAULT_TINT = Color.argb(20, 255, 255, 255)
    internal const val DEFAULT_LIGHT_X = -0.45f
    internal const val DEFAULT_LIGHT_Y = -0.89f
  }
}

internal class BrightnessEvent(
  surfaceId: Int,
  viewId: Int,
  private val light: Boolean,
  private val value: Float,
) : com.facebook.react.uimanager.events.Event<BrightnessEvent>(surfaceId, viewId) {
  override fun getEventName() = "topBrightness"
  override fun getEventData(): com.facebook.react.bridge.WritableMap =
    com.facebook.react.bridge.Arguments.createMap().apply {
      putBoolean("light", light)
      putDouble("brightness", value.toDouble())
    }
}

private const val PROBE_EVERY_MS = 200L
private const val CALM_MS = 100L
private const val LOOK_ANYWAY_MS = 1000L
