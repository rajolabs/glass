/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  I18nManager,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';
import NativeGlassSource from './specs/RajoGlassSourceNativeComponent';

export type GlassTab = {
  label: string;
  /** Draws the tab's icon in the colour given. `selected` is true where the
   * icon stands for the chosen tab, for a filled or bolder version. */
  icon: (color: string, selected: boolean) => ReactNode;
};

export type GlassTabBarProps = {
  tabs: GlassTab[];
  /** Index of the selected tab. */
  selected: number;
  onChange: (index: number) => void;
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /** Colour of the selected tab. Defaults to orange, or without a pill to
   * the colour of the other tabs, at full strength. */
  accent?: string;
  /** The pill under the selected tab, which lifts into a lens when touched.
   * `false` leaves a plain glass bar, lighter to draw. Defaults to true. */
  pill?: boolean;
  /** Names under the icons. Hidden, screen readers still get them.
   * Defaults to true. */
  labels?: boolean;
  /** Dark glass with light content. Left out, the bar watches what is
   * behind it and turns light over bright content and dark over dark
   * content (Android 10 and up), starting from the phone's own mode. */
  dark?: boolean;
  /** Width of one tab in dp. The lens is one tab wide. Defaults to an even
   * share of the screen, less 36 dp each side,
   * which is the room the lens needs to lift at the ends of the bar. */
  tabWidth?: number;
  /** Where the bar sits. By default it floats 30 dp above the bottom. */
  style?: StyleProp<ViewStyle>;
};

const H = 64;
const PAD = 4;
/** Space beside the bar, so the lifted lens stays on the screen. */
const SIDE = 36;
const PILL = H - PAD * 2;
/** The pill is one tab wide, but no narrower than this: any less and it is
 * a ball, with nothing to stretch. It then reaches a little past its tab. */
const WIDE = 70;
const REACH = 1.2;
/** How much bigger the lens is when it lifts out of the bar. */
const LIFT = 78 / 56;
/** Only Android draws the accent copy; elsewhere the tab itself is tinted. */
const HAS_OVERLAY = Platform.OS === 'android';
/** How long the lens takes to all but reach a tab, in ms. */
const ARRIVE = 140;
/** How much the lens stretches for each dp a second it moves. */
const GIVE = 0.00036;
let nextBar = 0;

/**
 * A floating tab bar whose selection is a lens of glass. At rest it is a
 * quiet pill under the selected tab; touched, it lifts into a clear lens
 * that follows the finger, bends the tabs it passes and tints them in the
 * accent colour, then sinks into place under the chosen tab.
 *
 * It looks through a GlassSource, so put your screen's content in one.
 */
export function GlassTabBar(props: GlassTabBarProps) {
  const Kind = props.pill === false ? PlainBar : Bar;
  if (!I18nManager.isRTL) return <Kind {...props} />;
  // Reading right to left, the first tab sits on the right. The bar itself
  // always works left to right, so it gets the tabs in reverse.
  const last = props.tabs.length - 1;
  return (
    <Kind
      {...props}
      tabs={[...props.tabs].reverse()}
      selected={last - props.selected}
      onChange={(i) => props.onChange(last - i)}
    />
  );
}

/** Dark or light, by the caller's choice or by what lies behind the bar. */
function useBarTone(dark?: boolean) {
  const scheme = useColorScheme();
  // What the bar has measured behind itself, once it has.
  const [behindLight, setBehindLight] = useState<boolean | null>(null);
  const isDark =
    dark ?? (behindLight == null ? scheme === 'dark' : !behindLight);
  return {
    isDark,
    ink: isDark ? '#FFFFFF' : '#000000',
    barTint: isDark ? 'rgba(18,18,18,0.52)' : 'rgba(255,255,255,0.7)',
    watch: {
      adaptive: dark == null,
      onBrightness:
        dark == null
          ? (e: { nativeEvent: { light: boolean } }) =>
              setBehindLight(e.nativeEvent.light)
          : undefined,
    },
  };
}

