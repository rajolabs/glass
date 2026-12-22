/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/** The pictures behind the showroom's glass. Credits are in the example's README. */
export const PHOTOS = [
  { title: 'Beach', image: require('./assets/photos/beach.jpg') },
  { title: 'Dune', image: require('./assets/photos/dune.jpg') },
  { title: 'Mountains', image: require('./assets/photos/mountains.jpg') },
  { title: 'Leaf', image: require('./assets/photos/leaf.jpg') },
  { title: 'Sand', image: require('./assets/photos/sand.jpg') },
];
const [beach, dune, mountains, leaf, sand] = PHOTOS.map((p) => p.image);
export { beach, dune, mountains, leaf, sand };
