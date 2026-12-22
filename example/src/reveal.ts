/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { NativeModules } from 'react-native';

/** Android only. Elsewhere the look just changes. */
const native = NativeModules.ThemeReveal as
  | {
      hold(): Promise<boolean>;
      play(x: number, y: number, grow: boolean): void;
    }
  | undefined;

let busy = false;

/**
 * Runs `change` so that what it changes opens in a circle from a point, or
 * the old look draws back into it.
 */
export async function reveal(
  change: () => void,
  { x, y, grow }: { x: number; y: number; grow: boolean }
) {
  if (busy) return;
  busy = true;
  try {
    const held = await native?.hold();
    change();
    // Two frames for the new look to be on the screen under the still.
    if (held)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => native?.play(x, y, grow))
      );
  } finally {
    busy = false;
  }
}
