/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package rajolabs.glass.example

import android.graphics.RectF
import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/** Where the front camera sits in the screen. */
class CameraHole(private val app: ReactApplicationContext) : ReactContextBaseJavaModule(app) {
  override fun getName() = "CameraHole"

  /** Its middle and size in dp, or null on a phone without one. */
  @ReactMethod
  fun find(done: Promise) {
    val view = app.currentActivity?.window?.decorView
    if (view == null || Build.VERSION.SDK_INT < 29) {
      done.resolve(null)
      return
    }
    view.post {
      val cutout = view.rootWindowInsets?.displayCutout
      val box = RectF()
      if (Build.VERSION.SDK_INT >= 31) cutout?.cutoutPath?.computeBounds(box, true)
      // Older phones only tell the box around it, which may reach the edge.
      if (box.isEmpty) cutout?.boundingRectTop?.let { box.set(it) }
      if (box.isEmpty) {
        done.resolve(null)
        return@post
      }
      val density = view.resources.displayMetrics.density
      done.resolve(Arguments.createMap().apply {
        putDouble("x", (box.centerX() / density).toDouble())
        putDouble("y", (box.centerY() / density).toDouble())
        putDouble("width", (box.width() / density).toDouble())
        putDouble("height", (box.height() / density).toDouble())
      })
    }
  }
}
