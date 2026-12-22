/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { GlassSource, GlassView } from '@rajolabs/glass';
import { Back } from './icons';

export const TOP = 48;

const light = {
  dark: false,
  bg: '#F2F2F7',
  card: '#FFFFFF',
  text: '#000000',
  dim: '#8A8A8E',
  line: 'rgba(60,60,67,0.16)',
  accent: '#FF9A3C',
  glass: 'rgba(255,255,255,0.42)',
  onGlass: '#111111',
  color: require('./assets/wall_color.jpg'),
};
const dark = {
  dark: true,
  bg: '#000000',
  card: '#1C1C1E',
  text: '#FFFFFF',
  dim: '#8D8D93',
  line: 'rgba(84,84,88,0.55)',
  accent: '#FF9A3C',
  glass: 'rgba(40,40,44,0.42)',
  onGlass: '#FFFFFF',
  color: require('./assets/wall_night.jpg'),
};
export type Theme = typeof light;

export const ThemeContext = createContext<{
  t: Theme;
  /** Changes the look, out from wherever the screen was last touched. */
  toggle: () => void;
}>({
  t: light,
  toggle: () => {},
});
export const themes = { light, dark };
export const useTheme = () => useContext(ThemeContext);

/** A page that slides in from the right and back out. */
/**
 * How the page under a sliding one is kept: one flat picture while the slide
 * runs, and not drawn at all once it is fully covered.
 */
export const under = (on: { shown: boolean; still: boolean }) => ({
  style: [StyleSheet.absoluteFill, on.shown && on.still && s.covered],
  renderToHardwareTextureAndroid: on.shown && !on.still,
  importantForAccessibility: on.shown
    ? ('no-hide-descendants' as const)
    : ('auto' as const),
  collapsable: false,
});

export function useSlide() {
  const v = useRef(new Animated.Value(1)).current;
  const [shown, setShown] = useState(false);
  // Fully in, not on its way.
  const [still, setStill] = useState(false);
  const open = () => {
    setShown(true);
    v.setValue(1);
    Animated.spring(v, {
      toValue: 0,
      stiffness: 320,
      damping: 34,
      useNativeDriver: true,
    }).start(({ finished }) => finished && setStill(true));
  };
  const close = () => {
    setStill(false);
    Animated.spring(v, {
      toValue: 1,
      stiffness: 320,
      damping: 34,
      useNativeDriver: true,
    }).start(({ finished }) => finished && setShown(false));
  };
  return { v, shown, still, open, close };
}

/** Round glass button for headers and toolbars. */
export function GlassCircle({
  children,
  onPress,
  size = 44,
  source,
}: {
  children: ReactNode;
  onPress?: () => void;
  size?: number;
  /** Name of the GlassSource to look through. */
  source?: string;
}) {
  const { t } = useTheme();
  return (
    <GlassView
      style={{ width: size, height: size }}
      tint={t.glass}
      source={source}
    >
      <Pressable style={s.fill} onPress={onPress} hitSlop={6}>
        {children}
      </Pressable>
    </GlassView>
  );
}

export function Header({
  onBack,
  right,
  title,
}: {
  onBack?: () => void;
  right?: ReactNode;
  title?: string;
}) {
  const { t } = useTheme();
  return (
    <View style={s.header} pointerEvents="box-none">
      {onBack ? (
        <GlassCircle onPress={onBack}>
          <Back color={t.onGlass} size={22} />
        </GlassCircle>
      ) : (
        <View style={s.slot} />
      )}
      {title ? (
        <Text style={[s.headerTitle, { color: t.text }]}>{title}</Text>
      ) : null}
      {right ?? <View style={s.slot} />}
    </View>
  );
}

/**
 * A grouped settings-style page. The scrolling content is what the glass
 * (header buttons, bars passed as `overlay`) looks through.
 */
export function GroupedPage({
  title,
  onBack,
  right,
  overlay,
  bottomInset = 40,
  children,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  overlay?: ReactNode;
  bottomInset?: number;
  children: ReactNode;
}) {
  const { t } = useTheme();
  return (
    <View style={[s.root, { backgroundColor: t.bg }]}>
      <GlassSource style={StyleSheet.absoluteFill}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]} />
        <ScrollView
          contentContainerStyle={{
            paddingTop: TOP + 60,
            paddingBottom: bottomInset,
          }}
        >
          <Text style={[s.largeTitle, { color: t.text }]}>{title}</Text>
          {children}
        </ScrollView>
      </GlassSource>
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {overlay}
      </View>
      <Header onBack={onBack} right={right} />
    </View>
  );
}

/** White rounded group of rows, settings style. */
export function Group({
  label,
  children,
}: {
  label?: string;
  children: ReactNode;
}) {
  const { t } = useTheme();
  return (
    <View style={s.groupWrap}>
      {label ? (
        <Text style={[s.groupLabel, { color: t.dim }]}>{label}</Text>
      ) : null}
      <View style={[s.group, { backgroundColor: t.card }]}>{children}</View>
    </View>
  );
}

export function Row({
  title,
  detail,
  icon,
  iconBg,
  last,
  right,
  onPress,
}: {
  title: string;
  detail?: string;
  icon?: ReactNode;
  iconBg?: string;
  last?: boolean;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const { t } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        pressed && onPress ? { opacity: 0.6 } : null,
      ]}
    >
      {icon ? (
        <View style={[s.rowIcon, { backgroundColor: iconBg }]}>{icon}</View>
      ) : null}
      <View
        style={[
          s.rowBody,
          !last && {
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderColor: t.line,
          },
        ]}
      >
        <Text style={[s.rowTitle, { color: t.text }]} numberOfLines={1}>
          {title}
        </Text>
        {detail ? (
          <Text style={[s.rowDetail, { color: t.dim }]}>{detail}</Text>
        ) : null}
        {right}
      </View>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  covered: { opacity: 0 },
  root: { flex: 1 },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
  slot: { width: 44, height: 44 },
  headerTitle: { fontSize: 17, fontWeight: '600' },
  largeTitle: {
    fontSize: 34,
    fontWeight: '700',
    marginHorizontal: 20,
    marginBottom: 12,
  },
  groupWrap: { marginHorizontal: 16, marginBottom: 22 },
  groupLabel: {
    fontSize: 13,
    marginLeft: 16,
    marginBottom: 7,
    textTransform: 'uppercase',
  },
  group: { borderRadius: 22, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    minHeight: 50,
  },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  rowBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingRight: 16,
  },
  rowTitle: { flex: 1, fontSize: 17 },
  rowDetail: { fontSize: 17, marginRight: 6 },
});
