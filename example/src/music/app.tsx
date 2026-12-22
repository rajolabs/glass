/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  BackHandler,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  GlassButton,
  GlassFade,
  GlassMenu,
  GlassRefresh,
  GlassSource,
  GlassTabBar,
  GlassView,
  type GlassMenuItem,
} from '@rajolabs/glass';
import {
  Antenna,
  Back,
  Disc,
  Drops as DropsIcon,
  Heart,
  HeartFull,
  Layers,
  Moon,
  Next,
  Pause,
  Play,
  Search,
  Share as ShareIcon,
  Shelf,
  Sliders,
  Sun,
  Tabs as TabsIcon,
} from '../icons';
import { PlaygroundScreen } from '../playground';
import { TOP, ThemeContext, themes, under, useSlide, useTheme } from '../ui';
import { useToast } from './toast';
import { ALBUMS, PLAYLISTS, type Album, type Playlist } from './data';
import {
  LibraryPage,
  LikedPage,
  ListenPage,
  RadioPage,
  SearchPage,
} from './pages';
import { Player } from './player';

type PageKey = 'listen' | 'radio' | 'library' | 'liked' | 'search';
const makeTab = (key: PageKey, label: string, Icon: typeof Disc) => ({
  key,
  label,
  icon: (c: string) => <Icon color={c} size={24} />,
  // With no pill to mark it, the chosen tab's icon turns bold.
  bold: (c: string, on: boolean) => (
    <Icon color={c} size={26} width={on ? 2.8 : 1.8} />
  ),
});
// The same bar with three tabs (a big lens) or five (a small one).
const TABS = [
  makeTab('listen', 'Listen', Disc),
  makeTab('library', 'Library', Shelf),
  makeTab('search', 'Search', Search),
];
const FIVE = [
  makeTab('listen', 'Listen', Disc),
  makeTab('radio', 'Radio', Antenna),
  makeTab('library', 'Library', Shelf),
  makeTab('liked', 'Liked', Heart),
  makeTab('search', 'Search', Search),
];

/**
 * A page that is built the first time it is opened and then kept, so coming
 * back is instant and finds it scrolled where it was. Out of sight it does
 * not render at all.
 */
const Keep = memo(
  function KeepPage({ on, children }: { on: boolean; children: ReactNode }) {
    const seen = useRef(on);
    if (on) seen.current = true;
    if (!seen.current) return null;
    return (
      <View style={[StyleSheet.absoluteFill, !on && st.away]}>{children}</View>
    );
  },
  (was, now) => !was.on && !now.on
);

