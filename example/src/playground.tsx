/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { GlassSource, GlassView } from '@rajolabs/glass';
import { Header, TOP, s as ui, useTheme } from './ui';

type Params = {
  refraction: number;
  frost: number;
  dispersion: number;
  shine: number;
  tint: number;
  corner: number;
  w: number;
  h: number;
  elasticity: number;
};

const START: Params = {
  refraction: 1.4,
  frost: 2,
  dispersion: 0.1,
  shine: 0.6,
  tint: 0.08,
  corner: 40,
  w: 230,
  h: 130,
  elasticity: 0.6,
};

const PRESETS: { name: string; p: Partial<Params> }[] = [
  {
    name: 'Clear',
    p: {
      refraction: 1.4,
      frost: 0,
      dispersion: 0.1,
      shine: 0.7,
      tint: 0.03,
      corner: 40,
      w: 230,
      h: 130,
    },
  },
  {
    name: 'Frosted',
    p: {
      refraction: 1,
      frost: 14,
      dispersion: 0.05,
      shine: 0.5,
      tint: 0.22,
      corner: 32,
      w: 250,
      h: 140,
    },
  },
  {
    name: 'Lens',
    p: {
      refraction: 2.6,
      frost: 0,
      dispersion: 0.4,
      shine: 1,
      tint: 0,
      corner: 100,
      w: 170,
      h: 170,
    },
  },
  {
    name: 'Drop',
    p: {
      refraction: -1.6,
      frost: 0,
      dispersion: 0.2,
      shine: 1,
      tint: 0,
      corner: 100,
      w: 170,
      h: 120,
    },
  },
];

const ROWS: {
  key: keyof Params;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: 'refraction', label: 'Refraction', min: -2, max: 3, step: 0.1 },
  { key: 'frost', label: 'Frost', min: 0, max: 20, step: 0.5 },
  { key: 'dispersion', label: 'Colour split', min: 0, max: 1, step: 0.05 },
  { key: 'shine', label: 'Shine', min: 0, max: 1, step: 0.05 },
  { key: 'tint', label: 'Tint', min: 0, max: 0.9, step: 0.01 },
  { key: 'corner', label: 'Corner', min: 0, max: 100, step: 1 },
  { key: 'w', label: 'Width', min: 80, max: 320, step: 1 },
  { key: 'h', label: 'Height', min: 60, max: 220, step: 1 },
  { key: 'elasticity', label: 'Elasticity', min: 0, max: 1, step: 0.05 },
];

const fmt = (v: number, step: number) =>
  step >= 1 ? String(Math.round(v)) : v.toFixed(step < 0.1 ? 2 : 1);

/** Plain slider: drag anywhere along it; it reports values on the step. */
function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const { t } = useTheme();
  const width = useRef(1);
  const from = useRef(value);
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const set = (v: number) => {
    const snapped = Math.round(Math.max(min, Math.min(max, v)) / step) * step;
    latest.current.onChange(Number(snapped.toFixed(4)));
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const v = min + (e.nativeEvent.locationX / width.current) * (max - min);
        from.current = v;
        set(v);
      },
      onPanResponderMove: (_, g) =>
        set(from.current + (g.dx / width.current) * (max - min)),
    })
  ).current;
  const k = (value - min) / (max - min);
  return (
    <View style={pg.row}>
      <View style={pg.rowHead}>
        <Text style={[pg.label, { color: t.text }]}>{label}</Text>
        <Text style={[pg.value, { color: t.dim }]}>{fmt(value, step)}</Text>
      </View>
      <View
        style={pg.hit}
        onLayout={(e) => {
          width.current = e.nativeEvent.layout.width;
        }}
        {...pan.panHandlers}
      >
        <View
          style={[pg.track, { backgroundColor: t.line }]}
          pointerEvents="none"
        >
          <View
            style={[
              pg.trackFill,
              { width: `${k * 100}%`, backgroundColor: t.accent },
            ]}
          />
        </View>
        <View
          pointerEvents="none"
          style={[pg.thumb, { left: `${k * 100}%` }]}
        />
      </View>
    </View>
  );
}

