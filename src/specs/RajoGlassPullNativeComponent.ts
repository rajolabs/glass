/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {
  codegenNativeComponent,
  type ViewProps,
  type CodegenTypes,
} from 'react-native';

interface NativeProps extends ViewProps {
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  /** How far down the page rests after it is let go, dp. */
  hold?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  onPull?: CodegenTypes.DirectEventHandler<
    Readonly<{ distance: CodegenTypes.Float }>
  >;
  onPullEnd?: CodegenTypes.DirectEventHandler<
    Readonly<{ distance: CodegenTypes.Float }>
  >;
  /** Where the front camera is, if it sits in the screen. */
  onCamera?: CodegenTypes.DirectEventHandler<
    Readonly<{ x: CodegenTypes.Float; y: CodegenTypes.Float }>
  >;
}

export default codegenNativeComponent<NativeProps>('RajoGlassPull', {
  excludedPlatforms: ['iOS'],
});