export function MusicApp({ leave }: { leave: () => void }) {
  const { t, toggle: flipTheme } = useTheme();
  const { width, height } = useWindowDimensions();
  // The tab bar turns at once; the page follows when the old one has faded.
  const [tab, setTab] = useState(0);
  const [shown, setShown] = useState({ tab: 0 });
  const [album, setAlbum] = useState<Album>(ALBUMS[0]!);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState('');
  const [volume, setVolume] = useState(0.7);
  const [lists, setLists] = useState<Playlist[]>(PLAYLISTS);
  const [asking, setAsking] = useState<Playlist | null>(null);
  const [opts, setOpts] = useState({
    five: false,
    pill: true,
  });

  // The song moves on while it plays and goes to the next at its end.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setAt((s) => s + 0.25), 250);
    return () => clearInterval(id);
  }, [playing]);
  const step = (d: number) => {
    const i = ALBUMS.findIndex((a) => a.id === album.id);
    setAlbum(ALBUMS[(i + d + ALBUMS.length) % ALBUMS.length]!);
    setAt(0);
  };
  useEffect(() => {
    if (at >= album.length) step(1);
  });

  const play = (a: Album) => {
    if (a.id !== album.id) {
      setAlbum(a);
      setAt(0);
    }
    setPlaying(true);
    openPlayer();
  };

  const { say, toast } = useToast();
  const like = (a: Album) => {
    say(liked[a.id] ? 'Removed from Liked' : 'Added to Liked');
    setLiked((l) => ({ ...l, [a.id]: !l[a.id] }));
  };
  /** What can be done with a song, wherever it is shown. */
  const songMenu = (a: Album): GlassMenuItem[] => [
    {
      label: liked[a.id] ? 'Liked' : 'Like',
      icon: (c) =>
        liked[a.id] ? (
          <HeartFull color={c} size={24} />
        ) : (
          <Heart color={c} size={24} />
        ),
      small: true,
      checked: liked[a.id] ?? false,
      onPress: () => like(a),
    },
    {
      label: 'Share',
      icon: (c) => <ShareIcon color={c} size={24} />,
      small: true,
      onPress: () => Share.share({ message: `${a.title} by ${a.artist}` }),
    },
    {
      label: 'Add to playlist',
      icon: (c) => <Layers color={c} size={22} />,
      line: true,
      disabled: lists.length === 0,
      items: lists.slice(0, 4).map((p) => ({
        label: p.name,
        onPress: () => {
          say(`Added to ${p.name}`);
          setLists((l) =>
            l.map((q) => (q.id === p.id ? { ...q, count: q.count + 1 } : q))
          );
        },
      })),
    },
  ];

  // Now playing rises from the bottom.
  const rise = useRef(new Animated.Value(1)).current;
  const [playerUp, setPlayerUp] = useState(false);
  // Up and still, the player covers everything and the app under it is not
  // drawn. On the move, each of the two is one flat picture, which is cheap
  // to slide however much glass is in it.
  const [still, setStill] = useState(false);
  const openPlayer = () => {
    setPlayerUp(true);
    Animated.spring(rise, {
      toValue: 0,
      stiffness: 300,
      damping: 32,
      useNativeDriver: true,
    }).start(({ finished }) => finished && setStill(true));
  };
  const closePlayer = () => {
    setStill(false);
    Animated.spring(rise, {
      toValue: 1,
      stiffness: 300,
      damping: 32,
      useNativeDriver: true,
    }).start(({ finished }) => finished && setPlayerUp(false));
  };

  const lab = useSlide();
  const [picks, setPicks] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const refresh = () => {
    setRefreshing(true);
    // Stands in for asking a server.
    setTimeout(() => {
      setPicks((n) => n + 1);
      setRefreshing(false);
    }, 1800);
  };

  // The question pops up from a little below and fades in.
  const ask = useRef(new Animated.Value(0)).current;
  const askFor = (p: Playlist) => {
    setAsking(p);
    ask.setValue(0);
    Animated.spring(ask, {
      toValue: 1,
      stiffness: 380,
      damping: 26,
      useNativeDriver: true,
    }).start();
  };
  const answer = (yes: boolean) => {
    const p = asking;
    Animated.spring(ask, {
      toValue: 0,
      stiffness: 520,
      damping: 40,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setAsking(null);
      if (yes && p) setLists((l) => l.filter((x) => x.id !== p.id));
    });
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (asking) answer(false);
      else if (lab.shown) lab.close();
      else if (playerUp) closePlayer();
      else return false;
      return true;
    });
    return () => sub.remove();
  });

  // Pages swap under a quick fade, never a cut: out, swap, back in.
  const pageFade = useRef(new Animated.Value(1)).current;
  const pickTab = (i: number) => {
    setTab(i);
    Animated.timing(pageFade, {
      toValue: 0,
      duration: 70,
      useNativeDriver: true,
    }).start(({ finished }) => {
      // Another tab was tapped meanwhile: that tap brings its own page.
      if (!finished) return;
      setShown({ tab: i });
    });
  };
  // Back in only once the new page is really up, or the old one would show
  // again for a frame. `shown` is a fresh object each time, so this also
  // runs when a quick change of mind leads back to the same page.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      Animated.timing(pageFade, {
        toValue: 1,
        duration: 140,
        useNativeDriver: true,
      }).start()
    );
    return () => cancelAnimationFrame(frame);
  }, [shown, pageFade]);

  // The top-right button: a few ways to see the glass, in a glass menu
  // that grows out of the button itself.
  const look: GlassMenuItem[] = [
    {
      label: t.dark ? 'Light mode' : 'Dark mode',
      icon: (c) =>
        t.dark ? <Sun color={c} size={22} /> : <Moon color={c} size={22} />,
      // The change starts from a still of the screen, so the menu has to be
      // gone by then. It takes 170 ms to close.
      onPress: () => setTimeout(flipTheme, 200),
    },
    {
      label: opts.five ? 'Three tabs' : 'Five tabs',
      icon: (c) => <TabsIcon color={c} size={22} />,
      onPress: () => {
        setTab(0);
        setShown({ tab: 0 });
        setOpts((o) => ({ ...o, five: !o.five }));
      },
    },
    {
      label: opts.pill ? 'Icons only' : 'Icons with a pill',
      icon: (c) => <Layers color={c} size={22} />,
      onPress: () => setOpts((o) => ({ ...o, pill: !o.pill })),
    },
    {
      label: 'Glass lab',
      line: true,
      icon: (c) => <Sliders color={c} size={22} />,
      onPress: lab.open,
    },
  ];

  const page = (opts.five ? FIVE : TABS)[shown.tab]!.key;
  const ink = t.dark ? '#FFFFFF' : '#000000';
  // Below the search title (48) and field (50), with room to breathe.
  const searchTop = TOP + 56 + 48 + 12 + 50 + 20;

  return (
    <View style={[st.root, { backgroundColor: t.bg }]}>
      <View {...under(playerUp ? { shown: true, still } : lab)}>
        <GlassRefresh
          refreshing={refreshing}
          onRefresh={refresh}
          dark={t.dark}
          enabled={page === 'listen'}
        >
          <GlassSource style={StyleSheet.absoluteFill}>
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]}
            />
            <Animated.View style={[st.flex, { opacity: pageFade }]}>
              <Keep on={page === 'listen'}>
                <ListenPage
                  picks={picks}
                  play={play}
                  menu={(a) => [
                    {
                      label: 'Play',
                      icon: (c) => <Play color={c} size={20} />,
                      onPress: () => play(a),
                    },
                    ...songMenu(a),
                  ]}
                />
              </Keep>
              <Keep on={page === 'radio'}>
                <RadioPage play={play} />
              </Keep>
              <Keep on={page === 'library'}>
                <LibraryPage
                  play={play}
                  remove={askFor}
                  arrange={setLists}
                  lists={lists}
                />
              </Keep>
              <Keep on={page === 'liked'}>
                <LikedPage liked={liked} play={play} />
              </Keep>
              <Keep on={page === 'search'}>
                <SearchPage
                  play={play}
                  top={searchTop}
                  query={query}
                  lists={lists}
                />
              </Keep>
            </Animated.View>
          </GlassSource>

          {/* Pages melt into a soft blur under the status bar and header. */}
          <GlassFade
            style={[
              st.fade,
              page === 'search'
                ? { top: searchTop - 28, height: 36 }
                : { height: TOP + 64 },
            ]}
            blur={20}
            color={t.dark ? 'rgba(0,0,0,0.55)' : 'rgba(242,242,247,0.6)'}
          />
          {/* And under the mini player and tab bar. */}
          <GlassFade
            edge="bottom"
            style={[st.fadeFoot, { height: 190 }]}
            blur={16}
            color={t.dark ? 'rgba(0,0,0,0.45)' : 'rgba(242,242,247,0.45)'}
          />

          <View style={st.header} pointerEvents="box-none">
            <GlassButton
              size={44}
              icon={(c) => <Back color={c} size={22} />}
              dark={t.dark}
              hitSlop={6}
              accessibilityLabel="Leave the music app"
              onPress={leave}
            />
            <GlassMenu
              dark={t.dark}
              items={look}
              accessibilityLabel="How it looks"
            >
              <GlassView
                style={st.lookButton}
                cornerRadius={22}
                tint={t.glass}
                interactive={false}
              >
                <DropsIcon color={t.text} size={24} />
              </GlassView>
            </GlassMenu>
          </View>

          {page === 'search' && (
            <View style={[st.searchWrap, { top: TOP + 56 }]}>
              <Text style={[st.searchTitle, { color: t.text }]}>Search</Text>
              <GlassView style={st.search} tint={t.glass} refraction={1}>
                <View style={st.searchRow}>
                  <Search color={t.dim} size={20} />
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    returnKeyType="search"
                    autoCorrect={false}
                    placeholder="Songs, artists, playlists"
                    placeholderTextColor={t.dim}
                    style={[st.searchInput, { color: t.text }]}
                  />
                </View>
              </GlassView>
            </View>
          )}

          {/* Mini player: glass over whatever scrolls beneath it. */}
          <GlassView
            style={[st.mini, { width: width - 32 }]}
            tint={t.dark ? 'rgba(18,18,18,0.40)' : 'rgba(255,255,255,0.62)'}
            refraction={1.2}
            frost={6}
            dispersion={0.4}
            elasticity={0.5}
          >
            <Pressable style={st.miniRow} onPress={openPlayer}>
              <Image source={album.cover} style={st.miniArt} />
              <View style={st.flex}>
                <Text style={[st.miniTitle, { color: ink }]} numberOfLines={1}>
                  {album.title}
                </Text>
                <Text
                  style={[st.miniArtist, { color: t.dim }]}
                  numberOfLines={1}
                >
                  {album.artist}
                </Text>
              </View>
              <Pressable
                hitSlop={10}
                style={st.miniBtn}
                onPress={() => setPlaying((p) => !p)}
              >
                {playing ? (
                  <Pause color={ink} size={24} />
                ) : (
                  <Play color={ink} size={24} />
                )}
              </Pressable>
              <Pressable
                hitSlop={10}
                style={st.miniBtn}
                onPress={() => step(1)}
              >
                <Next color={ink} size={24} />
              </Pressable>
            </Pressable>
          </GlassView>

          <GlassTabBar
            tabs={(opts.five ? FIVE : TABS).map((b) =>
              opts.pill ? b : { ...b, icon: b.bold }
            )}
            pill={opts.pill}
            labels={opts.pill}
            selected={tab}
            onChange={pickTab}
            accent={opts.pill ? t.accent : undefined}
            // Kept with the player bar above it, whatever scrolls behind.
            dark={t.dark}
          />
        </GlassRefresh>
      </View>

      {asking && (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[StyleSheet.absoluteFill, st.dim, { opacity: ask }]}
          />
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => answer(false)}
          />
          <Animated.View
            style={[
              st.ask,
              { width: width - 64, left: 32, top: height * 0.32 },
              {
                opacity: ask.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    translateY: ask.interpolate({
                      inputRange: [0, 1],
                      outputRange: [36, 0],
                    }),
                  },
                  {
                    scale: ask.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.94, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <GlassView
              style={StyleSheet.absoluteFill}
              cornerRadius={34}
              tint={t.dark ? 'rgba(24,24,26,0.55)' : 'rgba(250,250,250,0.62)'}
              frost={t.dark ? 10 : 16}
              refraction={2}
              edge={20}
              dispersion={0.3}
              elasticity={0.3}
            />
            <Image source={asking.cover} style={st.askArt} />
            <Text
              style={[st.askTitle, { color: ink }]}
            >{`Delete "${asking.name}"?`}</Text>
            <Text style={[st.askBody, { color: ink }]}>
              {`Its ${asking.count} songs stay in your library.`}
            </Text>
            <Pressable
              onPress={() => answer(true)}
              style={[st.pill, { backgroundColor: '#E5484D' }]}
            >
              <Text style={[st.pillText, { color: '#FFFFFF' }]}>
                Delete playlist
              </Text>
            </Pressable>
            <Pressable
              onPress={() => answer(false)}
              style={[
                st.pill,
                {
                  backgroundColor: t.dark
                    ? 'rgba(255,255,255,0.14)'
                    : 'rgba(0,0,0,0.07)',
                },
              ]}
            >
              <Text style={[st.pillText, { color: ink }]}>Keep it</Text>
            </Pressable>
          </Animated.View>
        </View>
      )}

      {playerUp && (
        <Animated.View
          renderToHardwareTextureAndroid={!still}
          style={[
            StyleSheet.absoluteFill,
            {
              transform: [
                {
                  translateY: rise.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, height],
                  }),
                },
              ],
            },
          ]}
        >
          <Player
            album={album}
            playing={playing}
            toggle={() => setPlaying((p) => !p)}
            at={at}
            seek={setAt}
            change={step}
            liked={!!liked[album.id]}
            like={() => like(album)}
            menu={songMenu(album)}
            volume={volume}
            setVolume={setVolume}
            pull={(dy) => {
              setStill(false);
              rise.setValue(Math.max(0, dy) / height);
            }}
            letGo={(away) => (away ? closePlayer() : openPlayer())}
            close={closePlayer}
          />
        </Animated.View>
      )}

      {lab.shown && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            st.page,
            {
              backgroundColor: t.bg,
              transform: [
                {
                  translateX: lab.v.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, width],
                  }),
                },
              ],
            },
          ]}
        >
          <PlaygroundScreen back={lab.close} />
        </Animated.View>
      )}

      {/* Always dark over the player, which is dark too. */}
      <ThemeContext.Provider
        value={
          playerUp
            ? { t: themes.dark, toggle: flipTheme }
            : { t, toggle: flipTheme }
        }
      >
        {toast}
      </ThemeContext.Provider>
    </View>
  );
}

