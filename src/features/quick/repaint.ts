import { Platform } from 'react-native';

import { WIDGETS } from './widgets';

/**
 * Redraws every Betterish widget on the home screen. Called when the app opens, so a widget that was
 * left blank by an older build, or that Android never got round to drawing, fills in.
 */
export function repaintWidgets(): void {
  if (Platform.OS !== 'android') return;
  try {
    const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
    const { renderDef } = require('./widget-views') as typeof import('./widget-views');
    for (const def of WIDGETS) void requestWidgetUpdate({ widgetName: def.name, renderWidget: () => renderDef(def) }).catch(() => undefined);
  } catch {
    // A build without the widget library has no widgets to redraw.
  }
}
