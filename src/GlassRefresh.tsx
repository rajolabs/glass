/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
  type ColorValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import NativeGlassContainer from './specs/RajoGlassContainerNativeComponent';
import NativeGlassPull from './specs/RajoGlassPullNativeComponent';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';

const Pull = Animated.createAnimatedComponent(NativeGlassPull);

export type GlassRefreshProps = {
  /** Your screen: the GlassSource with the list in it, and what lies on it. */
  children: ReactNode;
  /** True from `onRefresh` until the new content is there. */
  refreshing: boolean;
  onRefresh: () => void;
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /** How far from the top the drop waits, to its middle, in dp.
   * Defaults to 72. */
  top?: number;
  /** Colour washed over the drop. */
  tint?: ColorValue;
  /** For dark screens. Follows the phone when left out. */
  dark?: boolean;
  /** `false` leaves the screen as it is, with nothing to pull. */
  enabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** How far the pull has to come before the drop tears off, dp. */
const TEAR = 88;
const DROP = 32;
/** The glass that stays round the camera while the drop hangs from it. */
const ROOT = 36;
/** Beads that make the neck between the two. */
const NECK = [0.2, 0.4, 0.6, 0.8];
const BEAD = 22;
/** Small drops that circle the big one while it waits. */
const MOON = 11;
const ORBIT = 23;
/** As good as gone. Zero would make React Native forget where it was. */
const NIL = 0.03;

const TURN = Array.from({ length: 33 }, (_, i) => i / 32);

/**
 * Pull to refresh, as a drop of glass that comes out of the front camera.
 * It stretches with the pull, tears off, waits with two small drops running
 * round it, and is drawn back in when the new content is there. On a phone
 * with no camera in its screen it comes over the top edge.
 *
 * Android only for now; elsewhere it shows its children and nothing else.
 */
export function GlassRefresh(props: GlassRefreshProps) {
  if (Platform.OS !== 'android')
    return <View style={[s.fill, props.style]}>{props.children}</View>;
  return <Refresh {...props} />;
}

function Refresh({
  children,
  refreshing,
  onRefresh,
  source,
  top = 72,
  tint,
  dark,
  enabled = true,
  style,
}: GlassRefreshProps) {
  const scheme = useColorScheme();
  const isDark = dark ?? scheme === 'dark';
  const { width } = useWindowDimensions();
  const [hole, setHole] = useState<{ x: number; y: number } | null>(null);
  const cam = hole ?? { x: width / 2, y: -ROOT };

  const pull = useRef(new Animated.Value(0)).current;
  /** 0 hanging from the camera .. 1 torn off. */
  const torn = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  /** The small drops: 0 inside the big one .. 1 on their way round it. */
  const work = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  /** Waiting for the new content, or on the way back to the camera. */
  const [state, setState] = useState<'idle' | 'busy' | 'home'>('idle');
  const busy = state === 'busy';
  const now = useRef({ torn: false, busy: false, calm: false }).current;
  const live = useRef({ refreshing, onRefresh });
  live.current = { refreshing, onRefresh };

  useEffect(() => {
    const set = (on: boolean) => {
      now.calm = on;
    };
    AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => sub.remove();
  }, [now]);

  const act = useMemo(() => {
    const spring = (v: Animated.Value, to: number, k: number, c: number) =>
      Animated.spring(v, {
        toValue: to,
        stiffness: k,
        damping: c,
        useNativeDriver: true,
      });
    const time = (v: Animated.Value, to: number, duration: number) =>
      Animated.timing(v, {
        toValue: to,
        duration,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    let turning: Animated.CompositeAnimation | undefined;
    const tear = (off: boolean) => {
      if (now.torn === off) return;
      now.torn = off;
      time(torn, off ? 1 : 0, 130).start();
      if (off) {
        wobble.setValue(1);
        spring(wobble, 0, 240, 9).start();
      }
    };
    const wait = () => {
      now.busy = true;
      setState('busy');
      tear(true);
      spring(pull, TEAR, 220, 24).start();
      // With less motion asked for, the drop just waits.
      if (now.calm) return;
      spin.setValue(0);
      turning = Animated.loop(
        Animated.timing(spin, {
          toValue: 1,
          duration: 1150,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );
      turning.start();
      spring(work, 1, 160, 16).start();
    };
    const finish = () => {
      if (!now.busy) return;
      now.busy = false;
      setState('home');
      time(work, 0, 200).start(() => {
        turning?.stop();
        if (now.busy) return;
        // Back the way it came. The camera reaches out for it near the end.
        Animated.parallel([
          Animated.timing(pull, {
            toValue: 0,
            duration: 360,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.sequence([Animated.delay(190), time(torn, 0, 120)]),
        ]).start(() => {
          if (now.busy) return;
          now.torn = false;
          setState('idle');
        });
      });
    };
    const drop = () => {
      if (!now.torn) {
        spring(pull, 0, 260, 30).start();
        return;
      }
      wait();
      live.current.onRefresh();
      // In case there was nothing to wait for.
      setTimeout(() => !live.current.refreshing && finish(), 400);
    };
    return { tear, wait, finish, drop };
  }, [now, pull, spin, torn, wobble, work]);

  useEffect(() => {
    if (refreshing && !now.busy) act.wait();
    else if (!refreshing) act.finish();
  }, [refreshing, act, now]);

  const onPull = useMemo(
    () =>
      Animated.event([{ nativeEvent: { distance: pull } }], {
        useNativeDriver: true,
        listener: (e: { nativeEvent: { distance: number } }) => {
          const d = e.nativeEvent.distance;
          if (d >= TEAR) act.tear(true);
          else if (d < TEAR * 0.72) act.tear(false);
        },
      }),
    [act, pull]
  );

  // The way from the camera: across first, then down, clear of a button in
  // the corner. Past the tearing point it gives a little more.
  const stops = [0, 0.25, 0.5, 0.75, 1, 1.25];
  const path = (axis: 'x' | 'y', share = 1) =>
    pull.interpolate({
      inputRange: stops.map((v) => v * TEAR),
      outputRange: stops.map((v) => {
        const w = v * share;
        const over = Math.max(0, w - 1) * 40;
        const eased = Math.min(1, w);
        return axis === 'x'
          ? (width / 2 - cam.x) * eased
          : (top - cam.y) * eased * (0.6 + 0.4 * eased) + over;
      }),
      extrapolate: 'clamp',
    });
  const size = (values: [number, number, number, number]) =>
    pull.interpolate({
      inputRange: [0, 0.12 * TEAR, 0.5 * TEAR, TEAR],
      outputRange: values,
      extrapolate: 'clamp',
    });
  const kept = torn.interpolate({
    inputRange: [0, 1],
    outputRange: [1, NIL],
  });
  const dropX = path('x');
  const dropY = path('y');
  const full = size([NIL, 0.6, 0.85, 1]);
  const squash = (by: number) => Animated.add(1, Animated.multiply(wobble, by));
  const moon = (phase: number, fn: (a: number) => number) =>
    Animated.multiply(
      work,
      spin.interpolate({
        inputRange: TURN,
        // Out and in twice a turn, so they come off the drop and join it again.
        outputRange: TURN.map(
          (k) =>
            ORBIT *
            (1 + 0.28 * Math.sin(k * Math.PI * 4)) *
            fn((k + phase) * Math.PI * 2)
        ),
      })
    );
  const glass = {
    glassTint:
      tint ?? (isDark ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.3)'),
    refraction: 1.5,
    frost: 1,
    dispersion: 0.4,
    shine: 1.3,
    edge: 10,
    interactive: false,
    elasticity: 0,
  };
  const at = (d: number) => ({
    left: cam.x - d / 2,
    top: cam.y - d / 2,
    width: d,
    height: d,
  });

  return (
    <Pull
      style={[s.fill, style]}
      enabled={enabled && state === 'idle'}
      hold={busy ? 26 : 0}
      onPull={onPull}
      onPullEnd={act.drop}
      onCamera={(e: { nativeEvent: { x: number; y: number } }) =>
        setHole({ x: e.nativeEvent.x, y: e.nativeEvent.y })
      }
    >
      {children}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: pull.interpolate({
              inputRange: [0, 3],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
        pointerEvents="none"
        accessible={busy}
        accessibilityRole="progressbar"
        accessibilityLabel={busy ? 'Refreshing' : undefined}
      >
        <NativeGlassContainer
          source={source}
          spacing={15}
          style={StyleSheet.absoluteFill}
        >
          <Animated.View
            style={[
              s.piece,
              at(DROP),
              {
                transform: [
                  { translateX: dropX },
                  { translateY: dropY },
                  { scaleX: Animated.multiply(full, squash(0.2)) },
                  { scaleY: Animated.multiply(full, squash(-0.2)) },
                ],
              },
            ]}
          >
            <NativeGlassView style={StyleSheet.absoluteFill} {...glass} />
          </Animated.View>
          <Animated.View
            style={[
              s.piece,
              at(ROOT),
              {
                transform: [
                  { scale: Animated.multiply(size([NIL, 1, 1, 0.86]), kept) },
                ],
              },
            ]}
          >
            <NativeGlassView style={StyleSheet.absoluteFill} {...glass} />
          </Animated.View>
          {NECK.map((share) => {
            const x = path('x', share);
            const y = path('y', share);
            // Torn, the neck runs back into whichever end is nearer.
            const toX = share < 0.5 ? 0 : dropX;
            const toY = share < 0.5 ? 0 : dropY;
            const run = (from: typeof x, to: number | typeof x) =>
              Animated.add(
                from,
                Animated.multiply(torn, Animated.subtract(to, from))
              );
            return (
              <Animated.View
                key={share}
                style={[
                  s.piece,
                  at(BEAD),
                  {
                    transform: [
                      { translateX: run(x, toX) },
                      { translateY: run(y, toY) },
                      {
                        scale: Animated.multiply(
                          size([NIL, 1, 0.85, share === 0.4 ? 0.5 : 0.62]),
                          kept
                        ),
                      },
                    ],
                  },
                ]}
              >
                <NativeGlassView style={StyleSheet.absoluteFill} {...glass} />
              </Animated.View>
            );
          })}
          {[0, 0.5].map((phase) => (
            <Animated.View
              key={phase}
              style={[
                s.piece,
                at(MOON),
                {
                  transform: [
                    { translateX: Animated.add(dropX, moon(phase, Math.cos)) },
                    { translateY: Animated.add(dropY, moon(phase, Math.sin)) },
                    {
                      scale: work.interpolate({
                        inputRange: [0, 1],
                        outputRange: [NIL, 1],
                        extrapolate: 'clamp',
                      }),
                    },
                  ],
                },
              ]}
            >
              <NativeGlassView style={StyleSheet.absoluteFill} {...glass} />
            </Animated.View>
          ))}
        </NativeGlassContainer>
      </Animated.View>
    </Pull>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  piece: { position: 'absolute' },
});
