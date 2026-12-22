/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.graphics.Matrix
import android.view.View

/**
 * Where one view lies as seen from another, to a fraction of a pixel and
 * with any scale or rotation either is animated with.
 *
 * Glass draws its source through this, so what it shows stays exactly
 * where it is on screen while the glass itself moves and stretches.
 */
internal class Where {
  val matrix = Matrix()
  private val mine = Matrix()
  private val back = Matrix()

  /** Sets [matrix] to map [other]'s coordinates to [view]'s. */
  fun find(view: View, other: View) {
    toRoot(other, matrix)
    toRoot(view, mine)
    // A view scaled to nothing cannot be mapped into, or seen.
    if (mine.invert(back)) matrix.postConcat(back)
  }

  companion object {
    fun toRoot(view: View, out: Matrix) {
      out.reset()
      var v = view
      while (true) {
        out.postConcat(v.matrix)
        out.postTranslate(v.left.toFloat(), v.top.toFloat())
        v = v.parent as? View ?: return
        out.postTranslate(-v.scrollX.toFloat(), -v.scrollY.toFloat())
      }
    }
  }
}
