/*
 * Copyright (c) 2026 Rajo Labs
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {
  codegenNativeComponent,
  type ColorValue,
  type ViewProps,
  type CodegenTypes,
} from 'react-native';

interface NativeProps extends ViewProps {
  source?: string;
  edge?: CodegenTypes.WithDefault<'top' | 'bottom', 'top'>;
  blur?: CodegenTypes.WithDefault<CodegenTypes.Float, 24>;
  fadeColor?: ColorValue;
}

export default codegenNativeComponent<NativeProps>('RajoGlassFade');
