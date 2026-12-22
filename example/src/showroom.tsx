/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useState, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import {
  GlassButton,
  GlassFade,
  GlassMenu,
  GlassSegments,
  GlassSlider,
  GlassSource,
  GlassTabBar,
  GlassToggle,
  GlassView,
  type GlassMenuItem,
} from '@rajolabs/glass';
import {
  Antenna,
  Chevron,
  Disc,
  Heart,
  Layers,
  Moon,
  Next,
  Pause,
  Photo,
  Play,
  Prev,
  Search,
  Shelf,
  Sun,
  Undo,
} from './icons';
import { Drops } from './drops';
import { ALBUMS } from './music/data';
import { PHOTOS, beach, dune, leaf, mountains } from './photos';
import { TOP, useTheme } from './ui';

const SIDE = 16;
const STAGE = 200;

/** One piece of the library, live, with its variations under it. */
function Box({
  title,
  use,
  code,
  names,
  notes,
  picture,
  children,
}: {
  title: string;
  /** What it is for, in a few words. */
  use: string;
  /** What to import to get it, or that for each choice. */
  code: string | string[];
  names: string[];
  /** One line on what each choice shows, under the choices. */
  notes: string[];
  picture: ImageSourcePropType;
  /** Draws the piece. `source` is the name of the picture behind it. */
  children: (choice: number, source: string) => ReactNode;
}) {
  const { t } = useTheme();
  const [choice, setChoice] = useState(0);
  const source = `box-${title}`;
  return (
    <View style={[st.box, { backgroundColor: t.card }]}>
      <View style={st.stage}>
        <GlassSource name={source} style={StyleSheet.absoluteFill}>
          <Image source={picture} style={st.picture} />
        </GlassSource>
        {children(choice, source)}
      </View>
      <View>
        <GlassSource name={`${source}-card`} style={StyleSheet.absoluteFill}>
          <View style={[st.fill, { backgroundColor: t.card }]} />
        </GlassSource>
        <View style={st.caption}>
          <Text style={[st.title, { color: t.text }]}>{title}</Text>
          <Text style={[st.code, { color: t.dim }]}>
            {typeof code === 'string' ? code : code[choice]}
          </Text>
        </View>
        <Text style={[st.use, { color: t.dim }]}>{use}</Text>
        <GlassSegments
          options={names}
          selected={choice}
          onChange={setChoice}
          source={`${source}-card`}
          dark={t.dark}
          style={st.choices}
        />
        <Text style={[st.note, { color: t.dim }]}>{notes[choice]}</Text>
      </View>
    </View>
  );
}

const tab = (label: string, Icon: typeof Disc) => ({
  label,
  icon: (c: string) => <Icon color={c} size={24} />,
});
const plain = (label: string, Icon: typeof Disc) => ({
  label,
  icon: (c: string, on: boolean) => (
    <Icon color={c} size={26} width={on ? 2.8 : 1.8} />
  ),
});
const THREE = [
  tab('Listen', Disc),
  tab('Library', Shelf),
  tab('Search', Search),
];
const FIVE = [
  tab('Listen', Disc),
  tab('Radio', Antenna),
  tab('Library', Shelf),
  tab('Liked', Heart),
  tab('Search', Search),
];
const ICONS = [
  plain('Listen', Disc),
  plain('Library', Shelf),
  plain('Liked', Heart),
  plain('Search', Search),
];

function Bars({ choice, source }: { choice: number; source: string }) {
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState(1);
  const tabs = [FIVE, THREE, ICONS][choice]!;
  return (
    <GlassTabBar
      key={choice}
      source={source}
      tabs={tabs}
      selected={Math.min(selected, tabs.length - 1)}
      onChange={setSelected}
      pill={choice !== 2}
      labels={choice !== 2}
      // Wide tabs keep room at the ends for the lens to lift.
      tabWidth={Math.min(98, (width - SIDE * 2 - 64) / tabs.length)}
      style={st.bar}
    />
  );
}

