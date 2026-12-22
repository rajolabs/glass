/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  type Insets,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';

export type GlassButtonProps = {
  onPress: () => void;
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /** Text on the button. Without it the button is a circle for an icon,
   * and `accessibilityLabel` should say what it does. */
  label?: string;
  /** Draws the icon in the colour given. */
  icon?: (color: string) => ReactNode;
  /** Fills the glass with this colour, for the main action of a screen. */
  color?: string;
  /** Colour of the text and icon. Defaults to white on a filled or dark
   * button and black on a light one. */
  ink?: string;
  /** Height in dp, and the width too when there is no label. Defaults to 48. */
  size?: number;
  /** Dark glass. Follows the phone when left out. */
  dark?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  hitSlop?: number | Insets;
  /** Place and margins. Set `width` to stretch the button. */
  style?: StyleProp<ViewStyle>;
};

/**
 * A glass button: a capsule with text, or a circle with an icon. The glass
 * swells and leans toward the finger by itself.
 */
export function GlassButton({
  onPress,
  source,
  label,
  icon,
  color,
  ink,
  size = 48,
  dark,
  disabled = false,
  accessibilityLabel,
  hitSlop,
  style,
}: GlassButtonProps) {
  const scheme = useColorScheme();
  const isDark = dark ?? scheme === 'dark';
  const tone = ink ?? (color || isDark ? '#FFFFFF' : '#000000');
  return (
    <NativeGlassView
      source={source}
      style={[
        { height: size },
        label == null && { width: size },
        style,
        disabled && s.disabled,
      ]}
      glassTint={
        color ?? (isDark ? 'rgba(40,40,42,0.45)' : 'rgba(255,255,255,0.6)')
      }
      frost={4}
      interactive={!disabled}
    >
      <Pressable
        style={[s.row, label != null && { paddingHorizontal: size * 0.42 }]}
        onPress={onPress}
        disabled={disabled}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled }}
      >
        {icon?.(tone)}
        {icon && label != null ? <View style={s.gap} /> : null}
        {label != null ? (
          <Text
            style={[s.label, { color: tone, fontSize: size / 3 }]}
            numberOfLines={1}
          >
            {label}
          </Text>
        ) : null}
      </Pressable>
    </NativeGlassView>
  );
}

const s = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gap: { width: 8 },
  label: { fontWeight: '600' },
  disabled: { opacity: 0.45 },
});
