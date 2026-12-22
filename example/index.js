import { AppRegistry } from 'react-native';
import { GlassHost } from '@rajolabs/glass';
import App from './src/App';
import { name as appName } from './app.json';

// Menus open over everything, so their host goes around the whole app.
const Root = () => (
  <GlassHost>
    <App />
  </GlassHost>
);

AppRegistry.registerComponent(appName, () => Root);
