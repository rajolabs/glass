/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import android.view.View
import java.lang.ref.WeakReference

/**
 * Connects glass surfaces to the content they look through. Sources are
 * found by name; a surface that mounts before its source waits and redraws
 * as soon as the source appears.
 *
 * Several sources may share a name at once, as when a navigation stack
 * keeps the previous screen mounted under the next one. Each surface then
 * looks through the source closest to it in the view tree (the one in its
 * own screen), and the newest one when that does not decide it.
 */
internal object GlassRegistry {
  private val sources = HashMap<String, MutableList<WeakReference<GlassSourceView>>>()
  private val waiting = ArrayList<WeakReference<GlassSurface>>()

  private fun live(name: String): MutableList<WeakReference<GlassSourceView>> {
    val list = sources.getOrPut(name) { ArrayList() }
    list.removeAll { it.get() == null }
    return list
  }

  fun register(name: String, source: GlassSourceView) {
    val list = live(name)
    list.removeAll { it.get() === source }
    // Glass already showing a source under this name may now have a closer
    // one; let it look again.
    val others = list.mapNotNull { it.get() }
    list.add(WeakReference(source))
    others.forEach { it.notifyWatchers() }
    val ready = waiting.mapNotNull { it.get() }
    waiting.clear()
    ready.forEach { it.onSourceChanged() }
  }

  fun unregister(name: String, source: GlassSourceView) {
    val list = live(name)
    list.removeAll { it.get() === source }
    if (list.isEmpty()) sources.remove(name)
    source.notifyWatchers()
  }

  fun find(name: String?, surface: GlassSurface): GlassSourceView? {
    val found = look(name, surface)
    found?.watch(surface)
    if (found == null && waiting.none { it.get() === surface }) {
      waiting.add(WeakReference(surface))
    }
    return found
  }

  /** The same source, without asking to be told when it changes. */
  fun look(name: String?, surface: GlassSurface): GlassSourceView? {
    val list = live(name ?: DEFAULT)
    return when (list.size) {
      0 -> null
      1 -> list[0].get()
      else -> closest(list, surface)
    }
  }

  /** The source sharing the nearest common ancestor; newest on a tie. */
  private fun closest(list: List<WeakReference<GlassSourceView>>, surface: GlassSurface): GlassSourceView? {
    val view = surface as? View ?: return list.last().get()
    val chain = HashMap<Any, Int>()
    var p: Any? = view
    var depth = 0
    while (p != null) {
      chain[p] = depth++
      p = (p as? View)?.parent
    }
    var best: GlassSourceView? = null
    var bestDepth = Int.MAX_VALUE
    for (ref in list) {
      val s = ref.get() ?: continue
      var q: Any? = s
      var d = Int.MAX_VALUE
      while (q != null) {
        val hit = chain[q]
        if (hit != null) {
          d = hit
          break
        }
        q = (q as? View)?.parent
      }
      if (d <= bestDepth) {
        bestDepth = d
        best = s
      }
    }
    return best
  }

  const val DEFAULT = "default"
}

internal interface GlassSurface {
  fun onSourceChanged()
}