function Menus({
  choice,
  source,
  picture,
  setPicture,
}: {
  choice: number;
  source: string;
  picture: number;
  setPicture: (i: number) => void;
}) {
  const { t } = useTheme();
  const step = (by: number) =>
    setPicture((picture + by + PHOTOS.length) % PHOTOS.length);
  const pictures: GlassMenuItem[] = PHOTOS.slice(0, 4).map((a, i) => ({
    label: a.title,
    checked: i === picture,
    onPress: () => setPicture(i),
  }));
  const short: GlassMenuItem[] = [
    {
      label: 'Back',
      icon: (c) => <Prev color={c} size={22} />,
      small: true,
      onPress: () => step(-1),
    },
    {
      label: 'Next',
      icon: (c) => <Next color={c} size={22} />,
      small: true,
      onPress: () => step(1),
    },
    {
      label: 'Reset',
      icon: (c) => <Undo color={c} size={22} />,
      small: true,
      onPress: () => setPicture(2),
    },
    ...pictures.map((p, i) => (i ? p : { ...p, line: true })),
  ];
  const long: GlassMenuItem[] = [
    {
      label: 'Next picture',
      icon: (c) => <Photo color={c} size={22} />,
      onPress: () => step(1),
    },
    {
      label: 'Choose a picture',
      icon: (c) => <Layers color={c} size={22} />,
      items: pictures,
    },
    {
      label: 'Start over',
      icon: (c) => <Undo color={c} size={22} />,
      line: true,
      destructive: true,
      onPress: () => setPicture(2),
    },
  ];
  return (
    <GlassMenu
      key={choice}
      source="page"
      dark={t.dark}
      opens={choice === 1 ? 'longPress' : 'press'}
      items={choice === 2 ? long : short}
      accessibilityLabel="Open the menu"
    >
      <GlassView
        source={source}
        style={st.trigger}
        tint="rgba(20,20,22,0.45)"
        frost={6}
        interactive={false}
      >
        <Text style={st.triggerText}>
          {['Tap me', 'Hold me', 'Tap, then choose'][choice]}
        </Text>
      </GlassView>
    </GlassMenu>
  );
}

function Buttons({ choice, source }: { choice: number; source: string }) {
  const { t } = useTheme();
  const [on, setOn] = useState(false);
  const Icon = on ? Pause : Play;
  return (
    <GlassButton
      key={choice}
      source={source}
      dark
      size={choice === 0 ? 72 : 54}
      label={choice === 0 ? undefined : on ? 'Pause' : 'Play'}
      color={choice === 2 ? t.accent : undefined}
      icon={(c) => <Icon color={c} size={choice === 0 ? 30 : 20} />}
      accessibilityLabel={on ? 'Pause' : 'Play'}
      onPress={() => setOn(!on)}
    />
  );
}

function Controls({ choice }: { choice: number }) {
  const { width } = useWindowDimensions();
  const { t } = useTheme();
  const [on, setOn] = useState(true);
  const [value, setValue] = useState(0.6);
  return (
    <View style={[st.panel, { backgroundColor: t.card }]}>
      {choice !== 1 && (
        <GlassToggle
          value={on}
          onChange={setOn}
          color={t.accent}
          dark={t.dark}
        />
      )}
      {choice !== 0 && (
        <GlassSlider
          width={width - SIDE * 2 - 112}
          value={value}
          onChange={setValue}
          color={t.accent}
          dark={t.dark}
        />
      )}
    </View>
  );
}

function Fades({ choice, source }: { choice: number; source: string }) {
  const { t } = useTheme();
  const edge = choice === 1 ? 'bottom' : 'top';
  return (
    <GlassFade
      key={edge}
      source={source}
      edge={edge}
      blur={26}
      color={
        choice === 2
          ? t.dark
            ? 'rgba(0,0,0,0.75)'
            : 'rgba(255,255,255,0.85)'
          : undefined
      }
      style={[st.fade, edge === 'top' ? { top: 0 } : { bottom: 0 }]}
    />
  );
}

function Liquid({ choice, source }: { choice: number; source: string }) {
  const { width } = useWindowDimensions();
  return (
    <Drops
      count={[2, 3, 5][choice]!}
      radius={[40, 34, 26][choice]!}
      width={width - SIDE * 2}
      height={STAGE}
      source={source}
    />
  );
}