const st = StyleSheet.create({
  lookButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  away: { display: 'none' },
  root: { flex: 1 },
  fade: { position: 'absolute', left: 0, right: 0, top: 0 },
  fadeFoot: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  flex: { flex: 1 },
  header: {
    position: 'absolute',
    top: TOP,
    left: 16,
    right: 16,
    height: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  searchWrap: { position: 'absolute', left: 20, right: 20 },
  searchTitle: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  search: { height: 50 },
  searchRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 17, padding: 0 },
  mini: { position: 'absolute', left: 16, bottom: 30 + 64 + 12, height: 64 },
  miniRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 8,
  },
  miniArt: { width: 44, height: 44, borderRadius: 22, marginRight: 12 },
  miniTitle: { fontSize: 15, fontWeight: '700' },
  miniArtist: { fontSize: 13, marginTop: 1 },
  miniBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { backgroundColor: 'rgba(0,0,0,0.3)' },
  ask: { position: 'absolute', alignItems: 'center', padding: 22 },
  askArt: { width: 72, height: 72, borderRadius: 14, marginBottom: 14 },
  askTitle: { fontSize: 19, fontWeight: '800', textAlign: 'center' },
  askBody: {
    fontSize: 15,
    opacity: 0.7,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  pill: {
    alignSelf: 'stretch',
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  pillText: { fontSize: 17, fontWeight: '700' },
  page: { elevation: 12 },
});
