/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { GlassMenu, type GlassMenuItem } from '@rajolabs/glass';
import { Bin, Heart, Layers, More, Play, Sliders } from '../icons';
import { TOP, useTheme } from '../ui';
import { dune } from '../photos';
import { ALBUMS, GENRES, type Album, type Playlist } from './data';

/** "1 song", "3 songs". */
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Room under the last row for the mini player and the tab bar. */
export const FOOT = 200;

function Title({ text, sub }: { text: string; sub?: string }) {
  const { t } = useTheme();
  return (
    <View style={pg.titleWrap}>
      {sub ? <Text style={[pg.sub, { color: t.dim }]}>{sub}</Text> : null}
      <Text style={[pg.title, { color: t.text }]}>{text}</Text>
    </View>
  );
}

function Section({ text }: { text: string }) {
  const { t } = useTheme();
  return <Text style={[pg.section, { color: t.text }]}>{text}</Text>;
}

/** A dark shade rising from the bottom of a picture, so white text on it
 * reads whatever the picture is. */
function Shade() {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.35" stopColor="#000" stopOpacity="0" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.62" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  );
}

/** A tap plays it, holding it opens its menu. */
function Cover({
  album,
  size,
  menu,
  onPress,
}: {
  album: Album;
  size: number;
  menu: GlassMenuItem[];
  onPress: () => void;
}) {
  const { t } = useTheme();
  return (
    <GlassMenu
      items={menu}
      opens="longPress"
      onPress={onPress}
      dark={t.dark}
      accessibilityLabel={`${album.title} by ${album.artist}`}
      style={{ width: size }}
    >
      <Image
        source={album.cover}
        style={[pg.cover, { width: size, height: size }]}
      />
      <Text style={[pg.coverTitle, { color: t.text }]} numberOfLines={1}>
        {album.title}
      </Text>
      <Text style={[pg.coverArtist, { color: t.dim }]} numberOfLines={1}>
        {album.artist}
      </Text>
    </GlassMenu>
  );
}

export function ListenPage({
  play,
  menu,
  picks,
}: {
  /** Goes up by one with every refresh, which brings other songs. */
  picks: number;
  play: (a: Album) => void;
  menu: (a: Album) => GlassMenuItem[];
}) {
  const { width } = useWindowDimensions();
  const half = (width - 20 * 2 - 14) / 2;
  const from = (picks * 3) % ALBUMS.length;
  const albums = [...ALBUMS.slice(from), ...ALBUMS.slice(0, from)];
  const top = albums[0]!;
  return (
    <ScrollView contentContainerStyle={pg.content}>
      <Title text="Listen" sub="Good evening" />
      {/* One large pick, the cover filling the card. */}
      <Pressable
        onPress={() => play(top)}
        style={({ pressed }) => [pg.hero, pressed && pg.pressed]}
      >
        <Image
          source={from ? top.cover : dune}
          style={pg.heroImage}
          resizeMode="cover"
        />
        <Shade />
        <View style={pg.heroText}>
          <Text style={pg.heroKicker}>NEW FROM {top.artist.toUpperCase()}</Text>
          <Text style={pg.heroTitle}>{top.title}</Text>
        </View>
      </Pressable>

      <Section text="Played lately" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={pg.shelf}
      >
        {albums.slice(1, 7).map((a) => (
          <Cover
            key={a.id}
            album={a}
            size={148}
            menu={menu(a)}
            onPress={() => play(a)}
          />
        ))}
      </ScrollView>

      <Section text="Picked for you" />
      <View style={pg.grid}>
        {[...albums].reverse().map((a) => (
          <Cover
            key={a.id}
            album={a}
            size={half}
            menu={menu(a)}
            onPress={() => play(a)}
          />
        ))}
      </View>
    </ScrollView>
  );
}