function Surface({ choice, source }: { choice: number; source: string }) {
  return (
    <GlassView
      source={source}
      style={st.surface}
      cornerRadius={36}
      refraction={1.5}
      frost={[0, 14, 6][choice]}
      tint={
        [
          'rgba(255,255,255,0.03)',
          'rgba(255,255,255,0.2)',
          'rgba(255,154,60,0.5)',
        ][choice]
      }
    >
      <Image source={ALBUMS[0]!.cover} style={st.art} />
      <View>
        <Text style={st.song}>Low Sun</Text>
        <Text style={st.artist}>Harbour Lights</Text>
      </View>
    </GlassView>
  );
}

/**
 * The first screen: every piece of the library in a box of its own, live,
 * with three ways to have it. Nothing opens another page except the two
 * rows at the end.
 */
export function Showroom({
  openApp,
  openBank,
  openChat,
  openLab,
}: {
  openApp: () => void;
  openBank: () => void;
  openChat: () => void;
  openLab: () => void;
}) {
  const { t, toggle } = useTheme();
  const [picture, setPicture] = useState(2);
  const Mode = t.dark ? Sun : Moon;
  return (
    <View style={[st.root, { backgroundColor: t.bg }]}>
      <GlassSource name="page" style={StyleSheet.absoluteFill}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]} />
        <ScrollView contentContainerStyle={st.content}>
          <Text style={[st.name, { color: t.text }]}>Rajo Glass</Text>
          <Text style={[st.hint, { color: t.dim }]}>
            Press, hold and drag anything.
          </Text>

          <Box
            title="Tab bar"
            use="Move between the main screens"
            code="GlassTabBar"
            names={['Five', 'Three', 'Icons']}
            notes={[
              'Five tabs, the most a bar should hold.',
              'Three tabs. A glass pill sits under the one you are on.',
              'Icons only, no pill. The chosen icon turns bold.',
            ]}
            picture={beach}
          >
            {(choice, source) => <Bars choice={choice} source={source} />}
          </Box>
          <Box
            title="Menu"
            use="More actions for a photo, a song, a message"
            code="GlassMenu"
            names={['Tap', 'Hold', 'Submenu']}
            notes={[
              'Opens with a tap.',
              'Opens when you press and hold.',
              'One row opens a second list inside the menu.',
            ]}
            picture={PHOTOS[picture]!.image}
          >
            {(choice, source) => (
              <Menus
                choice={choice}
                source={source}
                picture={picture}
                setPicture={setPicture}
              />
            )}
          </Box>
          <Box
            title="Button"
            use="One action that floats over content"
            code="GlassButton"
            names={['Round', 'Text', 'Filled']}
            notes={[
              'A round button with an icon only.',
              'An icon with a word next to it.',
              'Coloured glass for the main action.',
            ]}
            picture={leaf}
          >
            {(choice, source) => <Buttons choice={choice} source={source} />}
          </Box>
          <Box
            title="Controls"
            use="Settings, volume, brightness"
            code={['GlassToggle', 'GlassSlider', 'Toggle + Slider']}
            names={['Switch', 'Slider', 'Both']}
            notes={[
              'On or off. Drag the knob or tap it.',
              'Pick a level. Drag the knob.',
              'Both together, the way a settings row looks.',
            ]}
            picture={mountains}
          >
            {(choice) => <Controls choice={choice} />}
          </Box>
          <Box
            title="Progressive blur"
            use="Keeps headers readable while content scrolls"
            code="GlassFade"
            names={['Top', 'Bottom', 'Colour']}
            notes={[
              'Blur that fades in towards the top edge.',
              'The same, at the bottom edge.',
              'Blur with a colour wash, for text on top.',
            ]}
            picture={leaf}
          >
            {(choice, source) => <Fades choice={choice} source={source} />}
          </Box>
          <Box
            title="Drops"
            use="Buttons that join and split. Drag them."
            code="GlassContainer"
            names={['Two', 'Three', 'Five']}
            notes={[
              'Two drops. Pull them together and they merge.',
              'Three drops.',
              'Five small drops.',
            ]}
            picture={beach}
          >
            {(choice, source) => <Liquid choice={choice} source={source} />}
          </Box>
          <Box
            title="Panel"
            use="Cards, players and headers"
            code="GlassView"
            names={['Clear', 'Frosted', 'Tinted']}
            notes={[
              'Clear glass. You see the picture through it.',
              'Frosted glass. Easier to read text on.',
              'Glass with a colour in it.',
            ]}
            picture={dune}
          >
            {(choice, source) => <Surface choice={choice} source={source} />}
          </Box>

          <View style={[st.box, { backgroundColor: t.card }]}>
            <Link
              title="In a real app"
              detail="A music player made with all of it"
              onPress={openApp}
            />
            <View style={[st.rule, { backgroundColor: t.line }]} />
            <Link
              title="In a bank app"
              detail="A card that melts into the camera"
              onPress={openBank}
            />
            <View style={[st.rule, { backgroundColor: t.line }]} />
            <Link
              title="In a chat"
              detail="A message that drips off the typing bar"
              onPress={openChat}
            />
            <View style={[st.rule, { backgroundColor: t.line }]} />
            <Link
              title="Glass lab"
              detail="Every setting on a slider"
              onPress={openLab}
            />
          </View>
        </ScrollView>
      </GlassSource>
      <GlassFade
        source="page"
        style={st.top}
        blur={18}
        color={t.dark ? 'rgba(0,0,0,0.55)' : 'rgba(242,242,247,0.6)'}
      />
      <GlassButton
        source="page"
        size={44}
        dark={t.dark}
        icon={(c) => <Mode color={c} size={22} />}
        accessibilityLabel={t.dark ? 'Light mode' : 'Dark mode'}
        hitSlop={6}
        onPress={toggle}
        style={st.mode}
      />
    </View>
  );
}

