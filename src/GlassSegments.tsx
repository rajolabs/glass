/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  I18nManager,
  PanResponder,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';
import NativeGlassSource from './specs/RajoGlassSourceNativeComponent';

export type GlassSegmentsProps = {
  /** What there is to choose from, in a few short words. */
  options: string[];
  /** Index of the chosen one. */
  selected: number;
  onChange: (index: number) => void;
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /** For dark screens. Follows the phone when left out. */
  dark?: boolean;
  disabled?: boolean;
  /** As wide as its parent unless given a width here. */
  style?: StyleProp<ViewStyle>;
};

const H = 44;
const PAD = 4;
const PILL_H = H - PAD * 2;
/** How far the lens stands out past the pill when it lifts, on each side. */
const OUT_X = 6;
const OUT_Y = 8;
const LENS_H = PILL_H + OUT_Y * 2;
/** How long the lens takes to cross, in ms. It turns back into the pill as
 * it lands and not before. */
const CROSS = 190;
let nextId = 0;

/**
 * A few choices side by side on a bar of glass, one of them taken. The mark
 * on it is a quiet pill until it is touched. Then it lifts into a drop that
 * bends the words it crosses, and settles on the new choice.
 *
 * It looks through a GlassSource, so put what lies behind it in one.
 */
export function GlassSegments(props: GlassSegmentsProps) {
  if (!I18nManager.isRTL) return <Segments {...props} />;
  // It works left to right inside, so it gets the choices in reverse.
  const last = props.options.length - 1;
  return (
    <Segments
      {...props}
      options={[...props.options].reverse()}
      selected={last - props.selected}
      onChange={(i) => props.onChange(last - i)}
    />
  );
}

