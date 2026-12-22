/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  NativeModules,
  PanResponder,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import {
  GlassButton,
  GlassContainer,
  GlassFade,
  GlassSource,
  GlassView,
} from '@rajolabs/glass';
import { Back } from '../icons';
import { TOP, useTheme } from '../ui';
import { ACCOUNTS, money, type Payment } from './data';

const Glass = Animated.createAnimatedComponent(GlassView);

type Hole = { x: number; y: number };
const hole = NativeModules.CameraHole as
  { find(): Promise<Hole | null> } | undefined;

const SIDE = 20;
const CARD_TOP = TOP + 130;
/** Where the payments stop when they are scrolled up. */
const DOCKED = TOP + 68;
/** The drop around the camera, and the pill it opens into. */
const DROP = 38;
const PILL = 158;
/** With the camera in the middle there is text on both sides of it. */
const WIDE = 252;
/** How near two pieces of glass run together. */
const REACH = 26;

/**
 * Accounts as glass cards. Swiped sideways they run into each other and tear
 * apart again; scrolled up, the open one shrinks to a drop, goes into the
 * front camera and comes out as a pill with the balance on it.
 */
export function BankApp({ leave }: { leave: () => void }) {
  const { t } = useTheme();
  const { width, height } = useWindowDimensions();
  const [camera, setCamera] = useState<Hole>({ x: width / 2, y: 28 });
  useEffect(() => {
    hole?.find().then((h) => h && setCamera(h));
  }, []);

  const W = width - SIDE * 2;
  const H = Math.round(W * 0.6);
  const listTop = CARD_TOP + H + 24;
  const way = listTop - DOCKED;

  const [open, setOpen] = useState(0);
  const account = ACCOUNTS[open]!;

  // Sideways: which card is in the middle, in fractions while it moves.
  const pos = useRef(new Animated.Value(0)).current;
  const at = useRef({ index: 0, y: 0 }).current;
  const swipe = useMemo(() => {
    const settle = (to: number) => {
      const index = Math.max(0, Math.min(ACCOUNTS.length - 1, to));
      at.index = index;
      setOpen(index);
      Animated.spring(pos, {
        toValue: index,
        stiffness: 190,
        damping: 22,
        useNativeDriver: true,
      }).start();
    };
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        at.y < 8 && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const p = at.index - g.dx / W;
        const last = ACCOUNTS.length - 1;
        // Past the ends it gives, but only a little.
        pos.setValue(
          p < 0 ? p * 0.25 : p > last ? last + (p - last) * 0.25 : p
        );
      },
      onPanResponderRelease: (_, g) => {
        const far = Math.abs(g.dx) > W * 0.35 || Math.abs(g.vx) > 0.35;
        settle(at.index + (far ? (g.dx < 0 ? 1 : -1) : 0));
      },
      onPanResponderTerminate: () => settle(at.index),
    });
  }, [W, at, pos]);

  // Up: everything about the open card follows the scroll itself.
  const scroll = useRef(new Animated.Value(0)).current;
  const page = useRef<ScrollViewInstance>(null);
  const [docked, setDocked] = useState(false);
  /** The card has reached the clock, which makes room for it. */
  const [high, setHigh] = useState(false);
  const out = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(out, {
      toValue: docked ? 1 : 0,
      stiffness: docked ? 260 : 420,
      damping: docked ? 22 : 34,
      useNativeDriver: true,
    }).start();
  }, [docked, out]);
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], {
        useNativeDriver: true,
        listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
          at.y = e.nativeEvent.contentOffset.y;
          setHigh(at.y > way * 0.5);
          setDocked((was) => at.y > way * (was ? 0.9 : 0.975));
        },
      }),
    [at, scroll, way]
  );

  const steps = [0, 0.35, 0.72, 1].map((s) => s * way);
  const follow = (values: number[]) =>
    scroll.interpolate({
      inputRange: steps,
      outputRange: values,
      extrapolate: 'clamp',
    });
  const middle = CARD_TOP + H / 2;
  // Its lower edge keeps just clear of the payments coming up under it.
  const above = (step: number, scale: number) =>
    listTop - steps[step]! - 14 - (scale * H) / 2 - middle;
  const dock = {
    // Up first and then across, over the back button and not behind it.
    x: follow([0, 0, 0, camera.x - width / 2]),
    y: follow([0, above(1, 0.84), 64 - middle, camera.y - middle]),
    scaleX: follow([1, 0.84, 0.3, DROP / W]),
    scaleY: follow([1, 0.84, 0.3, DROP / H]),
    // Before the scale, which it is multiplied by.
    radius: follow([28, 30, 90, W / 2]),
  };
  // The pill springs open by itself, but closes under the finger: however
  // fast the page is pulled back, the card comes out of the camera.
  const pill = Animated.multiply(
    out,
    scroll.interpolate({
      inputRange: [way * 0.86, way * 0.98],
      outputRange: [0, 1],
      extrapolate: 'clamp',
    })
  );
  // Once it is open the card is all in it, and leaves no lump there.
  const gone = pill.interpolate({
    inputRange: [0, 1],
    // Small enough to hide behind the camera. Much smaller, and React Native
    // takes it for nothing and forgets where it was put.
    outputRange: [1, 0.035],
    extrapolate: 'clamp',
  });
  const face = follow([1, 0.45, 0, 0]);

  // The drop that waits in the camera, and the pill it opens into. It opens
  // away from the nearer edge, or both ways from a camera in the middle.
  const lean = camera.x < width * 0.34 ? 1 : camera.x > width * 0.66 ? -1 : 0;
  const long = lean ? PILL : WIDE;
  const pillLeft = camera.x - long / 2 + (lean * (long - DROP)) / 2;
  const stretch = pill.interpolate({
    inputRange: [0, 1],
    outputRange: [DROP / long, 1],
  });
  const swell = scroll.interpolate({
    inputRange: [way * 0.5, way * 0.92],
    outputRange: [0.02, 1],
    extrapolate: 'clamp',
  });
  const opened = [0, 0.1, 0.25, 0.5, 1];

  return (
    <View style={[st.root, { backgroundColor: t.bg }]}>
      <StatusBar hidden={high} animated barStyle="light-content" />
      <GlassSource style={StyleSheet.absoluteFill}>
        {ACCOUNTS.map((a, i) => (
          <Animated.Image
            key={a.name}
            source={a.picture}
            resizeMode="cover"
            style={[
              st.picture,
              { width, height },
              {
                // Fades in over the one before, which is dropped as soon as
                // it is covered.
                opacity: pos.interpolate({
                  inputRange: [i - 1, i, i + 1, i + 1.01],
                  outputRange: [i ? 0 : 1, 1, 1, 0],
                  extrapolate: 'clamp',
                }),
              },
            ]}
          />
        ))}
        <View style={[StyleSheet.absoluteFill, st.shade]} />
        <Animated.ScrollView
          ref={page}
          onScroll={onScroll}
          scrollEventThrottle={16}
          // Never left half way between card and pill.
          snapToOffsets={[0, way]}
          snapToEnd={false}
          showsVerticalScrollIndicator={false}
        >
          <View style={{ height: listTop }} {...swipe.panHandlers} />
          <View
            style={[
              st.sheet,
              { backgroundColor: t.card, minHeight: height - DOCKED },
            ]}
          >
            <Text style={[st.section, { color: t.text }]}>Payments</Text>
            {account.payments.map((p, i) => (
              <Line key={`${account.name}-${i}`} payment={p} />
            ))}
          </View>
        </Animated.ScrollView>
      </GlassSource>

      {/* Only once there are payments to pass under it. */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { opacity: follow([0, 0, 0, 1]) }]}
      >
        <GlassFade
          style={[st.fade, { height: DOCKED }]}
          blur={18}
          color="rgba(0,0,0,0.18)"
        />
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[st.heading, { opacity: follow([1, 0, 0, 0]) }]}
      >
        <Text style={st.hello}>Good evening</Text>
        <Text style={st.name}>Accounts</Text>
      </Animated.View>

      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <GlassContainer spacing={REACH} style={StyleSheet.absoluteFill}>
          {ACCOUNTS.map((a, i) => {
            const mine = i === open;
            return (
              <Animated.View
                key={a.name}
                style={[
                  st.card,
                  { width: W, height: H },
                  {
                    transform: [
                      {
                        translateX: Animated.add(
                          beside(pos, i, W),
                          mine ? dock.x : 0
                        ),
                      },
                      { translateY: mine ? dock.y : 0 },
                      {
                        scaleX: mine ? Animated.multiply(dock.scaleX, gone) : 1,
                      },
                      {
                        scaleY: mine ? Animated.multiply(dock.scaleY, gone) : 1,
                      },
                    ],
                  },
                ]}
              >
                <Glass
                  style={StyleSheet.absoluteFill}
                  cornerRadius={mine ? dock.radius : 28}
                  tint="rgba(20,22,28,0.28)"
                  refraction={1.5}
                  dispersion={0.4}
                  interactive={false}
                >
                  <Animated.View style={[st.face, mine && { opacity: face }]}>
                    <View style={st.row}>
                      <Text style={st.account}>{a.name}</Text>
                      <Text style={st.digits}>•• {a.digits}</Text>
                    </View>
                    <View>
                      <Text style={st.label}>Balance</Text>
                      <Text style={st.balance}>{money(a.balance)}</Text>
                    </View>
                  </Animated.View>
                </Glass>
              </Animated.View>
            );
          })}
          <Animated.View
            style={[
              st.pill,
              { width: long, left: pillLeft, top: camera.y - DROP / 2 },
              {
                transform: [
                  {
                    translateX: pill.interpolate({
                      inputRange: [0, 1],
                      outputRange: [(-lean * (long - DROP)) / 2, 0],
                    }),
                  },
                  { scaleX: Animated.multiply(swell, stretch) },
                  { scaleY: swell },
                ],
              },
            ]}
          >
            <Glass
              style={StyleSheet.absoluteFill}
              interactive={false}
              // Exactly as wide as its dark filling, spring and all.
              elasticity={0}
              // Round at every width: again, before the scale.
              cornerRadius={pill.interpolate({
                inputRange: opened,
                outputRange: opened.map(
                  (o) => DROP / 2 / (DROP / long + o * (1 - DROP / long))
                ),
                extrapolate: 'clamp',
              })}
            />
            <Animated.View
              style={[
                st.filling,
                {
                  opacity: pill.interpolate({
                    inputRange: [0.72, 0.92],
                    outputRange: [0, 1],
                    extrapolate: 'clamp',
                  }),
                },
              ]}
            />
          </Animated.View>
        </GlassContainer>
      </View>

      <Animated.View
        pointerEvents={docked ? 'auto' : 'none'}
        style={[
          st.pill,
          { width: long, left: pillLeft, top: camera.y - DROP / 2 },
          {
            opacity: pill.interpolate({
              inputRange: [0.82, 0.96],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
          },
        ]}
      >
        <Pressable
          style={[
            st.pillText,
            lean > 0 && { paddingLeft: DROP + 6 },
            lean < 0 && { paddingRight: DROP + 6 },
            lean === 0 && st.sides,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${account.name}, ${money(account.balance)}. Show the card`}
          onPress={() => page.current?.scrollTo({ y: 0, animated: true })}
        >
          {lean === 0 ? <Text style={st.small}>{account.name}</Text> : null}
          <Text style={st.small} numberOfLines={1}>
            {money(account.balance)}
          </Text>
        </Pressable>
      </Animated.View>

      <GlassButton
        size={44}
        dark
        icon={(c) => <Back color={c} size={22} />}
        accessibilityLabel="Leave the bank app"
        hitSlop={6}
        onPress={leave}
        style={st.back}
      />
    </View>
  );
}

/**
 * Where card `i` is. Still, the cards are far enough apart to be separate;
 * half way between two they nearly touch, and the glass runs together.
 */
function beside(pos: Animated.Value, i: number, W: number) {
  const stops = Array.from(
    { length: ACCOUNTS.length * 2 - 1 },
    (_, k) => k / 2
  );
  return pos.interpolate({
    inputRange: stops,
    outputRange: stops.map((p) => (i - p) * (p % 1 ? W + 6 : W + SIDE * 2 + 8)),
  });
}

function Line({ payment: p }: { payment: Payment }) {
  const { t } = useTheme();
  return (
    <View style={[st.line, { borderColor: t.line }]}>
      <View style={st.flex}>
        <Text style={[st.who, { color: t.text }]}>{p.name}</Text>
        <Text style={[st.about, { color: t.dim }]}>
          {p.about}, {p.date}
        </Text>
      </View>
      <Text style={[st.amount, { color: p.amount > 0 ? '#34C759' : t.text }]}>
        {p.amount > 0 ? '+' : '-'}
        {money(p.amount)}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  picture: { position: 'absolute', left: 0, top: 0 },
  shade: { backgroundColor: 'rgba(0,0,0,0.3)' },
  fade: { position: 'absolute', left: 0, right: 0, top: 0 },
  back: { position: 'absolute', left: 16, top: TOP + 8 },
  heading: { position: 'absolute', left: SIDE, top: TOP + 58 },
  hello: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  name: { color: '#FFFFFF', fontSize: 32, fontWeight: '800' },
  card: { position: 'absolute', left: SIDE, top: CARD_TOP },
  face: { flex: 1, padding: 22, justifyContent: 'space-between' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  account: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  digits: { color: 'rgba(255,255,255,0.8)', fontSize: 15, fontWeight: '600' },
  label: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  balance: { color: '#FFFFFF', fontSize: 34, fontWeight: '700' },
  pill: { position: 'absolute', height: DROP },
  sides: { justifyContent: 'space-between', paddingHorizontal: 18 },
  pillText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // So the balance reads over white payments too.
  filling: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: DROP / 2,
    backgroundColor: 'rgba(12,14,18,0.5)',
  },
  small: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 48,
  },
  section: { fontSize: 21, fontWeight: '700', margin: 20, marginBottom: 8 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 20,
    paddingVertical: 14,
    paddingRight: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  who: { fontSize: 16, fontWeight: '600' },
  about: { fontSize: 14, marginTop: 2 },
  amount: { fontSize: 16, fontWeight: '600' },
});