function Link({
  title,
  detail,
  onPress,
}: {
  title: string;
  detail: string;
  onPress: () => void;
}) {
  const { t } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [st.link, pressed && st.pressed]}
      accessibilityRole="button"
    >
      <View style={st.linkText}>
        <Text style={[st.title, { color: t.text }]}>{title}</Text>
        <Text style={[st.detail, { color: t.dim }]}>{detail}</Text>
      </View>
      <Chevron color={t.dim} size={20} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingTop: TOP + 18, paddingBottom: 48 },
  name: { fontSize: 34, fontWeight: '700', marginHorizontal: 20 },
  hint: { fontSize: 16, marginHorizontal: 20, marginTop: 4, marginBottom: 22 },
  box: {
    marginHorizontal: SIDE,
    marginBottom: 18,
    borderRadius: 28,
    overflow: 'hidden',
  },
  stage: {
    height: STAGE,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  picture: { width: '100%', height: '100%', resizeMode: 'cover' },
  caption: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  use: {
    fontSize: 14,
    marginHorizontal: 18,
    marginTop: 2,
    marginBottom: 12,
  },
  title: { fontSize: 17, fontWeight: '600' },
  code: { fontSize: 13, fontFamily: 'monospace' },
  fill: { flex: 1 },
  choices: { marginHorizontal: 14, marginTop: 2 },
  note: {
    fontSize: 13,
    marginHorizontal: 18,
    marginTop: 10,
    marginBottom: 18,
    minHeight: 34,
  },
  bar: { bottom: (STAGE - 64) / 2 },
  trigger: { height: 54, paddingHorizontal: 26, justifyContent: 'center' },
  triggerText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  panel: { padding: 24, borderRadius: 28, alignItems: 'center', gap: 20 },
  fade: { position: 'absolute', left: 0, right: 0, height: 130 },
  surface: {
    width: 270,
    height: 104,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
  },
  art: { width: 64, height: 64, borderRadius: 16 },
  song: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  artist: { color: 'rgba(255,255,255,0.8)', fontSize: 15, marginTop: 2 },
  top: { position: 'absolute', left: 0, right: 0, top: 0, height: TOP + 16 },
  mode: { position: 'absolute', right: 16, top: TOP },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  linkText: { flex: 1 },
  detail: { fontSize: 14, marginTop: 2 },
  pressed: { opacity: 0.6 },
  rule: { height: StyleSheet.hairlineWidth, marginLeft: 18 },
});