export function LibraryPage({
  play,
  remove,
  arrange,
  lists,
}: {
  play: (a: Album) => void;
  remove: (p: Playlist) => void;
  arrange: (lists: Playlist[]) => void;
  lists: Playlist[];
}) {
  const { t } = useTheme();
  const menu = (p: Playlist, i: number): GlassMenuItem[] => [
    {
      label: 'Play',
      icon: (c) => <Play color={c} size={20} />,
      onPress: () => play(ALBUMS[i % ALBUMS.length]!),
    },
    {
      label: 'Move to top',
      icon: (c) => <Layers color={c} size={22} />,
      disabled: i === 0,
      onPress: () => arrange([p, ...lists.filter((x) => x.id !== p.id)]),
    },
    {
      label: 'Sort all',
      line: true,
      icon: (c) => <Sliders color={c} size={22} />,
      items: [
        {
          label: 'By name',
          onPress: () =>
            arrange([...lists].sort((a, b) => a.name.localeCompare(b.name))),
        },
        {
          label: 'Longest first',
          onPress: () => arrange([...lists].sort((a, b) => b.count - a.count)),
        },
        {
          label: 'Shortest first',
          onPress: () => arrange([...lists].sort((a, b) => a.count - b.count)),
        },
      ],
    },
    {
      label: 'Delete',
      line: true,
      icon: (c) => <Bin color={c} size={22} />,
      destructive: true,
      onPress: () => remove(p),
    },
  ];
  return (
    <ScrollView contentContainerStyle={pg.content}>
      <Title text="Library" sub={count(lists.length, 'playlist')} />
      {lists.map((p, i) => (
        <GlassMenu
          key={p.id}
          items={menu(p, i)}
          opens="longPress"
          onPress={() => play(ALBUMS[i % ALBUMS.length]!)}
          dark={t.dark}
          accessibilityLabel={p.name}
          style={pg.listRow}
        >
          <Image source={p.cover} style={pg.listCover} />
          <View style={[pg.listBody, { borderColor: t.line }]}>
            <View style={pg.flex}>
              <Text style={[pg.listName, { color: t.text }]}>{p.name}</Text>
              <Text style={[pg.listCount, { color: t.dim }]}>
                {count(p.count, 'song')}
              </Text>
            </View>
            <GlassMenu
              items={menu(p, i)}
              dark={t.dark}
              accessibilityLabel={`More for ${p.name}`}
              style={pg.more}
            >
              <More color={t.dim} size={22} />
            </GlassMenu>
          </View>
        </GlassMenu>
      ))}
      {lists.length === 0 ? (
        <Text style={[pg.empty, { color: t.dim }]}>No playlists left.</Text>
      ) : null}
    </ScrollView>
  );
}

/** Room above a list under a fixed header, where it fades out. */
const EDGE = 28;

