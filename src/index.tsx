/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { ColorValue, ViewProps } from 'react-native';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';
import NativeGlassSource from './specs/RajoGlassSourceNativeComponent';
import NativeGlassContainer from './specs/RajoGlassContainerNativeComponent';
import NativeGlassFade from './specs/RajoGlassFadeNativeComponent';

export type GlassSourceProps = ViewProps & {
  /**
   * Name that glass surfaces use to find this content.
   * Defaults to "default", so a single source needs no name.
   */
  name?: string;
  /**
   * Record the content for glass without showing it on screen. Use with a
   * GlassView's `overlay` to give a lens something of its own to bend,
   * such as an accent-coloured copy of the tabs under a tab bar lens.
   */
  hidden?: boolean;
};

/**
 * Wraps the content that glass looks through: a feed, a photo, a map.
 * Put glass next to it (for example in an overlay), not inside it.
 */
export function GlassSource({ name, ...rest }: GlassSourceProps) {
  return <NativeGlassSource name={name} {...rest} />;
}

export type GlassViewProps = ViewProps & {
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /**
   * Name of a second GlassSource drawn over the first, both bent together.
   * Usually a hidden source, so its content appears only through the glass.
   */
  overlay?: string;
  /** Corner radius in dp. Leave unset for a capsule. */
  cornerRadius?: number;
  /** Colour washed over the glass. Its alpha sets the strength. */
  tint?: ColorValue;
  /**
   * How strongly the rim bends light. 0 is flat, 1 is the default lens.
   * Negative values bend outward: the rim shows what surrounds the glass,
   * as a drop resting on a surface does.
   */
  refraction?: number;
  /** Frost blur in dp. 0 is perfectly clear glass. */
  frost?: number;
  /** Colour split at the rim, 0 to 1. */
  dispersion?: number;
  /** Strength of the specular rim, 0 to 1. */
  shine?: number;
  /** Width of the curved edge in dp, where the picture bends. Defaults to 14. */
  edge?: number;
  /** A soft shade just inside the rim, 0 to 1, so the glass reads as thick. Defaults to 0. */
  depth?: number;
  /** Strength of the soft shadow under the glass, 0 to 1. Defaults to 0.16. */
  shadow?: number;
  /** Swell, lean and wobble when touched. Defaults to true. */
  interactive?: boolean;
  /** Scales every spring effect. 0 turns the physics off. */
  elasticity?: number;
  /** Move the shine as the phone tilts. Defaults to true. */
  tiltShine?: boolean;
  /**
   * Called when what lies behind the glass turns light or dark, so its
   * content can switch colour: dark icons over a bright page, light ones
   * over a dark page. Also called once when it starts. `brightness` is the
   * average, 0 to 1. Android 10 and up.
   */
  onBrightness?: (change: { light: boolean; brightness: number }) => void;
};

/** A glass surface. Its children are drawn on top of the glass. */
export function GlassView({ tint, onBrightness, ...rest }: GlassViewProps) {
  return (
    <NativeGlassView
      glassTint={tint}
      adaptive={onBrightness != null}
      onBrightness={
        onBrightness ? (e) => onBrightness(e.nativeEvent) : undefined
      }
      {...rest}
    />
  );
}

export type GlassContainerProps = ViewProps & {
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /** Distance in dp at which neighbouring glass starts to merge. */
  spacing?: number;
};

/**
 * Lets the GlassView children directly inside it merge into one liquid
 * body when they come close. Up to 8 children merge.
 */
export function GlassContainer(props: GlassContainerProps) {
  return <NativeGlassContainer {...props} />;
}

export { GlassTabBar } from './GlassTabBar';
export type { GlassTab, GlassTabBarProps } from './GlassTabBar';

export type GlassFadeProps = ViewProps & {
  /** Name of the GlassSource to blur. Defaults to "default". */
  source?: string;
  /** The edge where the blur is strongest. Defaults to "top". */
  edge?: 'top' | 'bottom';
  /** Blur at the edge, in dp. Defaults to 24. */
  blur?: number;
  /** A colour that fades in toward the edge with the blur, to keep text
   * over it readable. Leave out for blur alone. */
  color?: ColorValue;
};

/**
 * Progressive blur. Lay it over the top (or bottom) of a screen: content
 * passing under it blurs more and more toward the edge instead of being
 * cut off. Android 12 and up; older phones get the colour fade only.
 */
export function GlassFade({ color, ...rest }: GlassFadeProps) {
  return <NativeGlassFade fadeColor={color} pointerEvents="none" {...rest} />;
}

export { GlassButton } from './GlassButton';
export type { GlassButtonProps } from './GlassButton';

export { GlassHost, GlassMenu } from './GlassMenu';
export type { GlassMenuItem, GlassMenuProps } from './GlassMenu';

export { GlassToggle } from './GlassToggle';
export type { GlassToggleProps } from './GlassToggle';

export { GlassSlider } from './GlassSlider';
export type { GlassSliderProps } from './GlassSlider';

export { GlassSegments } from './GlassSegments';
export type { GlassSegmentsProps } from './GlassSegments';

export { GlassRefresh } from './GlassRefresh';
export type { GlassRefreshProps } from './GlassRefresh';
