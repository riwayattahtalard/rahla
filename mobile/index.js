import { Platform } from 'react-native';
import { registerRootComponent } from 'expo';

import App from './App';

// Web: browser stand-ins (dialogs) before anything renders.
if (Platform.OS === 'web') require('./src/web/setup');

// Home-screen widgets (Android): Android wakes this handler to draw them, even
// when the app isn't open. Registered before the app itself.
if (Platform.OS === 'android') {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  const { widgetTaskHandler } = require('./src/widgets/taskHandler');
  registerWidgetTaskHandler(widgetTaskHandler);
}

// Season data and announcements in the background (our own push). The task
// must be defined at load time, before the app renders.
require('./src/backgroundTask');

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
