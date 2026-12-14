// The app's entry. It registers the home screen widget task (Android only), then starts Expo Router
// exactly as `expo-router/entry` does. Expo Router's entry is required last.
import { Platform } from 'react-native';

if (Platform.OS === 'android') {
  // Loaded here and not at the top so the web and iOS bundles never touch the widget library.
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { widgetTaskHandler } = require('./src/features/quick/widget-task-handler') as typeof import('./src/features/quick/widget-task-handler');
  registerWidgetTaskHandler(widgetTaskHandler);
}

require('expo-router/entry');
