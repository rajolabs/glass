/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { GlassView } from '@rajolabs/glass';
import { Check } from '../icons';
import { TOP, useTheme } from '../ui';

/** A line of glass that drops in to say something was done, then leaves. */
export function useToast() {
  const [text, setText] = useState('');
  const v = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = useCallback(
    (words: string) => {
      clearTimeout(timer.current);
      setText(words);
      Animated.spring(v, {
        toValue: 1,
        stiffness: 320,
        damping: 22,
        useNativeDriver: true,
      }).start();
      timer.current = setTimeout(
        () =>
          Animated.timing(v, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }).start(({ finished }) => finished && setText('')),
        1800
      );
    },
    [v]
  );
  return { say, toast: text ? <Toast text={text} v={v} /> : null };
}

function Toast({ text, v }: { text: string; v: Animated.Value }) {
  const { t } = useTheme();
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        s.wrap,
        {
          opacity: v.interpolate({
            inputRange: [0, 0.5],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [-36, 0],
              }),
            },
            {
              scale: v.interpolate({
                inputRange: [0, 1],
                outputRange: [0.86, 1],
              }),
            },
          ],
        },
      ]}
    >
      <GlassView
        style={s.toast}
        interactive={false}
        frost={10}
        tint={t.dark ? 'rgba(30,30,32,0.6)' : 'rgba(255,255,255,0.72)'}
      >
        <Check color={t.accent} size={20} width={2.4} />
        <Text style={[s.text, { color: t.text }]} numberOfLines={1}>
          {text}
        </Text>
      </GlassView>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: TOP,
    left: 70,
    right: 70,
    alignItems: 'center',
  },
  toast: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 18,
  },
  text: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
});