// `bottom` is the room left under the last control, so a tab bar laid over
// the page does not cover it.
export function PlaygroundScreen({
  back,
  bottom = 40,
}: {
  back?: () => void;
  bottom?: number;
}) {
  const { t } = useTheme();
  const { width, height } = useWindowDimensions();
  const [p, setP] = useState<Params>(START);
  const areaH = Math.round(height * 0.47);

  // Drag the glass anywhere over the picture. Its centre is what moves, so
  // changing the size keeps it in place.
  const cx = useRef(new Animated.Value(width / 2)).current;
  const cy = useRef(new Animated.Value(areaH / 2 + 30)).current;
  const at = useRef({ x: width / 2, y: areaH / 2 + 30 });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        cx.setValue(at.current.x + g.dx);
        cy.setValue(at.current.y + g.dy);
      },
      onPanResponderRelease: (_, g) => {
        at.current = { x: at.current.x + g.dx, y: at.current.y + g.dy };
      },
    })
  ).current;

  const radius = Math.min(p.corner, Math.min(p.w, p.h) / 2);
  const alpha = Math.round(p.tint * 100) / 100;
  const code =
    `<GlassView\n` +
    `  refraction={${fmt(p.refraction, 0.1)}}\n` +
    `  frost={${fmt(p.frost, 0.5)}}\n` +
    `  dispersion={${fmt(p.dispersion, 0.05)}}\n` +
    `  shine={${fmt(p.shine, 0.05)}}\n` +
    `  tint="rgba(255,255,255,${alpha})"\n` +
    `  cornerRadius={${Math.round(radius)}}\n` +
    `  elasticity={${fmt(p.elasticity, 0.05)}}\n` +
    `  style={{ width: ${Math.round(p.w)}, height: ${Math.round(p.h)} }}\n/>`;

  return (
    <View style={[ui.root, { backgroundColor: t.bg }]}>
      <View style={{ height: areaH }}>
        <GlassSource style={StyleSheet.absoluteFill}>
          <Animated.Image
            source={t.color}
            style={{ position: 'absolute', width, height: areaH }}
            resizeMode="cover"
          />
          <View style={pg.words} pointerEvents="none">
            <Text style={pg.big}>LIQUID</Text>
            <Text style={pg.big}>GLASS</Text>
            <View style={pg.stripes}>
              {[
                '#FF3B30',
                '#FF9500',
                '#FFCC00',
                '#34C759',
                '#0A84FF',
                '#5E5CE6',
                '#FFFFFF',
                '#000000',
              ].map((c) => (
                <View key={c} style={[pg.stripe, { backgroundColor: c }]} />
              ))}
            </View>
          </View>
        </GlassSource>
        <Animated.View
          {...pan.panHandlers}
          style={{
            position: 'absolute',
            width: p.w,
            height: p.h,
            left: Animated.subtract(cx, p.w / 2),
            top: Animated.subtract(cy, p.h / 2),
          }}
        >
          <GlassView
            style={{ width: p.w, height: p.h }}
            refraction={p.refraction}
            frost={p.frost}
            dispersion={p.dispersion}
            shine={p.shine}
            tint={`rgba(255,255,255,${alpha})`}
            cornerRadius={radius}
            elasticity={p.elasticity}
          />
        </Animated.View>
      </View>

      <ScrollView
        style={pg.panel}
        contentContainerStyle={{ paddingBottom: bottom }}
      >
        <View style={pg.presets}>
          {PRESETS.map(({ name, p: q }) => (
            <Pressable
              key={name}
              onPress={() => setP((o) => ({ ...o, ...q }))}
              style={({ pressed }) => [
                pg.preset,
                { backgroundColor: t.card, opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Text style={[pg.presetText, { color: t.accent }]}>{name}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[pg.card, { backgroundColor: t.card }]}>
          {ROWS.map((r) => (
            <Slider
              key={r.key}
              label={r.label}
              value={p[r.key]}
              min={r.min}
              max={r.max}
              step={r.step}
              onChange={(v) => setP((o) => ({ ...o, [r.key]: v }))}
            />
          ))}
        </View>
        <Text style={[pg.codeLabel, { color: t.dim }]}>CODE</Text>
        <View style={[pg.card, { backgroundColor: t.card, padding: 16 }]}>
          <Text selectable style={[pg.code, { color: t.text }]}>
            {code}
          </Text>
        </View>
      </ScrollView>
      <Header onBack={back} title="Glass lab" />
    </View>
  );
}

const pg = StyleSheet.create({
  words: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: TOP + 58,
    alignItems: 'center',
  },
  big: {
    color: '#fff',
    fontSize: 64,
    fontWeight: '900',
    letterSpacing: 2,
    lineHeight: 70,
  },
  stripes: { flexDirection: 'row', marginTop: 14 },
  stripe: { width: 30, height: 56 },
  panel: { flex: 1 },
  presets: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  preset: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  presetText: { fontSize: 15, fontWeight: '600' },
  card: {
    marginHorizontal: 16,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  row: { paddingVertical: 8 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 15, fontWeight: '500' },
  value: { fontSize: 15, fontVariant: ['tabular-nums'] },
  hit: { height: 32, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  trackFill: { height: 4 },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    marginLeft: -11,
    borderRadius: 11,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
  codeLabel: { fontSize: 13, marginLeft: 32, marginTop: 22, marginBottom: 7 },
  code: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 13,
    lineHeight: 19,
  },
});