function Segments({
  options,
  selected,
  onChange,
  source,
  dark,
  disabled = false,
  style,
}: GlassSegmentsProps) {
  const scheme = useColorScheme();
  const isDark = dark ?? scheme === 'dark';
  const ink = isDark ? '#FFFFFF' : '#000000';
  const name = useRef(`rajo-segments-${nextId++}`).current;
  const n = options.length;
  const [width, setWidth] = useState(0);
  const each = Math.max(0, width - PAD * 2) / n;

  // Which choice the pill is on, in fractions while it moves: where it
  // belongs, and how far it still is from there.
  const base = useRef(new Animated.Value(selected)).current;
  const lag = useRef(new Animated.Value(0)).current;
  const pos = useRef(Animated.add(base, lag)).current;
  // 0 the resting pill .. 1 the clear lens.
  const press = useRef(new Animated.Value(0)).current;
  const speed = useRef(new Animated.Value(0)).current;

  const live = useRef({ each, n, selected, onChange, disabled });
  live.current = { each, n, selected, onChange, disabled };
  const at = useRef({
    pos: selected,
    from: selected,
    dragged: false,
    // When a lens under way will have arrived.
    arrives: 0,
    still: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;
  // Where it is on screen this moment.
  const shown = useRef({ base: selected, lag: 0 }).current;
  useEffect(() => {
    const a = base.addListener((e) => {
      shown.base = e.value;
    });
    const b = lag.addListener((e) => {
      shown.lag = e.value;
    });
    return () => {
      base.removeListener(a);
      lag.removeListener(b);
    };
  }, [base, lag, shown]);

  const glide = (to: number) => {
    if (Math.abs(to - at.pos) > 0.05) at.arrives = Date.now() + CROSS;
    at.pos = to;
    Animated.spring(base, {
      toValue: to,
      stiffness: 520,
      damping: 44,
      useNativeDriver: true,
    }).start();
  };
  const turn = (to: number) =>
    Animated.spring(press, {
      toValue: to,
      stiffness: to ? 1000 : 700,
      damping: to ? 63 : 46,
      useNativeDriver: true,
    });
  /** Rocks a little as it comes to rest. */
  const calm = () =>
    Animated.spring(speed, {
      toValue: 0,
      stiffness: 300,
      damping: 15,
      useNativeDriver: true,
    });
  /** Draws out long as it sets off. */
  const setOff = () =>
    Animated.sequence([
      Animated.timing(speed, {
        toValue: 0.14,
        duration: 80,
        useNativeDriver: true,
      }),
      calm(),
    ]).start();
  /** Turns back into the pill, but not before it has arrived. */
  const land = () =>
    Animated.sequence([
      Animated.delay(Math.max(0, at.arrives - Date.now())),
      turn(0),
    ]).start();
  const go = (to: number) => {
    clearTimeout(at.still);
    const i = Math.max(0, Math.min(live.current.n - 1, to));
    glide(i);
    land();
    if (at.dragged) calm().start();
    at.dragged = false;
    if (i !== live.current.selected) live.current.onChange(i);
  };

  // Follow a choice made from outside.
  useEffect(() => {
    if (Math.round(at.pos) !== selected) {
      turn(1).start();
      setOff();
      glide(selected);
      land();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);
  useEffect(() => () => clearTimeout(at.still), [at]);

  const left = useRef(0);
  const under = (pageX: number) =>
    Math.floor((pageX - left.current - PAD) / Math.max(1, live.current.each));
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.disabled,
      // Once touched it stays with the finger. A finger never moves quite
      // level, and a page behind would take it away to scroll.
      onShouldBlockNativeResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { pageX, locationX } = e.nativeEvent;
        left.current = pageX - locationX;
        clearTimeout(at.still);
        at.dragged = false;
        const i = Math.max(0, Math.min(live.current.n - 1, under(pageX)));
        turn(1).start();
        // It belongs to the finger from now on. What it still has to cover
        // closes by itself, so a drag that starts early does not jump.
        const behind = shown.base + shown.lag - i;
        base.setValue(i);
        lag.setValue(behind);
        shown.base = i;
        shown.lag = behind;
        Animated.spring(lag, {
          toValue: 0,
          stiffness: 520,
          damping: 44,
          useNativeDriver: true,
        }).start();
        if (Math.abs(behind) > 0.3) {
          at.arrives = Date.now() + CROSS;
          setOff();
        }
        at.from = i;
        at.pos = i;
      },
      onPanResponderMove: (_, g) => {
        if (!at.dragged && Math.abs(g.dx) < 4) return;
        at.dragged = true;
        const p = at.from + g.dx / Math.max(1, live.current.each);
        at.pos = Math.max(0, Math.min(live.current.n - 1, p));
        shown.base = at.pos;
        base.setValue(at.pos);
        speed.setValue(Math.max(-0.2, Math.min(0.2, g.vx * 0.3)));
        // Held still, it comes back to its own shape.
        clearTimeout(at.still);
        at.still = setTimeout(() => calm().start(), 50);
      },
      onPanResponderRelease: (_, g) =>
        go(at.dragged ? Math.round(at.pos + g.vx * 0.4) : at.from),
      onPanResponderTerminate: () => go(live.current.selected),
    })
  ).current;

  const x = Animated.multiply(pos, each);
  // Squash along the way with speed, keeping the volume.
  const along = Animated.divide(
    1,
    Animated.subtract(1, Animated.multiply(speed, 0.75))
  );
  const across = Animated.subtract(
    1,
    Animated.multiply(Animated.multiply(speed, speed), 2.5)
  );
  // The lens is laid out lifted and shrunk to the pill at rest, so that
  // lifted it bends the words at their true size.
  const lensW = each + OUT_X * 2;
  const wide = press.interpolate({
    inputRange: [0, 1],
    outputRange: [each / lensW, 1],
  });
  const tall = press.interpolate({
    inputRange: [0, 1],
    outputRange: [PILL_H / LENS_H, 1],
  });
  const move = {
    transform: [
      { translateX: x },
      { scaleX: Animated.multiply(wide, along) },
      { scaleY: Animated.multiply(tall, across) },
    ],
  };
  // The pill has its own layout, at rest, so its ends are round there.
  const pillMove = {
    transform: [
      { translateX: x },
      {
        scaleX: Animated.multiply(
          along,
          press.interpolate({
            inputRange: [0, 1],
            outputRange: [1, lensW / Math.max(1, each)],
          })
        ),
      },
      {
        scaleY: Animated.multiply(
          across,
          press.interpolate({
            inputRange: [0, 1],
            outputRange: [1, LENS_H / PILL_H],
          })
        ),
      },
    ],
  };
  const pill = press.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const clear = press.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 1, 1],
  });
  const bigger = press.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });
  /** A word leaves while the lens is over it, where its copy is bent. */
  const uncovered = (i: number) =>
    Animated.subtract(
      1,
      Animated.multiply(
        clear,
        pos.interpolate({
          inputRange: [i - 0.35, i - 0.15, i + 0.15, i + 0.35],
          outputRange: [0, 1, 1, 0],
          extrapolate: 'clamp',
        })
      )
    );

  const tint = isDark ? 'rgba(72,72,78,0.5)' : 'rgba(246,246,248,0.8)';
  const words = (copy: boolean) =>
    options.map((word, i) => (
      <Animated.View
        key={`${word}-${i}`}
        style={[
          s.option,
          copy ? { transform: [{ scale: bigger }] } : { opacity: uncovered(i) },
        ]}
        accessible={!copy}
        accessibilityRole="radio"
        accessibilityLabel={word}
        accessibilityState={{ checked: i === selected, disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => !disabled && go(i)}
      >
        <Text style={[s.word, { color: ink }]} numberOfLines={1}>
          {word}
        </Text>
      </Animated.View>
    ));

  return (
    <View
      style={[s.box, disabled && s.disabled, style]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
      {...pan.panHandlers}
    >
      <View style={s.track} pointerEvents="none">
        <NativeGlassView
          style={StyleSheet.absoluteFill}
          source={source}
          glassTint={tint}
          refraction={1.2}
          frost={6}
          dispersion={0.5}
          shine={isDark ? 0.55 : 0.4}
          shadow={isDark ? 0.16 : 0.1}
          interactive={false}
          elasticity={0}
        />
      </View>
      {each > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            s.pill,
            { width: each, opacity: pill },
            isDark ? s.pillDark : s.pillLight,
            pillMove,
          ]}
        />
      )}
      <View style={s.row} pointerEvents="none">
        {words(false)}
      </View>
      {/* What the lens sees over the page: the bar and its words again, never drawn on screen. The view
          round them keeps touches off, which a source does not do itself. */}
      <View
        style={s.seen}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
      >
        <NativeGlassSource name={name} hidden style={StyleSheet.absoluteFill}>
          <View
            style={[s.track, s.seenTrack, s.rim, { backgroundColor: tint }]}
          />
          <View style={[s.row, s.seenTrack]}>{words(true)}</View>
        </NativeGlassSource>
      </View>
      {each > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[s.lens, { width: lensW, opacity: clear }, move]}
        >
          <NativeGlassView
            style={StyleSheet.absoluteFill}
            source={source}
            overlay={name}
            glassTint="rgba(255,255,255,0.03)"
            refraction={0.9}
            edge={9}
            dispersion={0.4}
            shine={1}
            frost={0}
            depth={isDark ? 0.8 : 0.3}
            shadow={0.12}
            interactive={false}
            elasticity={0}
          />
        </Animated.View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { height: H, direction: 'ltr' },
  disabled: { opacity: 0.45 },
  track: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: H,
    borderRadius: H / 2,
  },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: H,
    paddingHorizontal: PAD,
    flexDirection: 'row',
  },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  word: { fontSize: 15, fontWeight: '500' },
  // Room round the track for the lens where it stands out past it.
  seen: { position: 'absolute', left: -12, right: -12, top: -12, bottom: -12 },
  seenTrack: { left: 12, right: 12, top: 12 },
  // Laid out lifted, centred on the resting pill.
  lens: {
    position: 'absolute',
    left: PAD - OUT_X,
    top: PAD - OUT_Y,
    height: LENS_H,
    borderRadius: LENS_H / 2,
  },
  pill: {
    position: 'absolute',
    left: PAD,
    top: PAD,
    height: PILL_H,
    borderRadius: PILL_H / 2,
  },
  pillDark: { backgroundColor: 'rgba(255,255,255,0.16)' },
  pillLight: { backgroundColor: 'rgba(0,0,0,0.08)' },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
});
