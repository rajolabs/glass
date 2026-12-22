/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

package com.rajolabs.glass

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.RajoGlassContainerManagerDelegate
import com.facebook.react.viewmanagers.RajoGlassContainerManagerInterface
import com.facebook.react.viewmanagers.RajoGlassFadeManagerDelegate
import com.facebook.react.viewmanagers.RajoGlassFadeManagerInterface
import com.facebook.react.viewmanagers.RajoGlassPullManagerDelegate
import com.facebook.react.viewmanagers.RajoGlassPullManagerInterface
import com.facebook.react.viewmanagers.RajoGlassSourceManagerDelegate
import com.facebook.react.viewmanagers.RajoGlassSourceManagerInterface
import com.facebook.react.viewmanagers.RajoGlassViewManagerDelegate
import com.facebook.react.viewmanagers.RajoGlassViewManagerInterface

@ReactModule(name = GlassViewManager.NAME)
class GlassViewManager : ViewGroupManager<GlassView>(), RajoGlassViewManagerInterface<GlassView> {
  private val delegate = RajoGlassViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<GlassView> = delegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = GlassView(context)

  override fun setSource(view: GlassView, value: String?) { view.sourceName = value }
  override fun setOverlay(view: GlassView, value: String?) { view.overlayName = value }
  override fun setCornerRadius(view: GlassView, value: Float) { view.cornerRadiusDp = value }
  override fun setGlassTint(view: GlassView, value: Int?) { view.setGlassTint(value) }
  override fun setRefraction(view: GlassView, value: Float) { view.refraction = value }
  override fun setFrost(view: GlassView, value: Float) { view.frostDp = value }
  override fun setDispersion(view: GlassView, value: Float) { view.setDispersion(value) }
  override fun setShine(view: GlassView, value: Float) { view.setShine(value) }
  override fun setEdge(view: GlassView, value: Float) { view.edgeDp = value }
  override fun setDepth(view: GlassView, value: Float) { view.depth = value }
  override fun setShadow(view: GlassView, value: Float) { view.shadow = value }
  override fun setInteractive(view: GlassView, value: Boolean) { view.interactive = value }
  override fun setElasticity(view: GlassView, value: Float) { view.elasticity = value }
  override fun setTiltShine(view: GlassView, value: Boolean) { view.tiltShine = value }
  override fun setAdaptive(view: GlassView, value: Boolean) { view.adaptive = value }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
    mutableMapOf("topBrightness" to mapOf("registrationName" to "onBrightness"))

  companion object {
    const val NAME = "RajoGlassView"
  }
}

@ReactModule(name = GlassSourceManager.NAME)
class GlassSourceManager : ViewGroupManager<GlassSourceView>(), RajoGlassSourceManagerInterface<GlassSourceView> {
  private val delegate = RajoGlassSourceManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<GlassSourceView> = delegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = GlassSourceView(context)

  override fun setName(view: GlassSourceView, value: String?) {
    view.name = value ?: GlassRegistry.DEFAULT
  }

  override fun setHidden(view: GlassSourceView, value: Boolean) { view.hidden = value }

  companion object {
    const val NAME = "RajoGlassSource"
  }
}

@ReactModule(name = GlassContainerManager.NAME)
class GlassContainerManager : ViewGroupManager<GlassContainerView>(), RajoGlassContainerManagerInterface<GlassContainerView> {
  private val delegate = RajoGlassContainerManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<GlassContainerView> = delegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = GlassContainerView(context)

  override fun setSource(view: GlassContainerView, value: String?) { view.sourceName = value }
  override fun setSpacing(view: GlassContainerView, value: Float) { view.spacingDp = value }

  companion object {
    const val NAME = "RajoGlassContainer"
  }
}

@ReactModule(name = GlassFadeManager.NAME)
class GlassFadeManager : ViewGroupManager<GlassFadeView>(), RajoGlassFadeManagerInterface<GlassFadeView> {
  private val delegate = RajoGlassFadeManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<GlassFadeView> = delegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = GlassFadeView(context)

  override fun setSource(view: GlassFadeView, value: String?) { view.sourceName = value }
  override fun setEdge(view: GlassFadeView, value: String?) { view.atTop = value != "bottom" }
  override fun setBlur(view: GlassFadeView, value: Float) { view.blurDp = value }
  override fun setFadeColor(view: GlassFadeView, value: Int?) { view.fadeColor = value ?: android.graphics.Color.TRANSPARENT }

  companion object {
    const val NAME = "RajoGlassFade"
  }
}

@ReactModule(name = GlassPullManager.NAME)
class GlassPullManager : ViewGroupManager<GlassPullView>(), RajoGlassPullManagerInterface<GlassPullView> {
  private val delegate = RajoGlassPullManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<GlassPullView> = delegate
  override fun getName() = NAME
  override fun createViewInstance(context: ThemedReactContext) = GlassPullView(context)

  override fun setEnabled(view: GlassPullView, value: Boolean) { view.pullEnabled = value }
  override fun setHold(view: GlassPullView, value: Float) { view.holdDp = value }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> = mutableMapOf(
    "topPull" to mapOf("registrationName" to "onPull"),
    "topPullEnd" to mapOf("registrationName" to "onPullEnd"),
    "topCamera" to mapOf("registrationName" to "onCamera"),
  )

  companion object {
    const val NAME = "RajoGlassPull"
  }
}