export function SearchPage({
  top,
  query,
  lists,
  play,
}: {
  top?: number;
  query: string;
  lists: Playlist[];
  play: (a: Album) => void;
}) {
  const { width } = useWindowDimensions();
  const { t } = useTheme();
  const half = (width - 20 * 2 - 14) / 2;
  const words = query.trim().toLowerCase();
  const has = (s: string) => s.toLowerCase().includes(words);
  const found = words
    ? [
        ...ALBUMS.filter((a) => has(a.title) || has(a.artist)).map((a) => ({
          key: a.id,
          name: a.title,
          about: `Song by ${a.artist}`,
          cover: a.cover,
          album: a,
        })),
        ...lists
          .filter((p) => has(p.name))
          .map((p) => ({
            key: p.id,
            name: p.name,
            about: `Playlist, ${count(p.count, 'song')}`,
            cover: p.cover,
            album: ALBUMS.find((a) => a.cover === p.cover) ?? ALBUMS[0]!,
          })),
      ]
    : null;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      // Under a fixed header the list starts below it, so nothing scrolls
      // behind the search field.
      style={top != null && { marginTop: top - EDGE }}
      contentContainerStyle={[pg.content, top != null && { paddingTop: EDGE }]}
    >
      {found?.map((f) => (
        <Pressable
          key={f.key}
          onPress={() => play(f.album)}
          style={({ pressed }) => [pg.listRow, pressed && pg.pressed]}
          accessibilityRole="button"
        >
          <Image source={f.cover} style={pg.listCover} />
          <View style={[pg.listBody, { borderColor: t.line }]}>
            <View style={pg.flex}>
              <Text style={[pg.listName, { color: t.text }]}>{f.name}</Text>
              <Text style={[pg.listCount, { color: t.dim }]}>{f.about}</Text>
            </View>
          </View>
        </Pressable>
      ))}
      {found?.length === 0 ? (
        <Text style={[pg.nothing, { color: t.dim }]}>
          Nothing found for “{query.trim()}”
        </Text>
      ) : null}
      {found ? null : <Section text="Browse" />}
      <View style={[pg.grid, found && pg.away]}>
        {GENRES.map((name, i) => (
          <Pressable
            key={name}
            onPress={() => play(ALBUMS[(i * 3 + 6) % ALBUMS.length]!)}
            style={({ pressed }) => [
              pg.genre,
              { width: half },
              pressed && pg.pressed,
            ]}
            accessibilityRole="button"
          >
            <Image
              source={ALBUMS[(i * 3 + 6) % ALBUMS.length]!.cover}
              style={pg.genreArt}
            />
            <Shade />
            <Text style={pg.genreName}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

/** Live stations: one on air now, then one for every mood. */
export function RadioPage({ play }: { play: (a: Album) => void }) {
  const { t } = useTheme();
  const live = ALBUMS[2]!;
  return (
    <ScrollView contentContainerStyle={pg.content}>
      <Title text="Radio" sub="Stations for every mood" />
      <Pressable
        onPress={() => play(live)}
        style={({ pressed }) => [pg.hero, pressed && pg.pressed]}
      >
        <Image source={live.cover} style={pg.heroImage} resizeMode="cover" />
        <Shade />
        <View style={pg.heroText}>
          <View style={pg.onAir}>
            <View style={pg.onAirDot} />
            <Text style={pg.onAirText}>ON AIR</Text>
          </View>
          <Text style={pg.heroTitle}>{live.artist} Radio</Text>
          <Text style={pg.heroNote}>Songs like {live.title}, all night</Text>
        </View>
      </Pressable>

      <Section text="Stations" />
      {GENRES.map((name, i) => {
        const seed = ALBUMS[(i + 3) % ALBUMS.length]!;
        return (
          <Pressable
            key={name}
            onPress={() => play(seed)}
            style={({ pressed }) => [pg.listRow, pressed && pg.pressed]}
          >
            <Image source={seed.cover} style={pg.listCover} />
            <View style={[pg.listBody, { borderColor: t.line }]}>
              <View style={pg.flex}>
                <Text style={[pg.listName, { color: t.text }]}>
                  {name} Radio
                </Text>
                <Text style={[pg.listCount, { color: t.dim }]}>
                  Starts with {seed.artist}
                </Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function LikedPage({
  liked,
  play,
}: {
  liked: Record<string, boolean>;
  play: (a: Album) => void;
}) {
  const { t } = useTheme();
  const songs = ALBUMS.filter((a) => liked[a.id]);
  return (
    <ScrollView contentContainerStyle={pg.content}>
      <Title text="Liked" sub={count(songs.length, 'song')} />
      {songs.map((a) => (
        <Pressable
          key={a.id}
          onPress={() => play(a)}
          style={({ pressed }) => [pg.listRow, pressed && pg.pressed]}
        >
          <Image source={a.cover} style={pg.listCover} />
          <View style={[pg.listBody, { borderColor: t.line }]}>
            <View style={pg.flex}>
              <Text style={[pg.listName, { color: t.text }]}>{a.title}</Text>
              <Text style={[pg.listCount, { color: t.dim }]}>{a.artist}</Text>
            </View>
          </View>
        </Pressable>
      ))}
      {songs.length === 0 ? (
        <View style={pg.emptyWrap}>
          <View style={[pg.emptyBadge, { backgroundColor: t.accent + '22' }]}>
            <Heart color={t.accent} size={34} />
          </View>
          <Text style={[pg.emptyTitle, { color: t.text }]}>
            Nothing liked yet
          </Text>
          <Text style={[pg.empty, { color: t.dim }]}>
            Tap the heart on Now Playing and the song waits for you here.
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const pg = StyleSheet.create({
  content: { paddingTop: TOP + 56, paddingBottom: FOOT },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  titleWrap: { marginHorizontal: 20, marginBottom: 16 },
  sub: { fontSize: 15, fontWeight: '600', marginBottom: 2 },
  title: { fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  section: {
    fontSize: 21,
    fontWeight: '700',
    marginHorizontal: 20,
    marginTop: 26,
    marginBottom: 12,
  },
  hero: {
    marginHorizontal: 20,
    height: 230,
    borderRadius: 26,
    overflow: 'hidden',
  },
  heroImage: { position: 'absolute', width: '100%', height: '100%' },
  heroText: { position: 'absolute', left: 20, bottom: 18 },
  heroKicker: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  heroTitle: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  shelf: { paddingHorizontal: 20, gap: 14 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: 20,
    gap: 14,
  },
  cover: { borderRadius: 14 },
  coverTitle: { fontSize: 15, fontWeight: '600', marginTop: 8 },
  coverArtist: { fontSize: 14, marginTop: 1 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20 },
  nothing: { textAlign: 'center', fontSize: 15, marginTop: 48 },
  away: { display: 'none' },
  listCover: { width: 60, height: 60, borderRadius: 10, marginVertical: 7 },
  listBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 14,
    paddingRight: 16,
    alignSelf: 'stretch',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listName: { fontSize: 17, fontWeight: '600' },
  listCount: { fontSize: 14, marginTop: 2 },
  more: { padding: 6 },
  empty: { textAlign: 'center', fontSize: 15, lineHeight: 21, maxWidth: 260 },
  emptyWrap: { alignItems: 'center', marginTop: 90 },
  emptyBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  emptyTitle: { fontSize: 20, fontWeight: '700', marginBottom: 6 },
  onAir: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  onAirDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#FF4D4D',
    marginRight: 6,
  },
  onAirText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroNote: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginTop: 2 },
  genre: { height: 104, borderRadius: 18, overflow: 'hidden' },
  genreName: {
    position: 'absolute',
    left: 14,
    bottom: 12,
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  genreArt: { width: '100%', height: '100%' },
});
