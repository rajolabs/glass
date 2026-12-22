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
  Easing,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from 'react-native';
import {
  GlassContainer,
  GlassFade,
  GlassSource,
  GlassView,
} from '@rajolabs/glass';
import { Up } from '../icons';
import { mountains } from '../photos';
import { Header, TOP, useTheme } from '../ui';

type Message = { id: number; text: string; mine: boolean; hidden?: boolean };
/** A message on its way from the typing bar to its place in the list. */
type Flight = { id: number; text: string; w: number; h: number };

const START: Message[] = [
  { id: 1, text: 'Did you get to the lake?', mine: false },
  { id: 2, text: 'Just now. Nobody here but us', mine: true },
  { id: 3, text: 'Is the water warm?', mine: false },
  { id: 4, text: 'Not even close', mine: true },
  { id: 5, text: 'Ha. Send a photo when the sun goes down', mine: false },
];
const ANSWERS = [
  'Save me a seat',
  'On my way, twenty minutes',
  'Bring a jacket, it gets cold',
  'Perfect',
];

const BAR = 50;
const SIDE = 12;
/** Space under the bar, for the line the phone draws there. */
const FOOT = 26;
/** Between the bar and the last message. More than REACH, or they'd stick. */
const GAP = 18;
const REACH = 15;
const PAD = 15;
const BEAD = 30;
/** As good as gone. Zero would make React Native forget where it was. */
const NIL = 0.03;
const BLUE = '#236FCE';

/**
 * A chat where a sent message is a drop: it runs along inside the typing bar,
 * swells out of the top, tears off and settles as the newest bubble.
 */
