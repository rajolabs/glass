/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  GlassMenu,
  GlassSlider,
  GlassSource,
  GlassView,
  type GlassMenuItem,
} from '@rajolabs/glass';
import {
  Down,
  Heart,
  HeartFull,
  More,
  Next,
  Pause,
  Play,
  Prev,
  Quiet,
  Speaker,
  Undo,
} from '../icons';
import { GlassCircle, TOP, ThemeContext, themes } from '../ui';
import { time, type Album } from './data';

const DARK = { t: themes.dark, toggle: () => {} };

/**
 * The open song. Always dark, over a soft, enlarged copy of the cover, so
 * the glass controls take their colour from the music itself.
 */
export function Player({
  album,
  playing,
  toggle,
  at,
  seek,
  change,
  liked,
  like,
  volume,
  setVolume,
  menu,
  pull,
  letGo,
  close,
}: {
  album: Album;
  playing: boolean;
  toggle: () => void;
  at: number;
  seek: (s: number) => void;
  /** To the next song, or the one before. */
  change: (d: 1 | -1) => void;
  liked: boolean;
  like: () => void;
  volume: number;
  setVolume: (v: number) => void;
  menu: GlassMenuItem[];
  /** The player is pulled down this far, dp. */
  pull: (dy: number) => void;
  /** It is let go, to leave or to come back up. */
  letGo: (away: boolean) => void;
  close: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const art = width - 64;
  const bar = width - 56;

  // The cover sits back a little while paused and comes forward to play.
  const size = useRef(new Animated.Value(playing ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(size, {
      toValue: playing ? 1 : 0,
      stiffness: 260,
      damping: 20,
      useNativeDriver: true,
    }).start();
  }, [playing, size]);

  const more: GlassMenuItem[] = [
    {
      label: 'Restart',
      icon: (c) => <Undo color={c} size={24} />,
      small: true,
      onPress: () => seek(0),
    },
    ...menu,
  ];

  // The cover leaves to one side and the next one follows it in.
  const slide = useRef(new Animated.Value(0)).current;
  const leaving = useRef(false);
  const go = (d: 1 | -1) => {
    // Tapped again while the cover is still leaving: count that song too.
    if (leaving.current) {
      change(d);
      return;
    }
    leaving.current = true;
    Animated.timing(slide, {
      toValue: -d * width,
      duration: 160,
      useNativeDriver: true,
    }).start(({ finished }) => {
      leaving.current = false;
      if (!finished) return;
      live.current.change(d);
      slide.setValue(d * width);
      Animated.spring(slide, {
        toValue: 0,
        stiffness: 260,
        damping: 26,
        useNativeDriver: true,
      }).start();
    });
  };

  // The colours of the song before stay under the new ones as they fade in.
  const [colours, setColours] = useState({
    now: album.cover,
    was: album.cover,
  });
  if (colours.now !== album.cover)
    setColours({ now: album.cover, was: colours.now });
  const fade = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 450,
      useNativeDriver: true,
    }).start();
  }, [colours.now, fade]);

  // Sideways on the cover changes the song, down puts the player away.
  const live = useRef({ go, change, pull, letGo });
  live.current = { go, change, pull, letGo };
  const way = useRef<'x' | 'y' | null>(null);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8,
      onPanResponderGrant: () => {
        way.current = null;
      },
      onPanResponderMove: (_, g) => {
        way.current ??= Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y';
        if (way.current === 'x') slide.setValue(g.dx);
        else live.current.pull(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (way.current === 'y')
          live.current.letGo(g.dy > 140 || (g.dy > 30 && g.vy > 0.6));
        else if (Math.abs(g.dx) > 90 || Math.abs(g.vx) > 0.5)
          live.current.go(g.dx < 0 ? 1 : -1);
        else rest();
      },
      onPanResponderTerminate: () => {
        if (way.current === 'y') live.current.letGo(false);
        else rest();
      },
    })
  ).current;
  const rest = () =>
    Animated.spring(slide, {
      toValue: 0,
      stiffness: 320,
      damping: 26,
      useNativeDriver: true,
    }).start();

  return (
    <ThemeContext.Provider value={DARK}>
      <View style={pl.root}>
        <GlassSource style={StyleSheet.absoluteFill}>
          {/* The controls look through the colours alone: the cover is never
              under them, and so may move without redrawing them all. The
              menu does open over the cover and looks at everything. */}
          <GlassSource name="colours" style={StyleSheet.absoluteFill}>
            {[colours.was, colours.now].map((cover, i) => (
              <Animated.Image
                key={i}
                source={cover}
                blurRadius={36}
                resizeMode="cover"
                // The new one appears only in its fade, not at once.
                fadeDuration={0}
                style={[
                  pl.backdrop,
                  { width: height, height, left: (width - height) / 2 },
                  i === 1 && { opacity: fade },
                ]}
              />
            ))}
            <View style={pl.shade} />
          </GlassSource>
          <Animated.Image
            source={album.cover}
            style={[
              pl.art,
              {
                width: art,
                height: art,
                left: 32,
                transform: [
                  { translateX: slide },
                  {
                    scale: size.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.84, 1],
                    }),
                  },
                ],
              },
            ]}
          />
        </GlassSource>

        <View
          style={[pl.hand, { height: TOP + 84 + art }]}
          {...pan.panHandlers}
        />
        <View style={pl.header} pointerEvents="box-none">
          <GlassCircle source="colours" onPress={close}>
            <Down color="#FFFFFF" size={24} />
          </GlassCircle>
          <Text style={pl.headerText}>Now playing</Text>
          <GlassMenu dark items={more} accessibilityLabel="More for this song">
            <GlassView
              source="colours"
              style={pl.more}
              tint={themes.dark.glass}
              interactive={false}
            >
              <More color="#FFFFFF" size={22} />
            </GlassView>
          </GlassMenu>
        </View>

        <View style={[pl.lower, { top: TOP + 84 + art + 28 }]}>
          <View style={pl.titleRow}>
            <View style={pl.flex}>
              <Text style={pl.title} numberOfLines={1}>
                {album.title}
              </Text>
              <Text style={pl.artist} numberOfLines={1}>
                {album.artist}
              </Text>
            </View>
            <GlassCircle source="colours" onPress={like}>
              {liked ? (
                <HeartFull color="#FF6B57" size={22} />
              ) : (
                <Heart color="#FFFFFF" size={22} />
              )}
            </GlassCircle>
          </View>

          <GlassSlider
            dark
            color="#FFFFFF"
            width={bar}
            value={at / album.length}
            onChange={(v) => seek(v * album.length)}
            style={pl.progress}
          />
          <View style={pl.times}>
            <Text style={pl.time}>{time(at)}</Text>
            <Text style={pl.time}>{`-${time(album.length - at)}`}</Text>
          </View>

          <View style={pl.controls}>
            <GlassCircle
              source="colours"
              size={64}
              onPress={() => (at > 3 ? seek(0) : go(-1))}
            >
              <Prev color="#FFFFFF" size={28} />
            </GlassCircle>
            <GlassView
              source="colours"
              style={pl.play}
              tint="rgba(255,255,255,0.16)"
              refraction={1.2}
              dispersion={0.3}
            >
              <Pressable style={pl.fill} onPress={toggle}>
                {playing ? (
                  <Pause color="#FFFFFF" size={36} />
                ) : (
                  <Play color="#FFFFFF" size={36} />
                )}
              </Pressable>
            </GlassView>
            <GlassCircle source="colours" size={64} onPress={() => go(1)}>
              <Next color="#FFFFFF" size={28} />
            </GlassCircle>
          </View>

          <View style={pl.volume}>
            <Quiet color="rgba(255,255,255,0.7)" size={20} />
            <GlassSlider
              dark
              color="#FFFFFF"
              width={bar - 72}
              value={volume}
              onChange={setVolume}
            />
            <Speaker color="rgba(255,255,255,0.7)" size={20} />
          </View>
        </View>
      </View>
    </ThemeContext.Provider>
  );
}

const pl = StyleSheet.create({
  more: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: { flex: 1, backgroundColor: '#000000' },
  flex: { flex: 1 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hand: { position: 'absolute', left: 0, right: 0, top: 0 },
  backdrop: { position: 'absolute', top: 0 },
  shade: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  art: { position: 'absolute', top: TOP + 84, borderRadius: 22 },
  header: {
    position: 'absolute',
    top: TOP,
    left: 16,
    right: 16,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  lower: { position: 'absolute', left: 28, right: 28 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  title: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  artist: { color: 'rgba(255,255,255,0.72)', fontSize: 18, marginTop: 2 },
  progress: { marginTop: 4 },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  time: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginTop: 22,
  },
  play: { width: 88, height: 88 },
  volume: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 30,
  },
});
