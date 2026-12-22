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
  Appearance,
  BackHandler,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { BankApp } from './bank/app';
import { ChatApp } from './chat/app';
import { MusicApp } from './music/app';
import { PlaygroundScreen } from './playground';
import { reveal } from './reveal';
import { Showroom } from './showroom';
import { ThemeContext, themes, under, useSlide } from './ui';

export default function App() {
  // Starts in the phone's own mode; the button at the top can switch it.
  const [dark, setDark] = useState(Appearance.getColorScheme() === 'dark');
  const touched = useRef({ x: 0, y: 0 });
  const theme = useMemo(
    () => ({
      t: dark ? themes.dark : themes.light,
      toggle: () =>
        reveal(() => setDark(!dark), {
          ...touched.current,
          // Dark spreads from the button, and goes back into it.
          grow: !dark,
        }),
    }),
    [dark]
  );
  const { width } = useWindowDimensions();
  const music = useSlide();
  const bank = useSlide();
  const chat = useSlide();
  const lab = useSlide();
  const over = [lab, chat, bank, music].find((s) => s.shown);

  // The pages inside handle the back button first; this is what is left.
  useEffect(() => {
    if (!over) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      over.close();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over?.v]);

  const slide = (v: Animated.Value) => ({
    transform: [
      {
        translateX: v.interpolate({
          inputRange: [0, 1],
          outputRange: [0, width],
        }),
      },
    ],
  });
  return (
    <ThemeContext.Provider value={theme}>
      <View
        style={{ flex: 1, backgroundColor: theme.t.bg }}
        // Only looks at each touch on its way in, and never takes it.
        onStartShouldSetResponderCapture={({ nativeEvent: e }) => {
          touched.current = { x: e.pageX, y: e.pageY };
          return false;
        }}
      >
        <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
        <View {...under(over ?? lab)}>
          <Showroom
            openApp={music.open}
            openBank={bank.open}
            openChat={chat.open}
            openLab={lab.open}
          />
        </View>
        {music.shown && (
          <Animated.View
            style={[StyleSheet.absoluteFill, slide(music.v)]}
            renderToHardwareTextureAndroid={!music.still}
          >
            <MusicApp leave={music.close} />
          </Animated.View>
        )}
        {bank.shown && (
          <Animated.View
            style={[StyleSheet.absoluteFill, slide(bank.v)]}
            renderToHardwareTextureAndroid={!bank.still}
          >
            <BankApp leave={bank.close} />
          </Animated.View>
        )}
        {chat.shown && (
          <Animated.View
            style={[StyleSheet.absoluteFill, slide(chat.v)]}
            renderToHardwareTextureAndroid={!chat.still}
          >
            <ChatApp leave={chat.close} />
          </Animated.View>
        )}
        {lab.shown && (
          <Animated.View
            style={[StyleSheet.absoluteFill, slide(lab.v)]}
            renderToHardwareTextureAndroid={!lab.still}
          >
            <PlaygroundScreen back={lab.close} />
          </Animated.View>
        )}
      </View>
    </ThemeContext.Provider>
  );
}
