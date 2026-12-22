/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import kotlin.math.sqrt

/**
 * Turns phone tilt into a light direction shared by every glass surface, so
 * the shine slides across the glass as the phone moves. The sensor runs
 * only while at least one surface is listening.
 */
internal object TiltLight : SensorEventListener {
  /** Unit vector in screen space pointing toward the light. */
  var x = -0.45f
    private set
  var y = -0.89f
    private set

  private val listeners = LinkedHashSet<() -> Unit>()
  private var manager: SensorManager? = null
  private var gx = 0f
  private var gy = 0f

  fun add(context: Context, listener: () -> Unit) {
    if (listeners.add(listener) && listeners.size == 1) {
      val sm = context.applicationContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
      val sensor = sm?.getDefaultSensor(Sensor.TYPE_GRAVITY)
        ?: sm?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
      if (sm != null && sensor != null) {
        sm.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME)
        manager = sm
      }
    }
  }

  fun remove(listener: () -> Unit) {
    if (listeners.remove(listener) && listeners.isEmpty()) {
      manager?.unregisterListener(this)
      manager = null
    }
  }

  override fun onSensorChanged(event: SensorEvent) {
    // Low-pass the gravity vector so hand shake does not flicker the shine.
    gx += (event.values[0] - gx) * 0.12f
    gy += (event.values[1] - gy) * 0.12f

    // Upright phone: gravity points down the screen, light comes from the
    // top-left. Tilting moves the light the opposite way, like a window
    // reflection would.
    val lx = -0.45f + gx * 0.09f
    val ly = -0.89f + (gy - SensorManager.GRAVITY_EARTH) * 0.06f
    val len = sqrt(lx * lx + ly * ly)
    if (len < 0.0001f) return
    val nx = lx / len
    val ny = ly / len
    if (kotlin.math.abs(nx - x) + kotlin.math.abs(ny - y) < 0.01f) return
    x = nx
    y = ny
    for (l in listeners.toList()) l()
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