export function ChatApp({ leave }: { leave: () => void }) {
  const { t } = useTheme();
  const { width } = useWindowDimensions();
  const [messages, setMessages] = useState(START);
  const [draft, setDraft] = useState('');
  /** How much of the page the keyboard covers. */
  const [covered, setCovered] = useState(0);
  const [flight, setFlight] = useState<Flight | null>(null);

  const list = useRef<ScrollViewInstance>(null);
  /** Size the draft will have as a bubble, known before it is sent. */
  const size = useRef({ w: 60, h: 40 }).current;
  const page = useRef({ height: 0, next: 100, answer: 0 }).current;
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>()).current;
  useEffect(() => () => timers.forEach(clearTimeout), [timers]);

  const lift = useRef(new Animated.Value(0)).current;
  /** The list starts this much lower and rises to make room. */
  const push = useRef(new Animated.Value(0)).current;
  const across = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(0)).current;
  const neck = useRef(new Animated.Value(0)).current;
  const fill = useRef(new Animated.Value(0)).current;
  /** The glass draws in under the colour, and takes its shadow with it. */
  const tuck = useRef(new Animated.Value(0)).current;
  const dent = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const to = (value: number) => {
      setCovered(value);
      Animated.spring(lift, {
        toValue: -value,
        stiffness: 420,
        damping: 40,
        useNativeDriver: true,
      }).start();
    };
    const subs = [
      // Only what the keyboard really covers: some phones shrink the page.
      Keyboard.addListener('keyboardDidShow', (e) =>
        to(Math.max(0, page.height - e.endCoordinates.screenY - FOOT + 10))
      ),
      Keyboard.addListener('keyboardDidHide', () => to(0)),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [lift, page]);

  const add = (message: Message, h: number) => {
    push.setValue(h);
    setMessages((all) => [...all, message]);
    Animated.spring(push, {
      toValue: 0,
      stiffness: 210,
      damping: 26,
      useNativeDriver: true,
    }).start();
  };

  const land = (id: number) => {
    setMessages((all) =>
      all.map((m) => (m.id === id ? { ...m, hidden: false } : m))
    );
    // The bubble in the list is drawn by then, right under this one.
    const timer = setTimeout(() => {
      timers.delete(timer);
      setFlight((now) => (now?.id === id ? null : now));
    }, 80);
    timers.add(timer);
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (flight) land(flight.id);
    // The drop lands under the newest message, so that has to be in view.
    list.current?.scrollTo({ y: 0, animated: false });
    const id = page.next++;
    const { w, h } = size;
    [across, rise, neck, fill, tuck].forEach((v) => v.setValue(0));
    setDraft('');
    setFlight({ id, text, w, h });
    add({ id, text, mine: true, hidden: true }, h + 6);

    const time = (
      v: Animated.Value,
      duration: number,
      delay: number,
      easing = Easing.inOut(Easing.quad)
    ) =>
      Animated.timing(v, {
        toValue: 1,
        duration,
        delay,
        easing,
        useNativeDriver: true,
      });
    Animated.parallel([
      time(across, 300, 0),
      time(neck, 150, 330),
      time(fill, 220, 230),
      time(tuck, 260, 500),
      Animated.sequence([
        Animated.delay(110),
        Animated.spring(rise, {
          toValue: 1,
          stiffness: 150,
          damping: 13,
          restDisplacementThreshold: 0.002,
          restSpeedThreshold: 0.02,
          useNativeDriver: true,
        }),
      ]),
      // The bar is pulled up a little, and swings back when it lets go.
      Animated.sequence([
        time(dent, 330, 0),
        Animated.spring(dent, {
          toValue: 0,
          stiffness: 260,
          damping: 9,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
    // Settled to the eye. The springs take much longer to come to rest, and
    // by then an answer may have moved the list.
    const settled = setTimeout(() => {
      timers.delete(settled);
      land(id);
    }, 950);
    timers.add(settled);

    const timer = setTimeout(() => {
      timers.delete(timer);
      const answer = ANSWERS[page.answer++ % ANSWERS.length]!;
      add({ id: page.next++, text: answer, mine: false }, 46);
    }, 1900);
    timers.add(timer);
  };

  const newest = useMemo(() => [...messages].reverse(), [messages]);

  const bar = { left: SIDE, right: SIDE, bottom: FOOT, height: BAR };
  const spot = flight && {
    position: 'absolute' as const,
    right: 14,
    bottom: FOOT + BAR + GAP,
    width: flight.w,
    height: flight.h,
  };
  // From where the words were typed to where the bubble will be.
  const x = flight
    ? across.interpolate({
        inputRange: [0, 1],
        outputRange: [SIDE + 4 - (width - 14 - flight.w), 0],
      })
    : 0;
  const y = flight
    ? rise.interpolate({
        inputRange: [0, 1],
        outputRange: [GAP + flight.h / 2 + BAR / 2, 0],
      })
    : 0;
  const grow = {
    transform: [
      { translateX: x },
      { translateY: y },
      {
        scaleX: rise.interpolate({
          inputRange: [0, 0.6, 1, 1.3],
          outputRange: [0.9, 0.94, 1, 1.03],
        }),
      },
      {
        scaleY: rise.interpolate({
          inputRange: [0, 0.6, 1, 1.3],
          outputRange: [
            Math.min(1, (BAR - 12) / (flight?.h ?? 40)),
            1.1,
            1,
            0.94,
          ],
        }),
      },
    ],
  };
  const tucked = {
    transform: [
      {
        scale: tuck.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }),
      },
    ],
  };
  const clear = {
    tint: t.dark ? 'rgba(30,32,38,0.42)' : 'rgba(255,255,255,0.5)',
    refraction: 1.4,
    frost: 4,
    dispersion: 0.3,
    interactive: false,
    elasticity: 0,
  };

  return (
    <View
      style={[st.page, { backgroundColor: t.bg }]}
      onLayout={(e) => (page.height = e.nativeEvent.layout.height)}
    >
      <GlassSource style={StyleSheet.absoluteFill}>
        <Image source={mountains} style={st.wall} resizeMode="cover" />
        {t.dark && <View style={[StyleSheet.absoluteFill, st.night]} />}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ translateY: Animated.add(lift, push) }] },
          ]}
        >
          {/* Upside down, so that it starts at the newest and stays there. */}
          <ScrollView
            ref={list}
            style={st.turned}
            contentContainerStyle={[
              st.list,
              { paddingBottom: TOP + 64 + covered },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {newest.map((m) => (
              <View
                key={m.id}
                style={[
                  st.bubble,
                  st.turned,
                  { maxWidth: width * 0.74 },
                  m.mine ? st.mine : [st.other, { backgroundColor: t.card }],
                  m.hidden && st.hidden,
                ]}
              >
                <Text
                  style={[st.words, { color: m.mine ? '#FFFFFF' : t.text }]}
                >
                  {m.text}
                </Text>
              </View>
            ))}
          </ScrollView>
        </Animated.View>
      </GlassSource>

      <GlassFade
        style={st.top}
        blur={16}
        color={t.dark ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.4)'}
      />

      {/* What the draft will look like, only to measure it. */}
      <View
        style={[st.bubble, st.measure, { maxWidth: width * 0.74 }]}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        onLayout={(e) => {
          size.w = e.nativeEvent.layout.width;
          size.h = e.nativeEvent.layout.height;
        }}
      >
        <Text style={st.words}>{draft.trim()}</Text>
      </View>

      <Animated.View
        style={[StyleSheet.absoluteFill, { transform: [{ translateY: lift }] }]}
        pointerEvents="box-none"
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <GlassContainer spacing={REACH} style={StyleSheet.absoluteFill}>
            <Animated.View
              style={[
                st.piece,
                bar,
                {
                  transform: [
                    {
                      translateY: dent.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, -2.5],
                      }),
                    },
                  ],
                },
              ]}
            >
              <GlassView style={StyleSheet.absoluteFill} {...clear} />
            </Animated.View>
            {spot && (
              <Animated.View style={[spot, grow]}>
                <Animated.View style={[StyleSheet.absoluteFill, tucked]}>
                  <GlassView
                    style={StyleSheet.absoluteFill}
                    cornerRadius={20}
                    {...clear}
                  />
                </Animated.View>
              </Animated.View>
            )}
            {flight &&
              [0.35, 0.7].map((share) => (
                <Animated.View
                  key={share}
                  style={[
                    st.piece,
                    {
                      right: 14 + flight.w / 2 - BEAD / 2,
                      bottom: FOOT + BAR - BEAD,
                      width: BEAD,
                      height: BEAD,
                      transform: [
                        { translateX: x },
                        {
                          translateY: Animated.multiply(
                            rise.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0, -(GAP + BEAD / 2) * share],
                            }),
                            // Let go, it falls back into the bar.
                            Animated.subtract(1, neck)
                          ),
                        },
                        {
                          scale: neck.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1 - share * 0.4, NIL],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <GlassView style={StyleSheet.absoluteFill} {...clear} />
                </Animated.View>
              ))}
          </GlassContainer>
          {/* The colour runs into the drop while it is in the air. */}
          {spot && (
            <Animated.View style={[spot, st.solid, grow, { opacity: fill }]} />
          )}
          {spot && flight && (
            <Animated.View
              style={[
                spot,
                st.carried,
                { transform: [{ translateX: x }, { translateY: y }] },
              ]}
            >
              <Text style={[st.words, { color: t.onGlass }]}>
                {flight.text}
              </Text>
              <Animated.View
                style={[StyleSheet.absoluteFill, st.carried, { opacity: fill }]}
              >
                <Text style={[st.words, st.white]}>{flight.text}</Text>
              </Animated.View>
            </Animated.View>
          )}
        </View>

        <View style={[st.piece, st.typing, bar]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={send}
            submitBehavior="submit"
            returnKeyType="send"
            placeholder={flight ? '' : 'Message'}
            placeholderTextColor={t.dark ? '#B5B5BB' : '#5C5C62'}
            style={[st.input, { color: t.onGlass }]}
          />
          <Pressable
            onPress={send}
            disabled={!draft.trim()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Send"
            style={[st.send, !draft.trim() && st.resting]}
          >
            <Up color="#FFFFFF" size={20} />
          </Pressable>
        </View>
      </Animated.View>

      <Header onBack={leave} title="Mira" />
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  wall: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  night: { backgroundColor: 'rgba(0,0,0,0.55)' },
  turned: { transform: [{ scaleY: -1 }] },
  list: {
    // Turned over: this is the space at the bottom.
    paddingTop: FOOT + BAR + GAP,
    paddingHorizontal: 14,
  },
  bubble: {
    paddingHorizontal: PAD,
    paddingVertical: 9,
    borderRadius: 20,
    marginTop: 6,
  },
  mine: { alignSelf: 'flex-end', backgroundColor: BLUE },
  other: { alignSelf: 'flex-start' },
  hidden: { opacity: 0 },
  measure: { position: 'absolute', left: 0, top: 0, opacity: 0 },
  words: { fontSize: 16.5, lineHeight: 22 },
  white: { color: '#FFFFFF' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, height: TOP + 66 },
  piece: { position: 'absolute' },
  solid: { backgroundColor: BLUE, borderRadius: 20 },
  carried: { paddingHorizontal: PAD, paddingVertical: 9 },
  typing: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  input: {
    flex: 1,
    height: BAR,
    fontSize: 16.5,
    paddingVertical: 0,
    paddingLeft: PAD + 4,
    paddingRight: 10,
  },
  send: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BLUE,
  },
  resting: { opacity: 0.35 },
});
