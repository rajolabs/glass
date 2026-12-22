/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import kotlin.math.abs
import kotlin.math.min

/**
 * Damped spring, integrated in small fixed steps so it stays stable at any
 * frame rate. Stiffness and damping are per unit mass.
 */
internal class Spring(
  var stiffness: Float,
  var damping: Float,
  initial: Float = 0f,
) {
  var value = initial
  var velocity = 0f
  var target = initial

  val isAtRest: Boolean
    get() = velocity == 0f && value == target

  /** Advances by [dt] seconds. Returns true while the spring is still moving. */
  fun step(dt: Float): Boolean {
    var remaining = min(dt, MAX_FRAME)
    while (remaining > 0f) {
      val h = min(remaining, SUB_STEP)
      val force = -stiffness * (value - target) - damping * velocity
      velocity += force * h
      value += velocity * h
      remaining -= h
    }
    if (abs(velocity) < REST_VELOCITY && abs(value - target) < REST_DISTANCE) {
      value = target
      velocity = 0f
      return false
    }
    return true
  }

  fun snapTo(v: Float) {
    value = v
    target = v
    velocity = 0f
  }

  private companion object {
    const val SUB_STEP = 1f / 240f
    const val MAX_FRAME = 1f / 20f
    const val REST_VELOCITY = 0.002f
    const val REST_DISTANCE = 0.0005f
  }
}