/** The bar without a pill: the selected tab stands out by itself. */
function PlainBar({
  tabs,
  selected,
  onChange,
  accent,
  dark,
  labels = true,
  source,
  tabWidth,
  style,
}: GlassTabBarProps) {
  const { width: screen } = useWindowDimensions();
  const { ink, barTint, watch } = useBarTone(dark);
  const W = tabWidth ?? (screen - SIDE * 2 - PAD * 2) / tabs.length;
  return (
    <View style={[s.dock, style]} pointerEvents="box-none">
      <NativeGlassView
        source={source}
        style={[s.bar, { width: W * tabs.length + PAD * 2 }]}
        glassTint={barTint}
        refraction={1.5}
        frost={6}
        dispersion={0.5}
        interactive={false}
        {...watch}
      >
        <View style={[s.touch, s.plain]} accessibilityRole="tablist">
          {tabs.map((tab, i) => (
            <PlainTab
              key={`${tab.label}-${i}`}
              tab={tab}
              width={W}
              color={i === selected ? (accent ?? ink) : ink}
              selected={i === selected}
              label={labels}
              onPress={() => {
                if (i !== selected) onChange(i);
              }}
            />
          ))}
        </View>
      </NativeGlassView>
    </View>
  );
}

function PlainTab({
  tab,
  width,
  color,
  selected,
  label,
  onPress,
}: {
  tab: GlassTab;
  width: number;
  color: string;
  selected: boolean;
  label: boolean;
  onPress: () => void;
}) {
  const size = useRef(new Animated.Value(1)).current;
  const to = (value: number) =>
    Animated.spring(size, {
      toValue: value,
      stiffness: 420,
      damping: 18,
      useNativeDriver: true,
    }).start();
  return (
    <Pressable
      style={[s.plainTab, { width }]}
      onPressIn={() => to(0.86)}
      onPressOut={() => to(1)}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected }}
    >
      <Animated.View
        style={[s.item, { transform: [{ scale: size }] }, !selected && s.quiet]}
      >
        {tab.icon(color, selected)}
        {label && (
          <Text style={[s.label, { color }]} numberOfLines={1}>
            {tab.label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

function Bar({
  tabs,
  selected,
  onChange,
  accent = '#FF9A3C',
  dark,
  labels = true,
  source,
  tabWidth,
  style,
}: GlassTabBarProps) {
  const { width: screen } = useWindowDimensions();
  const { isDark, ink, barTint, watch } = useBarTone(dark);
  const n = tabs.length;
  const span = screen - SIDE * 2 - PAD * 2;
  // Narrow tabs give up a little, as room for the pill at the bar's ends.
  const W =
    tabWidth ??
    Math.max(
      span / (n - 1 + REACH),
      Math.min(span / n, (span - WIDE) / Math.max(1, n - 1))
    );
  const P = Math.max(W, Math.min(WIDE, W * REACH));
  // From the end of the bar to its first tab.
  const END = PAD + (P - W) / 2;

  // Dark: the selected pill sits deeper than the bar, a dip, not a bump.
  const pillTint = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.72)';
  const lensTint = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.08)';

  // Each bar keeps a hidden accent copy of its tabs for the lens to see.
  const accentName = useRef(`rajo-tabbar-${nextBar++}`).current;

  const x = useRef(new Animated.Value(selected * W)).current;
  const lag = useRef(new Animated.Value(0)).current;
  const lagNow = useRef(0);
  useEffect(() => {
    const id = lag.addListener((e) => {
      lagNow.current = e.value;
    });
    return () => lag.removeListener(id);
  }, [lag]);
  const place = useRef(Animated.add(x, lag)).current;
  // press: 0 resting pill .. 1 clear lens, with no bounce.
  // lift: the lens's swell, on a softer spring, so it wobbles a little as
  // it grows and shrinks while its position never does.
  const press = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const liftTall = useRef(new Animated.Value(0)).current;
  const wide = useRef(new Animated.Value(1)).current;
  const tall = useRef(new Animated.Value(1)).current;
  const shift = useRef(new Animated.Value(0)).current;
  const at = useRef(selected);
  // When a lens under way will have covered most of the distance.
  const arrives = useRef(0);

  // The lens is a drop of water. It trails the finger a little instead of
  // being nailed to it, and the faster it runs the more it gives: to the
  // right it goes long and low, to the left it bunches up short and tall,
  // so shaking it sloshes it to and fro. That spring is loose, and it rocks
  // on for a moment after the finger stops. Both are stepped here, not by
  // Animated, because a new push has to keep the speed the drop already has.
  const jelly = useRef({
    at: 0,
    speed: 0,
    held: false,
    place: 0,
    pace: 0,
    frame: 0,
  }).current;
  const calm = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      calm.current = on;
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (on) => {
        calm.current = on;
      }
    );
    return () => sub.remove();
  }, []);
  const wobble = () => {
    if (jelly.frame) return;
    let last = 0;
    const step = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.032) : 1 / 60;
      last = now;
      const { W: w, n: count } = live.current;
      const end = (count - 1) * w;
      for (let k = 0; k < 4; k++) {
        const h = dt / 4;
        if (jelly.held) {
          jelly.pace +=
            (1000 * (drag.current.target - jelly.place) - 63 * jelly.pace) * h;
          jelly.place += jelly.pace * h;
        }
        const want = jelly.held ? jelly.pace * GIVE : 0;
        jelly.speed += (300 * (want - jelly.at) - 17 * jelly.speed) * h;
        jelly.at += jelly.speed * h;
      }
      if (jelly.held) x.setValue(jelly.place);
      if (calm.current) jelly.at = jelly.speed = 0;
      const still =
        Math.abs(jelly.at) < 0.001 &&
        Math.abs(jelly.speed) < 0.01 &&
        (!jelly.held ||
          (Math.abs(jelly.pace) < 1 &&
            Math.abs(drag.current.target - jelly.place) < 0.1));
      if (still) jelly.at = jelly.speed = 0;
      // Growing both ways from its middle would push it off the screen at
      // the ends of the bar, so there it holds back.
      const room = Math.min(jelly.place, end - jelly.place);
      const most = 0.2 * Math.max(0.3, Math.min(1, room / (w / 4)));
      wide.setValue(1 / (1 - Math.max(-0.2, Math.min(most, jelly.at))));
      tall.setValue(1 - Math.max(-0.07, Math.min(0.07, jelly.at / 3)));
      jelly.frame = still ? 0 : requestAnimationFrame(step);
    };
    jelly.frame = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(jelly.frame), [jelly]);

  // The touch handler is made once; it reads everything that can change
  // through this ref.
  const live = useRef({ W, n, selected, onChange });
  live.current = { W, n, selected, onChange };

  // Position is critically damped, so it never swings past a tab and back.
  const glide = (to: number, velocity = 0) =>
    Animated.spring(x, {
      toValue: to,
      stiffness: 1000,
      damping: 63,
      velocity,
      useNativeDriver: true,
    }).start();
  // Its width bounces a little more than its height, so it pops out of the
  // bar as something soft would, not as a picture being enlarged.
  const swellTo = (to: number, delay: number) => {
    for (const [value, damping] of [
      [lift, 19],
      [liftTall, 22],
    ] as const) {
      Animated.spring(value, {
        toValue: to,
        stiffness: 250,
        damping,
        delay,
        useNativeDriver: true,
      }).start();
    }
  };
  const up = () => {
    Animated.spring(press, {
      toValue: 1,
      stiffness: 1000,
      damping: 63,
      useNativeDriver: true,
    }).start();
    swellTo(1, 0);
  };
  // Sinks once the lens has (nearly) arrived, not before.
  const down = (after: number) => {
    Animated.spring(press, {
      toValue: 0,
      stiffness: 1000,
      damping: 63,
      delay: after,
      useNativeDriver: true,
    }).start();
    swellTo(0, after);
  };
  const settle = () => {
    Animated.spring(shift, {
      toValue: 0,
      stiffness: 300,
      damping: 35,
      useNativeDriver: true,
    }).start();
  };

  // A selection or size changed from outside, not by a touch: glide there.
  useEffect(() => {
    if (at.current !== selected) at.current = selected;
    glide(selected * W);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, W]);
  useEffect(
    () => () => {
      x.stopAnimation();
      press.stopAnimation();
      lift.stopAnimation();
      liftTall.stopAnimation();
    },
    [x, press, lift, liftTall]
  );

  const go = (i: number, velocity = 0) => {
    jelly.held = false;
    jelly.place = i * live.current.W;
    const { W: w, selected: sel, onChange: change } = live.current;
    at.current = i;
    // It sinks as it arrives: at once if it is there already, or else when
    // what is left of the way has been covered.
    const now = Date.now();
    if (Math.abs(i * w - drag.current.target) > 1)
      arrives.current = now + ARRIVE;
    glide(i * w, velocity);
    down(Math.max(0, arrives.current - now));
    settle();
    if (i !== sel) change(i);
  };

  // One touch surface for the whole row. The lens goes to the tab under
  // the finger at once; a drag carries it from there, and on release it
  // glides to the nearest tab.
  const drag = useRef({
    from: 0,
    target: 0,
    moved: false,
    left: 0,
  });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { W: w, n: count } = live.current;
        const d = drag.current;
        d.left = e.nativeEvent.pageX - e.nativeEvent.locationX;
        const i = Math.max(
          0,
          Math.min(count - 1, Math.floor((e.nativeEvent.pageX - d.left) / w))
        );
        d.from = i * w;
        d.target = d.from;
        d.moved = false;
        jelly.held = false;
        jelly.place = d.from;
        jelly.pace = 0;
        up();
        if (i !== at.current) {
          jelly.speed += i > at.current ? 1.4 : -1.4;
          // The lens belongs to the finger from now on, and the distance it
          // still has to cover closes on its own, so a drag that starts
          // before it arrives does not make it jump.
          const behind = at.current * w + lagNow.current - d.from;
          x.setValue(d.from);
          lag.setValue(behind);
          lagNow.current = behind;
          Animated.spring(lag, {
            toValue: 0,
            stiffness: 1000,
            damping: 63,
            useNativeDriver: true,
          }).start();
          at.current = i;
          arrives.current = Date.now() + ARRIVE;
        }
        wobble();
      },
      onPanResponderMove: (_, g) => {
        const { W: w, n: count } = live.current;
        const d = drag.current;
        if (!d.moved && Math.abs(g.dx) < 6) return;
        d.moved = true;
        d.target = Math.max(0, Math.min((count - 1) * w, d.from + g.dx));
        jelly.held = true;
        wobble();
        // The bar leans a few points with the drag.
        const f = Math.max(-1, Math.min(1, g.dx / (w * count)));
        shift.setValue(
          4 * Math.sign(f) * (1 - (1 - Math.abs(f)) * (1 - Math.abs(f)))
        );
      },
      onPanResponderRelease: (e, g) => {
        const { W: w, n: count } = live.current;
        const d = drag.current;
        // A flick carries on toward the next tab.
        const ahead = d.moved ? d.target + g.vx * 120 : 0;
        const i = d.moved
          ? Math.round(ahead / w)
          : Math.floor((e.nativeEvent.pageX - d.left) / w);
        go(Math.max(0, Math.min(count - 1, i)), d.moved ? jelly.pace : 0);
      },
      onPanResponderTerminate: () => go(at.current),
    })
  ).current;

  // It is laid out at its lifted size and shrunk at rest,
  // so lifted it bends the tabs at true scale.
  const swell = lift.interpolate({
    inputRange: [0, 1],
    outputRange: [1 / LIFT, 1],
  });
  const swellTall = liftTall.interpolate({
    inputRange: [0, 1],
    outputRange: [1 / LIFT, 1],
  });
  // Tabs grow a little under the lens, so it has more to bend.
  const grow = press.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.18],
  });
  // The whole bar swells by 16 dp along its length while it is held.
  const swollen = press.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1 + 16 / (W * n + END * 2)],
  });
  // The lens has its own size and must not grow a second time with the bar.
  const own = Animated.divide(1, swollen);
  const glassy = press.interpolate({
    inputRange: [0, 0.6],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  // The pill goes only once the lens over it is solid. Fading the two past
  // each other would let the label dim halfway.
  const flat = press.interpolate({
    inputRange: [0.6, 0.8],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  // A plain tab hides while the pill or the lens is over it, where its
  // accent copy shows instead, and returns as they leave. It goes by where
  // they are, not by which tab is selected, so the two never show at once
  // in different sizes and no tab is ever left without its label.
  const uncovered = (i: number) =>
    place.interpolate({
      inputRange: [-0.45, -0.15, 0.15, 0.45].map((d) => (i + d) * W),
      outputRange: [1, 0, 0, 1],
      extrapolate: 'clamp',
    });

  const tone = (color: string, i: number) =>
    !HAS_OVERLAY && i === selected ? accent : color;
  const row = (color: string, scaled: boolean, plain: boolean) =>
    tabs.map((tab, i) => (
      <Animated.View
        key={`${tab.label}-${i}`}
        style={[
          s.item,
          { width: W },
          scaled && { transform: [{ scale: grow }] },
          plain && HAS_OVERLAY && { opacity: uncovered(i) },
        ]}
      >
        {/* The accent copy always shows tabs as if chosen. */}
        {tab.icon(tone(color, i), HAS_OVERLAY ? !plain : i === selected)}
        {labels && (
          <Text style={[s.label, { color: tone(color, i) }]} numberOfLines={1}>
            {tab.label}
          </Text>
        )}
      </Animated.View>
    ));

  return (
    <View style={[s.dock, style]} pointerEvents="box-none">
      <Animated.View
        style={{ transform: [{ translateX: shift }, { scale: swollen }] }}
      >
        <NativeGlassView
          source={source}
          style={[s.bar, { width: W * n + END * 2 }]}
          glassTint={barTint}
          refraction={1.5}
          frost={6}
          dispersion={0.5}
          interactive={false}
          {...watch}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              s.pill,
              { width: P },
              {
                opacity: flat,
                transform: [{ translateX: place }],
              },
            ]}
          >
            <NativeGlassView
              source={source}
              style={StyleSheet.absoluteFill}
              overlay={accentName}
              glassTint={pillTint}
              refraction={0.3}
              edge={10}
              dispersion={0.3}
              shine={0.35}
              frost={10}
              interactive={false}
              elasticity={0}
            />
          </Animated.View>
          <View
            style={[s.row, { left: END, top: PAD }]}
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {row(ink, false, true)}
          </View>
          {/* Never drawn on screen: the bar's edge and an accent copy of
              the tabs, which the pill and the lens look through. */}
          <NativeGlassSource
            name={accentName}
            hidden
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
          >
            {/* The bar as the lens sees it, a pill's height tall rather than
                the bar's. The lens bends light in from well inside its rim,
                so an edge out where the bar really ends would never be
                seen. In here it shows along the lens's top and bottom: a
                bright line, and past it a sliver of the page outside. */}
            <Animated.View style={[s.copy, { opacity: glassy }]}>
              <NativeGlassView
                source={source}
                style={StyleSheet.absoluteFill}
                glassTint={barTint}
                refraction={1.5}
                frost={8}
                dispersion={0.3}
                shine={0}
                shadow={0}
                interactive={false}
                elasticity={0}
              />
              <View style={s.rim} />
            </Animated.View>
            <View style={[s.row, { left: END, top: PAD }]}>
              {row(accent, true, false)}
            </View>
          </NativeGlassSource>
          <Animated.View
            pointerEvents="none"
            style={[
              s.lens,
              { left: PAD - (P * (LIFT - 1)) / 2, width: P * LIFT },
              {
                opacity: glassy,
                transform: [
                  { translateX: place },
                  { scale: own },
                  { scaleX: Animated.multiply(wide, swell) },
                  { scaleY: Animated.multiply(tall, swellTall) },
                ],
              },
            ]}
          >
            <NativeGlassView
              source={source}
              style={StyleSheet.absoluteFill}
              overlay={accentName}
              glassTint={lensTint}
              // Light bends in by up to 19.5 dp over a 14 dp rounded edge.
              refraction={19.5 / 16}
              edge={14}
              // A white bar shows a shadow as grey smudge, so lighter there.
              depth={isDark ? 0.6 : 0.2}
              shadow={isDark ? 0.6 : 0.16}
              dispersion={0.08}
              shine={1}
              frost={0}
              interactive={false}
              elasticity={0}
            />
          </Animated.View>
          <View
            style={[s.touch, { left: END, right: END }]}
            // The row takes every touch itself, so positions are its own.
            pointerEvents="box-only"
            accessibilityRole="tablist"
            {...pan.panHandlers}
          >
            {/* Nothing to see: one target per tab for screen readers. The
                touches themselves all belong to the row. */}
            {tabs.map((tab, i) => (
              <View
                key={`${tab.label}-${i}`}
                style={{ width: W }}
                accessible
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: i === selected }}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={() => go(i)}
              />
            ))}
          </View>
        </NativeGlassView>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  dock: {
    direction: 'ltr',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 30,
    alignItems: 'center',
  },
  bar: { height: H, flexDirection: 'row', alignItems: 'center' },
  row: { position: 'absolute', flexDirection: 'row' },
  touch: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row' },
  copy: { position: 'absolute', left: 0, right: 0, top: PAD, bottom: PAD },
  rim: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    borderRadius: PILL / 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.7)',
  },
  pill: {
    position: 'absolute',
    left: PAD,
    top: PAD,
    height: PILL,
    borderRadius: PILL / 2,
  },
  lens: {
    position: 'absolute',
    top: PAD - (PILL * (LIFT - 1)) / 2,
    height: PILL * LIFT,
  },
  plain: { left: PAD, right: PAD },
  plainTab: { justifyContent: 'center' },
  quiet: { opacity: 0.62 },
  item: { height: PILL, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '600', marginTop: 2 },
});
