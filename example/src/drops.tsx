/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useMemo, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { GlassContainer, GlassView } from '@rajolabs/glass';

/** How hard two drops draw together, and how far apart they still do. */
const COHESION = 170;
const REACH = 24;
/** What slows a loose drop down, 1/s. */
const DRAG = 13;
/** The spring between a finger and the drop it holds. */
const HOLD = 520;
const HOLD_DRAG = 38;
/** The spring that brings a stretched drop back to round. Loose, so it
 * wobbles a little. */
const ROUND = 320;
const ROUND_DRAG = 15;
const STEP = 1 / 240;

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How far it is drawn out: above 0 along x, below 0 along y. */
  s: number;
  vs: number;
  size: number;
  view: Record<'x' | 'y' | 'w' | 'h', Animated.Value>;
}

/** Where `n` drops of radius `r` start in a box: a row, or two if many. */
function places(n: number, r: number, width: number, height: number) {
  const top = Math.ceil(n / 2);
  const rows = n > 3 ? [top, n - top] : [n];
  const gap = r * 2 + REACH + 10;
  return rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, i) => ({
      x: width / 2 + (i - (count - 1) / 2) * gap,
      y: height / 2 + (row - (rows.length - 1) / 2) * (r * 2 + 14),
    }))
  );
}

/**
 * Drops to push around by hand. Bring two close and they run together into
 * one bigger drop. Drag that slowly and all of it follows; pull quickly and
 * a drop comes away.
 */
export function Drops({
  count,
  radius: r,
  width,
  height,
  source,
}: {
  count: number;
  radius: number;
  width: number;
  height: number;
  source: string;
}) {
  const drops = useMemo<Drop[]>(
    () =>
      places(count, r, width, height).map(({ x, y }) => ({
        x,
        y,
        vx: 0,
        vy: 0,
        s: 0,
        vs: 0,
        size: 1,
        view: {
          x: new Animated.Value(x - r),
          y: new Animated.Value(y - r),
          w: new Animated.Value(1),
          h: new Animated.Value(1),
        },
      })),
    [count, r, width, height]
  );
  const held = useRef({ drop: -1, x: 0, y: 0, dx: 0, dy: 0 }).current;
  const frame = useRef(0);

  const { wake, stop } = useMemo(() => {
    let last = 0;
    const move = (dt: number) => {
      const reach = r * 2 + REACH;
      drops.forEach((a, i) => {
        let ax = -a.vx * DRAG;
        let ay = -a.vy * DRAG;
        let size = 1;
        drops.forEach((b, j) => {
          if (i === j) return;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          // Strongest a third of the way out, then letting go gently.
          const pull = COHESION * Math.max(0, 1 - d / reach) ** 2;
          ax += dx * pull;
          ay += dy * pull;
          // Drops in one place make one with the room of them all.
          size += Math.max(0, 1 - d / (r * 2)) ** 2;
        });
        if (held.drop === i) {
          ax = (held.x - a.x) * HOLD - a.vx * HOLD_DRAG;
          ay = (held.y - a.y) * HOLD - a.vy * HOLD_DRAG;
        }
        a.vx += ax * dt;
        a.vy += ay * dt;
        const lean = (Math.abs(a.vx) - Math.abs(a.vy)) * 0.00032;
        const to = Math.max(-0.12, Math.min(0.12, lean));
        a.vs += ((to - a.s) * ROUND - a.vs * ROUND_DRAG) * dt;
        a.s += a.vs * dt;
        a.size = Math.sqrt(size);
      });
      drops.forEach((a) => {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        // It bounces off the walls a little, by its real size.
        const edge = r * a.size + 4;
        if (a.x < edge || a.x > width - edge) {
          a.x = Math.max(edge, Math.min(width - edge, a.x));
          a.vx *= -0.3;
        }
        if (a.y < edge || a.y > height - edge) {
          a.y = Math.max(edge, Math.min(height - edge, a.y));
          a.vy *= -0.3;
        }
      });
    };
    const tick = (now: number) => {
      const passed = Math.min(0.034, last ? (now - last) / 1000 : 0.016);
      last = now;
      const steps = Math.max(1, Math.round(passed / STEP));
      for (let i = 0; i < steps; i++) move(passed / steps);
      let busy = held.drop >= 0;
      drops.forEach((a) => {
        a.view.x.setValue(a.x - r);
        a.view.y.setValue(a.y - r);
        a.view.w.setValue(a.size * Math.exp(a.s));
        a.view.h.setValue(a.size * Math.exp(-a.s));
        if (
          Math.hypot(a.vx, a.vy) > 1.5 ||
          Math.abs(a.s) + Math.abs(a.vs) > 0.004
        )
          busy = true;
      });
      frame.current = busy ? requestAnimationFrame(tick) : 0;
      if (!busy) last = 0;
    };
    return {
      wake: () => {
        if (!frame.current) frame.current = requestAnimationFrame(tick);
      },
      stop: () => {
        cancelAnimationFrame(frame.current);
        frame.current = 0;
      },
    };
  }, [drops, held, r, width, height]);

  useEffect(() => {
    held.drop = -1;
    // Hands the values to the native side, so each frame skips layout.
    drops.forEach(({ view }) =>
      Object.values(view).forEach((v) =>
        Animated.timing(v, {
          toValue: (v as unknown as { __getValue(): number }).__getValue(),
          duration: 0,
          useNativeDriver: true,
        }).start()
      )
    );
    return stop;
  }, [drops, held, stop]);

  const pan = useMemo(() => {
    const at = (x: number, y: number) => {
      let best = -1;
      let near = Infinity;
      drops.forEach((a, i) => {
        const d = Math.hypot(a.x - x, a.y - y);
        if (d < r * a.size + 8 && d < near) {
          near = d;
          best = i;
        }
      });
      return best;
    };
    const drop = () => {
      held.drop = -1;
      wake();
    };
    return PanResponder.create({
      // Touches that miss every drop still scroll the page.
      onStartShouldSetPanResponder: ({ nativeEvent: e }) =>
        at(e.locationX, e.locationY) >= 0,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: ({ nativeEvent: e }) => {
        const i = at(e.locationX, e.locationY);
        const a = drops[i];
        if (!a) return;
        Object.assign(held, { drop: i, x: a.x, y: a.y, dx: a.x, dy: a.y });
        wake();
      },
      onPanResponderMove: (_, g) => {
        held.x = Math.max(r, Math.min(width - r, held.dx + g.dx));
        held.y = Math.max(r, Math.min(height - r, held.dy + g.dy));
        wake();
      },
      onPanResponderRelease: drop,
      onPanResponderTerminate: drop,
    });
  }, [drops, held, wake, r, width, height]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <GlassContainer
        source={source}
        spacing={REACH}
        style={StyleSheet.absoluteFill}
      >
        {drops.map(({ view }, i) => (
          <Animated.View
            key={`${count}-${i}`}
            style={[
              st.drop,
              { width: r * 2, height: r * 2 },
              {
                transform: [
                  { translateX: view.x },
                  { translateY: view.y },
                  { scaleX: view.w },
                  { scaleY: view.h },
                ],
              },
            ]}
          >
            <GlassView
              style={StyleSheet.absoluteFill}
              frost={1.5}
              refraction={1.4}
              interactive={false}
            />
          </Animated.View>
        ))}
      </GlassContainer>
      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityLabel="Glass drops to drag together and apart"
        {...pan.panHandlers}
      />
    </View>
  );
}

const st = StyleSheet.create({
  drop: { position: 'absolute', left: 0, top: 0 },
});
