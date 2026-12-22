/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  I18nManager,
  PanResponder,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  type HostInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import NativeGlassView from './specs/RajoGlassViewNativeComponent';

export type GlassMenuItem = {
  label: string;
  /** Draws the icon in the colour given. */
  icon?: (color: string) => ReactNode;
  onPress?: () => void;
  /** Red, for things that cannot be taken back. */
  destructive?: boolean;
  disabled?: boolean;
  /** Starts a new group: draws a thin line above this item. */
  line?: boolean;
  /** Marks the one that is chosen now, with a tick on a full-size item. Set it to `false` on the
   * others, so screen readers know they can be chosen too. */
  checked?: boolean;
  /** Half the size, with its name under the icon. Small items that follow
   * each other share one row, up to four. */
  small?: boolean;
  /** A second list, opened inside the same glass. */
  items?: GlassMenuItem[];
};

export type GlassMenuProps = {
  items: GlassMenuItem[];
  /** What opens the menu. It is drawn as it is, but the menu takes its
   * touches: use `onPress` for a tap when `opens` is "longPress". */
  children: ReactNode;
  /** Defaults to "press". Holding opens the menu either way. */
  opens?: 'press' | 'longPress';
  /** A tap on the children, when the menu opens on a long press. */
  onPress?: () => void;
  /** Name of the GlassSource to look through. Defaults to "default". */
  source?: string;
  /** Dark glass. Follows the phone when left out. */
  dark?: boolean;
  /** Width in dp. Defaults to 250. */
  width?: number;
  /** What a screen reader calls the thing that opens the menu. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

type ViewRef = HostInstance;
type Box = { x: number; y: number; width: number; height: number };
type Request = {
  items: GlassMenuItem[];
  anchor: Box;
  source?: string;
  dark?: boolean;
  width: number;
};
type Host = {
  open: (r: Request) => void;
  /** A finger that opened the menu and is still down, in page points. */
  move: (x: number, y: number) => void;
  /** It let go. Chooses what is under it, if it moved onto something. */
  release: () => void;
};

const HostContext = createContext<Host | null>(null);

const ROW = 46;
const PAD = 8;
/** The highlight is a full pill, and the glass curves around it evenly. */
const ROUND = ROW / 2 + PAD;
/** Room kept between the menu and the edges of the screen. */
const EDGE = 12;
const TOP = 40;
const FOOT = 32;
const GAP = 8;
/** Height of a row of small items, and of the space a line takes. */
const SMALL = 62;
const LINE = 13;
const HOLD = 260;

