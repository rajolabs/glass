/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package rajolabs.glass.example

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import android.view.View
import android.view.ViewGroup
import android.view.animation.PathInterpolator
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager
import kotlin.math.hypot
import kotlin.math.max

/**
 * Changes between light and dark in a circle. A still of the old look is
 * laid over the app, the app changes underneath, and then the still is
 * opened from a point, or drawn back into it.
 */
class ThemeReveal(private val app: ReactApplicationContext) : ReactContextBaseJavaModule(app) {
  private val main = Handler(Looper.getMainLooper())
  private var still: Still? = null

  override fun getName() = "ThemeReveal"

  /** Lays the still over the app. False if there is to be no motion. */
  @ReactMethod
  fun hold(done: Promise) {
    main.post {
      val window = app.currentActivity?.window
      val root = window?.decorView as? ViewGroup
      val still = Build.VERSION.SDK_INT >= 26 && ValueAnimator.areAnimatorsEnabled()
      if (root == null || !still || this.still != null || root.width == 0) {
        done.resolve(false)
        return@post
      }
      val picture = Bitmap.createBitmap(root.width, root.height, Bitmap.Config.ARGB_8888)
      try {
        PixelCopy.request(window, picture, { result ->
          if (result == PixelCopy.SUCCESS) {
            this.still = Still(root.context, picture).also {
              root.addView(it, ViewGroup.LayoutParams(root.width, root.height))
            }
            // Never leave it there if the app fails to call back.
            main.postDelayed(tooLate, 1500)
          }
          done.resolve(result == PixelCopy.SUCCESS)
        }, main)
      } catch (e: IllegalArgumentException) {
        done.resolve(false)
      }
    }
  }

  private val tooLate = Runnable { still?.let(::remove) }

  /**
   * @param x where the circle starts or ends, dp
   * @param grow the new look opens from the point; otherwise the old one
   *   draws back into it
   */
  @ReactMethod
  fun play(x: Double, y: Double, grow: Boolean) {
    main.post {
      val view = still ?: return@post
      main.removeCallbacks(tooLate)
      val density = view.resources.displayMetrics.density
      view.x0 = x.toFloat() * density
      view.y0 = y.toFloat() * density
      view.hole = grow
      val far = hypot(max(view.x0, view.width - view.x0), max(view.y0, view.height - view.y0))
      ValueAnimator.ofFloat(if (grow) 0f else far, if (grow) far else 0f).apply {
        duration = if (grow) 620 else 520
        interpolator = if (grow) PathInterpolator(0.4f, 0f, 0.2f, 1f) else PathInterpolator(0.4f, 0f, 0.3f, 1f)
        addUpdateListener { view.radius = it.animatedValue as Float }
        addListener(object : AnimatorListenerAdapter() {
          override fun onAnimationEnd(animation: Animator) = remove(view)
        })
        start()
      }
    }
  }

  private fun remove(view: Still) {
    (view.parent as? ViewGroup)?.removeView(view)
    if (still === view) still = null
  }

  private class Still(context: Context, picture: Bitmap) : View(context) {
    var x0 = 0f
    var y0 = 0f
    /** The still has a hole, rather than being only the circle. */
    var hole = true
    var radius = 0f
      set(value) { field = value; invalidate() }

    private val path = Path()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = BitmapShader(picture, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP)
    }

    override fun onDraw(canvas: Canvas) {
      if (!hole) {
        canvas.drawCircle(x0, y0, radius, paint)
        return
      }
      path.rewind()
      path.fillType = Path.FillType.EVEN_ODD
      path.addRect(0f, 0f, width.toFloat(), height.toFloat(), Path.Direction.CW)
      if (radius > 0f) path.addCircle(x0, y0, radius, Path.Direction.CW)
      canvas.drawPath(path, paint)
    }
  }
}

class ThemeRevealPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(ThemeReveal(reactContext), CameraHole(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
