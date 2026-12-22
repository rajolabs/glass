/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.graphics.HardwareRenderer
import android.graphics.PixelFormat
import android.graphics.RenderNode
import android.hardware.HardwareBuffer
import android.media.ImageReader
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import androidx.annotation.RequiresApi

/**
 * Measures how bright the picture behind a piece of glass is.
 *
 * The source is drawn, shrunk to a 16 by 8 grid, by a small renderer of
 * its own into an image the CPU can read, and the average light of those
 * pixels is handed back on the main thread. Cheap enough to run a few
 * times a second.
 */
@RequiresApi(29)
internal class BrightnessProbe(private val onValue: (Float) -> Unit) {
  private val thread = HandlerThread("rajo-glass-probe").apply { start() }
  private val worker = Handler(thread.looper)
  private val main = Handler(Looper.getMainLooper())
  private val reader = ImageReader.newInstance(
    W, H, PixelFormat.RGBA_8888, 2,
    HardwareBuffer.USAGE_CPU_READ_OFTEN or HardwareBuffer.USAGE_GPU_COLOR_OUTPUT,
  )
  private val root = RenderNode("rajo-glass-probe").apply { setPosition(0, 0, W, H) }
  private val renderer = HardwareRenderer().apply {
    setSurface(reader.surface)
    setContentRoot(root)
  }
  @Volatile private var closed = false

  init {
    reader.setOnImageAvailableListener({ read(it) }, worker)
  }

  /**
   * @param dx source origin minus the glass origin, px
   * @param width glass size, px
   * @param base colour under the source, for parts it leaves clear
   */
  fun sample(source: RenderNode, dx: Float, dy: Float, width: Int, height: Int, base: Int) {
    if (closed || width <= 0 || height <= 0) return
    val c = root.beginRecording(W, H)
    c.drawColor(base)
    c.scale(W / width.toFloat(), H / height.toFloat())
    c.translate(dx, dy)
    c.drawRenderNode(source)
    root.endRecording()
    renderer.createRenderRequest().setWaitForPresent(false).syncAndDraw()
  }

  private fun read(r: ImageReader) {
    val image = try { r.acquireLatestImage() } catch (e: IllegalStateException) { null } ?: return
    try {
      val plane = image.planes[0]
      val buf = plane.buffer
      val row = plane.rowStride
      val px = plane.pixelStride
      var sum = 0.0
      for (y in 0 until H) {
        for (x in 0 until W) {
          val i = y * row + x * px
          val red = buf.get(i).toInt() and 0xFF
          val green = buf.get(i + 1).toInt() and 0xFF
          val blue = buf.get(i + 2).toInt() and 0xFF
          sum += 0.2126 * red + 0.7152 * green + 0.0722 * blue
        }
      }
      val v = (sum / (W * H * 255.0)).toFloat()
      main.post { if (!closed) onValue(v) }
    } finally {
      image.close()
    }
  }

  fun close() {
    if (closed) return
    closed = true
    renderer.destroy()
    worker.post {
      reader.close()
      thread.quitSafely()
    }
  }

  private companion object {
    const val W = 16
    const val H = 8
  }
}
