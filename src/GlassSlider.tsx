/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  useColorScheme,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';
import NativeGlassSource from './specs/RajoGlassSourceNativeComponent';

export type GlassSliderProps = {
  /** 0 to 1. */
  value: number;
  /** Called as the knob moves, with a value from 0 to 1. */
  onChange: (value: number) => void;
  /** Called once when the finger lets go. */
  onRelease?: (value: number) => void;
  /** Full width in dp, knob included. */
  width: number;
  /** Colour of the filled part. */
  color?: string;
  /** Lighter track for dark screens. Follows the phone when left out. */
  dark?: boolean;
  style?: StyleProp<ViewStyle>;
};

const BAR_H = 6;
const KNOB_W = 40;
const KNOB_H = 24;
const SWELL = 1.5;
const BOX_H = KNOB_H * SWELL;

let nextId = 0;

/**
 * A slider whose knob is a drop of glass. White at rest; held, it swells
 * and clears, and the coloured fill and the track bend round its rim. It
 * stretches along its path when moved fast.
 */
export function GlassSlider({
  value,
  onChange,
  onRelease,
  width,
  color = '#FF9A3C',
  dark,
  style,
}: GlassSliderProps) {
  const scheme = useColorScheme();
  const isDark = dark ?? scheme === 'dark';
  const rest = isDark ? 'rgba(120,120,128,0.36)' : 'rgba(120,120,120,0.2)';
  const name = useRef(`rajo-slider-${nextId++}`).current;
  const run = width - KNOB_W;

  const pos = useRef(new Animated.Value(value)).current;
  const press = useRef(new Animated.Value(0)).current;
  const speed = useRef(new Animated.Value(0)).current;

  const state = useRef({
    v: value,
    start: value,
    run,
    held: false,
    onChange,
    onRelease,
  });
  state.current.run = run;
  state.current.onChange = onChange;
  state.current.onRelease = onRelease;

  // Follow a value changed from outside, but never while held: a value
  // that keeps moving on its own (a song's progress) must not pull the
  // knob out from under the finger.
  useEffect(() => {
    if (state.current.held) return;
    if (Math.abs(value - state.current.v) > 0.0001) {
      state.current.v = value;
      Animated.spring(pos, {
        toValue: value,
        stiffness: 1000,
        damping: 63,
        useNativeDriver: true,
      }).start();
    }
  }, [value, pos]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        state.current.held = true;
        state.current.start = state.current.v;
        Animated.spring(press, {
          toValue: 1,
          stiffness: 1000,
          damping: 63,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (_, g) => {
        const s = state.current;
        const v = Math.max(0, Math.min(1, s.start + g.dx / s.run));
        s.v = v;
        pos.setValue(v);
        speed.setValue(Math.max(-0.2, Math.min(0.2, g.vx * 0.25)));
        s.onChange(v);
      },
      onPanResponderRelease: () => {
        state.current.held = false;
        state.current.onRelease?.(state.current.v);
        Animated.spring(press, {
          toValue: 0,
          stiffness: 1000,
          damping: 63,
          useNativeDriver: true,
        }).start();
        Animated.spring(speed, {
          toValue: 0,
          stiffness: 300,
          damping: 24,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderTerminate: () => {
        state.current.held = false;
        Animated.spring(press, {
          toValue: 0,
          stiffness: 1000,
          damping: 63,
          useNativeDriver: true,
        }).start();
        speed.setValue(0);
      },
    })
  ).current;

  // The fill is a full-width bar slid in from the left, so it runs
  // natively. Its end follows the knob's centre.
  const fillShift = pos.interpolate({
    inputRange: [0, 1],
    outputRange: [KNOB_W / 2 - width, KNOB_W / 2 + run - width],
  });
  const knobX = pos.interpolate({ inputRange: [0, 1], outputRange: [0, run] });
  const grow = press.interpolate({
    inputRange: [0, 1],
    outputRange: [1 / SWELL, 1],
  });
  const along = Animated.divide(
    1,
    Animated.subtract(1, Animated.multiply(speed, 0.75))
  );
  const across = Animated.subtract(
    1,
    Animated.multiply(Animated.multiply(speed, speed), 2.5)
  );
  const knobMove = {
    transform: [
      { translateX: knobX },
      { scaleX: Animated.multiply(grow, along) },
      { scaleY: Animated.multiply(grow, across) },
    ],
  };
  const white = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const clear = press.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 1, 1],
  });

  const bar = (
    <View style={[sl.bar, { width, backgroundColor: rest }]}>
      <Animated.View
        style={[
          sl.fill,
          {
            width,
            backgroundColor: color,
            transform: [{ translateX: fillShift }],
          },
        ]}
      />
    </View>
  );

  return (
    <View
      style={[{ width, height: BOX_H, direction: 'ltr' }, style]}
      accessible
      accessibilityRole="adjustable"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      onAccessibilityAction={(e) => {
        const step = e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1;
        onChange(Math.max(0, Math.min(1, value + step)));
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      {...pan.panHandlers}
    >
      {bar}
      <NativeGlassSource
        name={name}
        hidden
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        {bar}
      </NativeGlassSource>
      <Animated.View
        pointerEvents="none"
        style={[sl.lens, knobMove, { opacity: clear }]}
      >
        <NativeGlassView
          style={StyleSheet.absoluteFill}
          source={name}
          glassTint="rgba(255,255,255,0)"
          refraction={0.9}
          edge={10}
          dispersion={0.6}
          shine={1}
          frost={0}
          depth={1}
          interactive={false}
          elasticity={0}
        />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[sl.lens, sl.white, knobMove, { opacity: white }]}
      />
    </View>
  );
}

const sl = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    top: (BOX_H - BAR_H) / 2,
    height: BAR_H,
    borderRadius: BAR_H / 2,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: BAR_H / 2,
  },
  lens: {
    position: 'absolute',
    left: -(KNOB_W * (SWELL - 1)) / 2,
    top: 0,
    width: KNOB_W * SWELL,
    height: BOX_H,
    borderRadius: BOX_H / 2,
  },
  white: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
