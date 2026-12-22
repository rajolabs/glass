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
  overlay?: string;
  cornerRadius?: CodegenTypes.WithDefault<CodegenTypes.Float, -1>;
  glassTint?: ColorValue;
  refraction?: CodegenTypes.WithDefault<CodegenTypes.Float, 1>;
  frost?: CodegenTypes.WithDefault<CodegenTypes.Float, 2>;
  dispersion?: CodegenTypes.WithDefault<CodegenTypes.Float, 0.1>;
  shine?: CodegenTypes.WithDefault<CodegenTypes.Float, 0.6>;
  edge?: CodegenTypes.WithDefault<CodegenTypes.Float, 14>;
  depth?: CodegenTypes.WithDefault<CodegenTypes.Float, 0>;
  shadow?: CodegenTypes.WithDefault<CodegenTypes.Float, 0.16>;
  interactive?: CodegenTypes.WithDefault<boolean, true>;
  elasticity?: CodegenTypes.WithDefault<CodegenTypes.Float, 1>;
  tiltShine?: CodegenTypes.WithDefault<boolean, true>;
  adaptive?: CodegenTypes.WithDefault<boolean, false>;
  onBrightness?: CodegenTypes.DirectEventHandler<
    Readonly<{ light: boolean; brightness: CodegenTypes.Float }>
  >;
}

export default codegenNativeComponent<NativeProps>('RajoGlassView');
