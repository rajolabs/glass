/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import Svg, { Circle, Path, Rect } from 'react-native-svg';

type P = { color: string; size?: number; width?: number };

/**
 * The house style: a line drawing with a see-through body, like a shape cut
 * from tinted glass. Closed shapes take `glass(p)`; open lines stay lines.
 */
const glass = (p: P) => ({ fill: p.color, fillOpacity: 0.24 });

function Icon({
  color,
  size = 24,
  width = 1.8,
  children,
}: P & { children: React.ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

export const Layers = (p: P) => (
  <Icon {...p}>
    <Path d="M12 3 3 8l9 5 9-5-9-5Z" {...glass(p)} />
    <Path d="m3 13 9 5 9-5" />
  </Icon>
);
export const Sliders = (p: P) => (
  <Icon {...p}>
    <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <Circle cx="15" cy="7" r="2" {...glass(p)} />
    <Circle cx="9" cy="17" r="2" {...glass(p)} />
  </Icon>
);
export const Lens = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="8" {...glass(p)} />
    <Path d="M8.5 9.5a4 4 0 0 1 3-2.5" />
  </Icon>
);
export const Tabs = (p: P) => (
  <Icon {...p}>
    <Rect x="3" y="14" width="18" height="7" rx="3.5" {...glass(p)} />
    <Path d="M7 17.5h2M11.5 17.5h1M15 17.5h2M6 4h12M6 8h8" />
  </Icon>
);
export const Drops = (p: P) => (
  <Icon {...p}>
    <Circle cx="8" cy="12" r="4.5" {...glass(p)} />
    <Circle cx="17" cy="12" r="3" {...glass(p)} />
    <Path d="M12.4 11c.8-.3 1.2-.3 1.7-.1M12.4 13c.8.3 1.2.3 1.7.1" />
  </Icon>
);
export const Home = (p: P) => (
  <Icon {...p}>
    <Path
      d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1v-8.5Z"
      {...glass(p)}
    />
  </Icon>
);
export const Gear = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="3" {...glass(p)} />
    <Path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" />
  </Icon>
);
export const Info = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="9" {...glass(p)} />
    <Path d="M12 11v6M12 7.5v.1" />
  </Icon>
);
export const Search = (p: P) => (
  <Icon {...p}>
    <Circle cx="10.5" cy="10.5" r="6.5" {...glass(p)} />
    <Path d="m15.5 15.5 5 5" />
  </Icon>
);
export const Moon = (p: P) => (
  <Icon {...p}>
    <Path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z" {...glass(p)} />
  </Icon>
);
export const Sun = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="4" {...glass(p)} />
    <Path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Icon>
);
export const Back = (p: P) => (
  <Icon {...p} width={2.2}>
    <Path d="M15 5l-7 7 7 7" />
  </Icon>
);
export const Plus = (p: P) => (
  <Icon {...p}>
    <Path d="M12 5v14M5 12h14" />
  </Icon>
);
export const Undo = (p: P) => (
  <Icon {...p}>
    <Path d="M9 14 4 9l5-5" />
    <Path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icon>
);
export const Heart = (p: P) => (
  <Icon {...p}>
    <Path
      d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"
      {...glass(p)}
    />
  </Icon>
);
export const More = (p: P) => (
  <Icon {...p} width={2.6}>
    <Path d="M6 12h.01M12 12h.01M18 12h.01" />
  </Icon>
);
export const Wifi = (p: P) => (
  <Icon {...p}>
    <Path d="M3 9.5a13 13 0 0 1 18 0M6 13a8.5 8.5 0 0 1 12 0M9 16.5a4 4 0 0 1 6 0" />
    <Path d="M12 20h.01" />
  </Icon>
);
export const Bell = (p: P) => (
  <Icon {...p}>
    <Path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" {...glass(p)} />
    <Path d="M10 20.5a2 2 0 0 0 4 0" />
  </Icon>
);
export const Lock = (p: P) => (
  <Icon {...p}>
    <Rect x="5" y="10.5" width="14" height="10" rx="2.5" {...glass(p)} />
    <Path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </Icon>
);
export const Photo = (p: P) => (
  <Icon {...p}>
    <Rect x="3.5" y="5" width="17" height="14" rx="3" {...glass(p)} />
    <Circle cx="9" cy="10" r="1.6" />
    <Path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5" />
  </Icon>
);
export const Music = (p: P) => (
  <Icon {...p}>
    <Path d="M9 18V6l10-2v12" />
    <Circle cx="6.5" cy="18" r="2.5" {...glass(p)} />
    <Circle cx="16.5" cy="16" r="2.5" {...glass(p)} />
  </Icon>
);
export const Mail = (p: P) => (
  <Icon {...p}>
    <Rect x="3.5" y="5.5" width="17" height="13" rx="2.5" {...glass(p)} />
    <Path d="m4 7 8 6 8-6" />
  </Icon>
);
export const Map = (p: P) => (
  <Icon {...p}>
    <Path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4ZM9 4v14M15 6v14" />
  </Icon>
);
export const Camera = (p: P) => (
  <Icon {...p}>
    <Path
      d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z"
      {...glass(p)}
    />
    <Circle cx="12" cy="12.5" r="3.5" />
  </Icon>
);
export const Clock = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="8.5" {...glass(p)} />
    <Path d="M12 7.5V12l3 2" />
  </Icon>
);
export const Note = (p: P) => (
  <Icon {...p}>
    <Rect x="5" y="3.5" width="14" height="17" rx="2.5" {...glass(p)} />
    <Path d="M8.5 8h7M8.5 12h7M8.5 16h4" />
  </Icon>
);
export const Phone = (p: P) => (
  <Icon {...p}>
    <Path
      d="M6.5 3.5h2.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5l1.5-2 4 1.5V17.5a2 2 0 0 1-2 2A15.5 15.5 0 0 1 4.5 5.5a2 2 0 0 1 2-2Z"
      {...glass(p)}
    />
  </Icon>
);
export const Chat = (p: P) => (
  <Icon {...p}>
    <Path
      d="M4 11.5C4 7.4 7.6 4.5 12 4.5s8 2.9 8 7-3.6 7-8 7c-1 0-2-.1-2.9-.4L5 19.5l1.2-3.3A6.4 6.4 0 0 1 4 11.5Z"
      {...glass(p)}
    />
  </Icon>
);
export const Globe = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="8.5" {...glass(p)} />
    <Path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.3 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.3-3.5-8.5s1-5.9 3.5-8.5Z" />
  </Icon>
);
export const Chevron = (p: P) => (
  <Icon {...p} width={2.2}>
    <Path d="m9.5 6 6 6-6 6" />
  </Icon>
);
export const Plane = (p: P) => (
  <Icon {...p}>
    <Path
      d="M10.5 20.5 12 14l-6.5 2.5L4 15l7-5V5a1.5 1.5 0 0 1 3 0v5l7 5-1.5 1.5L13 14l1.5 6.5-2 .5-1-2-1 2-2-.5Z"
      {...glass(p)}
    />
  </Icon>
);
export const Bluetooth = (p: P) => (
  <Icon {...p}>
    <Path d="m7 7 10 10-5 4V3l5 4L7 17" />
  </Icon>
);
export const Antenna = (p: P) => (
  <Icon {...p}>
    <Path d="M12 21v-9" />
    <Circle cx="12" cy="10" r="1.6" {...glass(p)} />
    <Path d="M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8" />
  </Icon>
);
export const Torch = (p: P) => (
  <Icon {...p}>
    <Path d="M8 3h8v4l-2 4v10h-4V11L8 7V3Z" {...glass(p)} />
    <Path d="M8 7h8M12 14v2" />
  </Icon>
);
export const Calc = (p: P) => (
  <Icon {...p}>
    <Rect x="5" y="3" width="14" height="18" rx="3" {...glass(p)} />
    <Path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
  </Icon>
);
export const Speaker = (p: P) => (
  <Icon {...p}>
    <Path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Z" {...glass(p)} />
    <Path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
  </Icon>
);
export const Rotate = (p: P) => (
  <Icon {...p}>
    <Rect x="8.5" y="9" width="7" height="6" rx="1.2" {...glass(p)} />
    <Path d="M10 9V7.5a2 2 0 0 1 4 0V9" />
    <Path d="M19.5 12A7.5 7.5 0 1 1 17 6.4" />
    <Path d="M17.5 3v3.5H21" />
  </Icon>
);
export const Mirror = (p: P) => (
  <Icon {...p}>
    <Rect x="3" y="6" width="9" height="12" rx="2" {...glass(p)} />
    <Rect x="12" y="6" width="9" height="12" rx="2" {...glass(p)} />
  </Icon>
);
export const Play = (p: P) => (
  <Icon {...p}>
    <Path d="M7 4.5v15l12-7.5-12-7.5Z" fill={p.color} />
  </Icon>
);
export const Pause = (p: P) => (
  <Icon {...p}>
    <Rect x="6" y="4.5" width="4" height="15" rx="1" fill={p.color} />
    <Rect x="14" y="4.5" width="4" height="15" rx="1" fill={p.color} />
  </Icon>
);
export const Next = (p: P) => (
  <Icon {...p}>
    <Path d="M4 6v12l8-6-8-6ZM12 6v12l8-6-8-6Z" fill={p.color} />
  </Icon>
);
export const Prev = (p: P) => (
  <Icon {...p}>
    <Path d="M20 6v12l-8-6 8-6ZM12 6v12l-8-6 8-6Z" fill={p.color} />
  </Icon>
);
export const Grid = (p: P) => (
  <Icon {...p}>
    <Rect x="4" y="4" width="7" height="7" rx="2" {...glass(p)} />
    <Rect x="13" y="4" width="7" height="7" rx="2" {...glass(p)} />
    <Rect x="4" y="13" width="7" height="7" rx="2" {...glass(p)} />
    <Rect x="13" y="13" width="7" height="7" rx="2" {...glass(p)} />
  </Icon>
);
export const Tune = (p: P) => (
  <Icon {...p}>
    <Path d="M6 4v6M6 14v6M12 4v2M12 10v10M18 4v10M18 18v2" />
    <Circle cx="6" cy="12" r="2" {...glass(p)} />
    <Circle cx="12" cy="8" r="2" {...glass(p)} />
    <Circle cx="18" cy="16" r="2" {...glass(p)} />
  </Icon>
);
export const Down = (p: P) => (
  <Icon {...p} width={2.2}>
    <Path d="m6 9.5 6 6 6-6" />
  </Icon>
);
export const HeartFull = (p: P) => (
  <Icon {...p}>
    <Path
      d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"
      fill={p.color}
    />
  </Icon>
);
export const Shelf = (p: P) => (
  <Icon {...p}>
    <Path d="M5 4v16M9.5 4v16" />
    <Path d="m14 4.6 4.6 15" />
  </Icon>
);
export const Disc = (p: P) => (
  <Icon {...p}>
    <Circle cx="12" cy="12" r="8.5" {...glass(p)} />
    <Circle cx="12" cy="12" r="2.2" />
  </Icon>
);
export const Quiet = (p: P) => (
  <Icon {...p}>
    <Path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Z" {...glass(p)} />
  </Icon>
);
export const Bin = (p: P) => (
  <Icon {...p}>
    <Path d="M6.5 7l.8 13h9.4l.8-13Z" {...glass(p)} stroke="none" />
    <Path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13M10.3 11v5M13.7 11v5" />
  </Icon>
);
export const Share = (p: P) => (
  <Icon {...p}>
    <Path d="M12 15V3.5" />
    <Path d="M8 7.2 12 3.4l4 3.8" />
    <Path d="M7.5 11H6.8A1.8 1.8 0 0 0 5 12.8v6.4A1.8 1.8 0 0 0 6.8 21h10.4a1.8 1.8 0 0 0 1.8-1.8v-6.4a1.8 1.8 0 0 0-1.8-1.8h-.7" />
  </Icon>
);
export const Check = (p: P) => (
  <Icon {...p}>
    <Path d="m5 12.5 4.6 4.6L19 7.6" />
  </Icon>
);
export const Up = (p: P) => (
  <Icon {...p} width={2.4}>
    <Path d="M12 19V5.5M6 11l6-6 6 6" />
  </Icon>
);
