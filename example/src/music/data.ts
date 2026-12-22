/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { ImageSourcePropType } from 'react-native';

export type Album = {
  id: string;
  title: string;
  artist: string;
  cover: ImageSourcePropType;
  /** Length of its first song, seconds. */
  length: number;
};

// Made-up songs. The photos are credited in the example's README.
export const ALBUMS: Album[] = [
  {
    id: 'a1',
    title: 'Low Sun',
    artist: 'Harbour Lights',
    cover: require('../assets/covers/low-sun.jpg'),
    length: 214,
  },
  {
    id: 'a2',
    title: 'Green Rooms',
    artist: 'Mira Vale',
    cover: require('../assets/covers/green-rooms.jpg'),
    length: 187,
  },
  {
    id: 'a3',
    title: 'Night Swim',
    artist: 'The Lanterns',
    cover: require('../assets/covers/night-swim.jpg'),
    length: 243,
  },
  {
    id: 'a4',
    title: 'Soft Ground',
    artist: 'Odd Fellows',
    cover: require('../assets/covers/soft-ground.jpg'),
    length: 198,
  },
  {
    id: 'a5',
    title: 'Afterglow',
    artist: 'Harbour Lights',
    cover: require('../assets/covers/afterglow.jpg'),
    length: 226,
  },
  {
    id: 'a6',
    title: 'Far Ridge',
    artist: 'Sola',
    cover: require('../assets/covers/far-ridge.jpg'),
    length: 175,
  },
  {
    id: 'a7',
    title: 'Blue Hour',
    artist: 'Mira Vale',
    cover: require('../assets/covers/blue-hour.jpg'),
    length: 251,
  },
  {
    id: 'a8',
    title: 'Black Shore',
    artist: 'Dune Radio',
    cover: require('../assets/covers/black-shore.jpg'),
    length: 204,
  },
];

export type Playlist = {
  id: string;
  name: string;
  count: number;
  cover: ImageSourcePropType;
};

export const PLAYLISTS: Playlist[] = [
  { id: 'p1', name: 'Morning walk', count: 24, cover: ALBUMS[1]!.cover },
  { id: 'p2', name: 'Late drive', count: 31, cover: ALBUMS[4]!.cover },
  { id: 'p3', name: 'Focus', count: 18, cover: ALBUMS[3]!.cover },
  { id: 'p4', name: 'Kitchen', count: 42, cover: ALBUMS[5]!.cover },
  { id: 'p5', name: 'Rainy days', count: 15, cover: ALBUMS[6]!.cover },
  { id: 'p6', name: 'Gym', count: 27, cover: ALBUMS[2]!.cover },
  { id: 'p7', name: 'Old favourites', count: 56, cover: ALBUMS[7]!.cover },
  { id: 'p8', name: 'Sunday', count: 12, cover: ALBUMS[0]!.cover },
];

export const GENRES = [
  'Chill',
  'Dance',
  'Focus',
  'Hip-hop',
  'Acoustic',
  'Jazz',
  'Workout',
  'Sleep',
];

export const time = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