type Cell = {
  item: GlassMenuItem;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Where each item goes, and how tall that makes the list. */
function arrange(items: GlassMenuItem[], width: number) {
  const cells: Cell[] = [];
  let y = 0;
  for (let i = 0; i < items.length;) {
    const item = items[i]!;
    if (item.line && i > 0) y += LINE;
    let count = 1;
    if (item.small)
      while (count < 4 && items[i + count]?.small && !items[i + count]!.line)
        count++;
    const height = item.small ? SMALL : ROW;
    for (let k = 0; k < count; k++)
      cells.push({
        item: items[i + k]!,
        x: (width / count) * k,
        y,
        width: width / count,
        height,
      });
    y += height;
    i += count;
  }
  return { cells, height: y };
}

/** An open submenu: a row that leads back, and its own items. */
const within = (item: GlassMenuItem): GlassMenuItem[] => [
  { label: item.label },
  ...(item.items ?? []).map((it, i) => (i ? it : { ...it, line: true })),
];

/**
 * Draws the menus of everything inside it. Put one around your whole app,
 * outside any GlassSource, so an open menu lies over everything else.
 */
export function GlassHost({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);
  const root = useRef<ViewRef>(null);
  const panel = useRef<PanelHandle | null>(null);
  const host = useMemo<Host>(
    () => ({
      open: setRequest,
      move: (x, y) => panel.current?.move(x, y),
      release: () => panel.current?.release(),
    }),
    []
  );
  const gone = useCallback(() => setRequest(null), []);
  return (
    <HostContext.Provider value={host}>
      <View ref={root} style={s.fill} collapsable={false}>
        <View
          style={s.fill}
          importantForAccessibility={request ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={request != null}
        >
          {children}
        </View>
        {request && (
          <Panel request={request} root={root} handle={panel} onGone={gone} />
        )}
      </View>
    </HostContext.Provider>
  );
}

type PanelHandle = {
  move: (x: number, y: number) => void;
  release: () => void;
};

function Panel({
  request,
  root,
  handle,
  onGone,
}: {
  request: Request;
  root: RefObject<ViewRef | null>;
  handle: RefObject<PanelHandle | null>;
  onGone: () => void;
}) {
  const [frame, setFrame] = useState<Box | null>(null);
  useEffect(() => {
    root.current?.measure((_x, _y, width, height, x, y) =>
      setFrame({ x, y, width, height })
    );
  }, [root]);
  return frame ? (
    <OpenPanel
      request={request}
      frame={frame}
      handle={handle}
      onGone={onGone}
    />
  ) : null;
}

function OpenPanel({
  request,
  frame,
  handle,
  onGone,
}: {
  request: Request;
  frame: Box;
  handle: RefObject<PanelHandle | null>;
  onGone: () => void;
}) {
  const scheme = useColorScheme();
  const isDark = request.dark ?? scheme === 'dark';
  const ink = isDark ? '#FFFFFF' : '#000000';
  // Bright or deep enough to read over whatever shows through.
  const red = isDark ? '#FF7A70' : '#C4000F';
  // The submenu that is open, if any. Its first row leads back.
  const [inside, setInside] = useState<GlassMenuItem | null>(null);
  // Measured in the host's own space from here on.
  const anchor = {
    ...request.anchor,
    x: request.anchor.x - frame.x,
    y: request.anchor.y - frame.y,
  };
  const width = Math.min(request.width, frame.width - EDGE * 2);
  const room = width - PAD * 2;
  const all = [
    arrange(request.items, room),
    ...request.items
      .filter((i) => i.items)
      .map((i) => arrange(within(i), room)),
  ];
  const most = Math.max(1, ...all.map((a) => a.height));
  // A list too long for the screen gets lower rows rather than a cut end.
  const fit = Math.min(1, (frame.height - TOP - FOOT - PAD * 2) / most);
  const tallOf = (items: GlassMenuItem[]) =>
    arrange(items, room).height * fit + PAD * 2;
  const now = inside ? within(inside) : request.items;
  const cells = arrange(now, room).cells.map((c) => ({
    ...c,
    // Reading right to left, the first small item sits on the right.
    x: I18nManager.isRTL ? room - c.x - c.width : c.x,
    y: c.y * fit,
    height: c.height * fit,
  }));
  const tallest = most * fit + PAD * 2;
  const height = tallOf(now);
  const below = anchor.y + anchor.height + GAP;
  // Down if it fits, up if that fits, or else as low as it can go.
  const down = below + tallest <= frame.height - FOOT;
  const up = !down && anchor.y - GAP - tallest >= TOP;
  const fixed = Math.max(TOP, frame.height - FOOT - tallest);
  const middle = anchor.x + anchor.width / 2;
  const toRight = middle > frame.width / 2;
  // From a button in the middle of the screen it opens in the middle too.
  const central = Math.abs(middle - frame.width / 2) < frame.width / 8;
  const left = Math.max(
    EDGE,
    Math.min(
      frame.width - EDGE - width,
      central
        ? middle - width / 2
        : toRight
          ? anchor.x + anchor.width - width
          : anchor.x
    )
  );
  const place = up
    ? { bottom: frame.height - (anchor.y - GAP) }
    : { top: down ? below : fixed };
  const topNow = up ? anchor.y - GAP - height : down ? below : fixed;

  // Width and height ride springs of their own, so it opens as a drop
  // would: wide first, tall after, and a small wobble as it settles.
  const wide = useRef(new Animated.Value(0)).current;
  const tall = useRef(new Animated.Value(0)).current;
  const show = useRef(new Animated.Value(0)).current;
  const words = useRef(new Animated.Value(0)).current;
  const size = useRef(new Animated.Value(height)).current;
  const markX = useRef(new Animated.Value(0)).current;
  const markY = useRef(new Animated.Value(0)).current;
  const [markSize, setMarkSize] = useState({ width: 0, height: 0 });
  const markOn = useRef(new Animated.Value(0)).current;
  const calm = useRef(false);
  const closing = useRef(false);

  useEffect(() => {
    let alive = true;
    const start = (reduce: boolean) => {
      if (!alive) return;
      calm.current = reduce;
      if (reduce) {
        wide.setValue(1);
        tall.setValue(1);
      } else {
        for (const [value, damping] of [
          [wide, 24],
          [tall, 21],
        ] as const)
          Animated.spring(value, {
            toValue: 1,
            stiffness: 340,
            damping,
            useNativeDriver: true,
          }).start();
      }
      Animated.timing(show, {
        toValue: 1,
        duration: 110,
        useNativeDriver: true,
      }).start();
      Animated.timing(words, {
        toValue: 1,
        duration: 150,
        delay: reduce ? 0 : 50,
        useNativeDriver: true,
      }).start();
    };
    AccessibilityInfo.isReduceMotionEnabled().then(start, () => start(false));
    return () => {
      alive = false;
    };
  }, [wide, tall, show, words]);

  const close = (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    if (!calm.current)
      for (const value of [wide, tall])
        Animated.timing(value, {
          toValue: 0,
          duration: 170,
          useNativeDriver: true,
        }).start();
    Animated.timing(words, {
      toValue: 0,
      duration: 90,
      useNativeDriver: true,
    }).start();
    Animated.timing(show, {
      toValue: 0,
      duration: 170,
      useNativeDriver: true,
    }).start(() => onGone());
    then?.();
  };

  const turn = (to: GlassMenuItem | null) => {
    markOn.setValue(0);
    words.setValue(0);
    setInside(to);
    Animated.spring(size, {
      toValue: tallOf(to ? within(to) : request.items),
      stiffness: 420,
      damping: 34,
      useNativeDriver: false,
    }).start();
    Animated.timing(words, {
      toValue: 1,
      duration: 160,
      useNativeDriver: true,
    }).start();
  };

  const choose = (i: number) => {
    const item = cells[i]?.item;
    if (!item || item.disabled || closing.current) return;
    if (inside && i === 0) turn(null);
    else if (item.items) turn(item);
    else close(item.onPress);
  };

  // The item under the finger, or -1.
  const over = useRef(-1);
  const itemAt = (pageX: number, pageY: number) => {
    const px = pageX - frame.x - left - PAD;
    const py = pageY - frame.y - topNow - PAD;
    const i = cells.findIndex(
      (c) => px >= c.x && px < c.x + c.width && py >= c.y && py < c.y + c.height
    );
    return i < 0 || cells[i]!.item.disabled ? -1 : i;
  };
  const point = (pageX: number, pageY: number) => {
    const i = itemAt(pageX, pageY);
    if (i === over.current) return;
    const from = cells[over.current];
    over.current = i;
    const to = cells[i];
    if (to) {
      // It slides between items of one size, and appears on another.
      const same = from && from.width === to.width && from.height === to.height;
      if (!same) setMarkSize({ width: to.width, height: to.height });
      for (const [value, end] of [
        [markX, to.x],
        [markY, to.y],
      ] as const)
        if (same)
          Animated.spring(value, {
            toValue: end,
            stiffness: 900,
            damping: 52,
            useNativeDriver: true,
          }).start();
        else value.setValue(end);
    }
    Animated.timing(markOn, {
      toValue: i >= 0 ? 1 : 0,
      duration: 90,
      useNativeDriver: true,
    }).start();
  };
  const lift = () => {
    const i = over.current;
    over.current = -1;
    Animated.timing(markOn, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start();
    if (i >= 0) choose(i);
  };

  const live = useRef({ point, lift, close });
  live.current = { point, lift, close };
  useEffect(() => {
    handle.current = {
      move: (x, y) => live.current.point(x, y),
      release: () => live.current.lift(),
    };
    return () => {
      handle.current = null;
    };
  }, [handle]);
  const back = useRef(() => {});
  back.current = () => (inside ? turn(null) : close());
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) =>
        live.current.point(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderMove: (e) =>
        live.current.point(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderRelease: () => live.current.lift(),
      onPanResponderTerminate: () => live.current.point(-1, -1),
    })
  ).current;

  const line = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';
  const grown = (v: Animated.Value) =>
    v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] });

  return (
    <View style={[StyleSheet.absoluteFill, s.ltr]}>
      <Animated.View
        style={[StyleSheet.absoluteFill, s.dim, { opacity: show }]}
        onStartShouldSetResponder={() => true}
        onResponderRelease={() => close()}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Close menu"
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={() => close()}
      />
      <Animated.View
        style={[
          s.panel,
          place,
          { left, width, opacity: show },
          {
            // It grows out of the corner nearest to what opened it.
            transformOrigin: [
              Math.max(0, Math.min(width, middle - left)),
              up ? '100%' : 0,
              0,
            ],
            transform: [{ scaleX: grown(wide) }, { scaleY: grown(tall) }],
          },
        ]}
      >
        <Animated.View style={{ height: size }}>
          <NativeGlassView
            source={request.source}
            style={StyleSheet.absoluteFill}
            glassTint={
              isDark ? 'rgba(40,40,44,0.56)' : 'rgba(250,250,252,0.62)'
            }
            cornerRadius={ROUND}
            frost={14}
            refraction={1.2}
            dispersion={0.2}
            shine={0.7}
            shadow={0.3}
            interactive={false}
          />
          <View
            style={s.rows}
            pointerEvents="box-only"
            accessibilityViewIsModal
            accessibilityRole="menu"
            {...pan.panHandlers}
          >
            <Animated.View
              style={[
                s.mark,
                {
                  ...markSize,
                  borderRadius: Math.min(markSize.height / 2, ROW / 2),
                  backgroundColor: line,
                  opacity: markOn,
                  transform: [{ translateX: markX }, { translateY: markY }],
                },
              ]}
            />
            <Animated.View style={[s.items, { opacity: words }]}>
              {cells.map(({ item, ...at }, i) => {
                const color = item.destructive ? red : ink;
                const leads = inside != null && i === 0;
                return (
                  <Fragment key={`${inside?.label ?? ''}-${i}`}>
                    {item.line && i > 0 ? (
                      <View
                        style={[
                          s.line,
                          {
                            top: at.y - (LINE * fit) / 2,
                            backgroundColor: line,
                          },
                        ]}
                      />
                    ) : null}
                    <View
                      style={[
                        s.cell,
                        { left: at.x, top: at.y },
                        { width: at.width, height: at.height },
                        item.disabled && s.disabled,
                      ]}
                      accessible
                      accessibilityRole="menuitem"
                      accessibilityLabel={
                        leads ? `Back, ${item.label}` : item.label
                      }
                      accessibilityState={{
                        disabled: item.disabled ?? false,
                        checked: item.checked,
                      }}
                      accessibilityActions={[{ name: 'activate' }]}
                      onAccessibilityAction={() => choose(i)}
                    >
                      <View
                        style={[
                          item.small ? s.small : s.row,
                          I18nManager.isRTL && s.rtl,
                        ]}
                      >
                        {leads ? <Arrow color={color} back /> : null}
                        {item.icon ? (
                          <View style={item.small ? null : s.icon}>
                            {item.icon(color)}
                          </View>
                        ) : null}
                        <Text
                          style={[
                            item.small ? s.name : s.label,
                            { color },
                            leads && s.lead,
                          ]}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                        {item.checked && !item.small ? (
                          <View style={[s.tick, { borderColor: color }]} />
                        ) : null}
                        {item.items && !item.small ? (
                          <Arrow color={color} />
                        ) : null}
                      </View>
                    </View>
                  </Fragment>
                );
              })}
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function Arrow({ color, back = false }: { color: string; back?: boolean }) {
  const flip = back !== I18nManager.isRTL;
  return (
    <View
      style={[
        s.arrow,
        back && s.arrowBack,
        {
          borderColor: color,
          transform: [{ rotate: flip ? '-135deg' : '45deg' }],
        },
      ]}
    />
  );
}

/**
 * Wraps a button or a row and opens a glass menu from it. The menu grows
 * out of what was pressed. Keep the finger down and slide to a row to choose
 * it in one go, or let go and tap.
 *
 * Needs a GlassHost around the app.
 */
export function GlassMenu({
  items,
  children,
  opens = 'press',
  onPress,
  source,
  dark,
  width = 250,
  accessibilityLabel,
  style,
}: GlassMenuProps) {
  const host = useContext(HostContext);
  if (!host) throw new Error('GlassMenu needs a <GlassHost> around your app.');
  const box = useRef<ViewRef>(null);
  const held = useRef(new Animated.Value(1)).current;

  const open = () =>
    box.current?.measure((_x, _y, w, h, x, y) =>
      host.open({
        items,
        source,
        dark,
        width,
        anchor: { x, y, width: w, height: h },
      })
    );
  const live = useRef({ open, onPress, opens, host });
  live.current = { open, onPress, opens, host };

  const touch = useRef<{
    timer?: ReturnType<typeof setTimeout>;
    opened: boolean;
    slid: boolean;
  }>({ opened: false, slid: false }).current;
  const sink = (to: number) =>
    Animated.spring(held, {
      toValue: to,
      stiffness: 420,
      damping: 26,
      useNativeDriver: true,
    }).start();
  const end = () => {
    clearTimeout(touch.timer);
    sink(1);
  };
  useEffect(() => () => clearTimeout(touch.timer), [touch]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Until the menu is open a list may take the touch to scroll.
      onPanResponderTerminationRequest: () => !touch.opened,
      onShouldBlockNativeResponder: () => live.current.opens === 'press',
      onPanResponderGrant: () => {
        touch.opened = touch.slid = false;
        sink(0.96);
        clearTimeout(touch.timer);
        touch.timer = setTimeout(
          () => {
            touch.opened = true;
            sink(1);
            live.current.open();
          },
          live.current.opens === 'press' ? HOLD : HOLD * 1.5
        );
      },
      onPanResponderMove: (e, g) => {
        const far = Math.abs(g.dx) > 10 || Math.abs(g.dy) > 10;
        if (!touch.opened) {
          if (far) end();
          return;
        }
        if (far) touch.slid = true;
        if (touch.slid)
          live.current.host.move(e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      onPanResponderRelease: (_, g) => {
        end();
        if (touch.opened) {
          if (touch.slid) live.current.host.release();
          return;
        }
        if (Math.abs(g.dx) > 10 || Math.abs(g.dy) > 10) return;
        if (live.current.opens === 'press') live.current.open();
        else live.current.onPress?.();
      },
      onPanResponderTerminate: end,
    })
  ).current;

  return (
    <Animated.View
      ref={box}
      collapsable={false}
      style={[style, { transform: [{ scale: held }] }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityActions={
        opens === 'press'
          ? [{ name: 'activate' }]
          : [{ name: 'activate' }, { name: 'longpress' }]
      }
      onAccessibilityAction={(e) =>
        opens === 'longPress' && e.nativeEvent.actionName === 'activate'
          ? onPress?.()
          : open()
      }
      {...pan.panHandlers}
    >
      {children}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  ltr: { direction: 'ltr' },
  rtl: { direction: 'rtl' },
  dim: { backgroundColor: 'rgba(0,0,0,0.22)' },
  panel: { position: 'absolute' },
  rows: {
    flex: 1,
    paddingVertical: PAD,
    overflow: 'hidden',
    borderRadius: ROUND,
  },
  mark: { position: 'absolute', top: PAD, left: PAD },
  items: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    right: PAD,
    // Screen readers skip what lies outside its parent.
    bottom: PAD,
  },
  line: {
    position: 'absolute',
    left: 16,
    right: 16,
    height: StyleSheet.hairlineWidth * 2,
  },
  cell: { position: 'absolute' },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  small: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  name: { fontSize: 13, fontWeight: '500', paddingHorizontal: 4 },
  tick: {
    width: 8,
    height: 14,
    marginEnd: 3,
    marginBottom: 4,
    borderRightWidth: 2.2,
    borderBottomWidth: 2.2,
    transform: [{ rotate: '45deg' }],
  },
  icon: { width: 24, alignItems: 'center', marginEnd: 14 },
  label: { flex: 1, fontSize: 17 },
  lead: { fontWeight: '600' },
  disabled: { opacity: 0.35 },
  arrow: { width: 9, height: 9, borderTopWidth: 2, borderRightWidth: 2 },
  arrowBack: { marginEnd: 14, marginStart: 4 },
});
