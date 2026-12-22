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

export type GlassToggleProps = {
  value: boolean;
  onChange: (value: boolean) => void;
  /** Colour of the track when on. */
  color?: string;
  /** Darker off track for dark screens. Follows the phone when left out. */
  dark?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const TRACK_W = 64;
const TRACK_H = 28;
const KNOB_W = 40;
const KNOB_H = 24;
const PAD = 2;
const TRAVEL = TRACK_W - KNOB_W - PAD * 2;
/** How long the knob takes to cross the track, in ms. It stays a drop of
 * glass all the way and turns white again only as it lands. */
const CROSS = 170;
/** How much the knob swells while held. */
const SWELL = 1.5;

let nextId = 0;

/**
 * A switch whose knob is a drop of glass.
 *
 * At rest the knob is plain white. Pressed, it swells and clears, and you
 * look through it at the track: the coloured fill bends round its rim. It can
 * be dragged as well as tapped, and squashes along its path when flicked.
 *
 * The lens is laid out at its swollen size and shrunk at rest, so while
 * held it bends the track at true scale. A hidden copy of the track is
 * what the lens sees, so it works on any background.
 */
export function GlassToggle({
  value,
  onChange,
  color = '#FF9A3C',
  dark,
  disabled = false,
  style,
}: GlassToggleProps) {
  const scheme = useColorScheme();
  const isDark = dark ?? scheme === 'dark';
  const off = isDark ? 'rgba(120,120,128,0.36)' : 'rgba(120,120,120,0.2)';
  const live = useRef({ disabled });
  live.current.disabled = disabled;
  const name = useRef(`rajo-toggle-${nextId++}`).current;

  // Position 0..1 and the press, on the native driver.
  const pos = useRef(new Animated.Value(value ? 1 : 0)).current;
  const press = useRef(new Animated.Value(0)).current;
  const speed = useRef(new Animated.Value(0)).current;
  // The track colour can't run natively, so it has its own copy.
  const fillPos = useRef(new Animated.Value(value ? 1 : 0)).current;

  const state = useRef({ at: value ? 1 : 0, dragged: false, value, onChange });
  state.current.value = value;
  state.current.onChange = onChange;

  const settle = (to: number) => {
    state.current.at = to;
    Animated.spring(pos, {
      toValue: to,
      stiffness: 600,
      damping: 46,
      useNativeDriver: true,
    }).start();
    Animated.spring(fillPos, {
      toValue: to,
      stiffness: 600,
      damping: 46,
      useNativeDriver: false,
    }).start();
  };

  // Follow a value changed from outside.
  useEffect(() => {
    const to = value ? 1 : 0;
    if (to !== state.current.at) settle(to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const down = () => {
    Animated.spring(press, {
      toValue: 1,
      stiffness: 1000,
      damping: 63,
      useNativeDriver: true,
    }).start();
  };
  /** @param way how far the knob still has to go, 0 to 1 */
  const up = (way: number) => {
    const land = Animated.spring(press, {
      toValue: 0,
      stiffness: 1000,
      damping: 63,
      useNativeDriver: true,
    });
    // A quick tap ends before the knob has cleared, so that is finished here.
    if (way > 0.05)
      Animated.sequence([
        Animated.timing(press, {
          toValue: 1,
          duration: 60,
          useNativeDriver: true,
        }),
        Animated.delay(CROSS - 60),
        land,
      ]).start();
    else land.start();
    const rest = Animated.spring(speed, {
      toValue: 0,
      stiffness: 300,
      damping: 14,
      useNativeDriver: true,
    });
    // It draws out long as it sets off, and wobbles as it lands.
    if (way > 0.5)
      Animated.sequence([
        Animated.timing(speed, {
          toValue: 0.14,
          duration: 80,
          useNativeDriver: true,
        }),
        rest,
      ]).start();
    else rest.start();
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        state.current.dragged = false;
        down();
      },
      onPanResponderMove: (_, g) => {
        if (Math.abs(g.dx) > 2) state.current.dragged = true;
        if (!state.current.dragged) return;
        const from = state.current.value ? 1 : 0;
        const v = Math.max(0, Math.min(1, from + g.dx / TRAVEL));
        state.current.at = v;
        pos.setValue(v);
        fillPos.setValue(v);
        speed.setValue(Math.max(-0.2, Math.min(0.2, g.vx * 0.4)));
      },
      onPanResponderRelease: () => {
        const s = state.current;
        const next = s.dragged ? s.at >= 0.5 : !s.value;
        const way = Math.abs((next ? 1 : 0) - s.at);
        settle(next ? 1 : 0);
        up(way);
        if (next !== s.value) s.onChange(next);
      },
      onPanResponderTerminate: () => {
        settle(state.current.value ? 1 : 0);
        up(0);
      },
    })
  ).current;

  const trackColor = fillPos.interpolate({
    inputRange: [0, 1],
    outputRange: [off, color],
  });
  const x = pos.interpolate({
    inputRange: [0, 1],
    outputRange: [PAD, PAD + TRAVEL],
  });
  // Grows from the knob to the swollen drop as it is pressed.
  const grow = press.interpolate({
    inputRange: [0, 1],
    outputRange: [1 / SWELL, 1],
  });
  // Squash along the path with speed, keeping the volume.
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
      { translateX: x },
      { scaleX: Animated.multiply(grow, along) },
      { scaleY: Animated.multiply(grow, across) },
    ],
  };
  const white = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const clear = press.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 1, 1],
  });

  const track = (
    <Animated.View style={[tg.track, { backgroundColor: trackColor }]} />
  );

  return (
    <View
      style={[tg.box, disabled && tg.disabled, style]}
      accessible
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={() => !disabled && onChange(!value)}
      {...pan.panHandlers}
    >
      {track}
      {/* What the lens sees: the track, never drawn on screen itself. */}
      <NativeGlassSource
        name={name}
        hidden
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        {track}
      </NativeGlassSource>
      <Animated.View
        pointerEvents="none"
        style={[tg.lens, knobMove, { opacity: clear }]}
      >
        <NativeGlassView
          style={StyleSheet.absoluteFill}
          source={name}
          glassTint="rgba(255,255,255,0)"
          refraction={0.62}
          edge={5}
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
        style={[tg.lens, knobMove, tg.white, { opacity: white }]}
      />
    </View>
  );
}

const tg = StyleSheet.create({
  box: {
    direction: 'ltr',
    width: TRACK_W,
    height: TRACK_H * SWELL,
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    left: 0,
    top: (TRACK_H * SWELL - TRACK_H) / 2,
    width: TRACK_W,
    height: TRACK_H,
    borderRadius: TRACK_H / 2,
  },
  // Laid out swollen, centred on the resting knob.
  lens: {
    position: 'absolute',
    left: -(KNOB_W * (SWELL - 1)) / 2,
    top: (TRACK_H * SWELL - KNOB_H * SWELL) / 2,
    width: KNOB_W * SWELL,
    height: KNOB_H * SWELL,
    borderRadius: (KNOB_H * SWELL) / 2,
  },
  disabled: { opacity: 0.45 },
  white: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
});
