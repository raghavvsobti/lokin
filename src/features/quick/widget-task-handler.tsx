'use no memo';
// The widget library calls these components as plain functions, outside React. The React Compiler
// would add hooks to them, and a hook outside React throws, which leaves the widget blank.
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { renderDef } from './widget-views';
import { widgetNamed } from './widgets';

/**
 * Draws the two home screen widgets. Both are static: every cell is an `OPEN_URI` link to
 * `betterish://Do?a=<id>`, so a tap needs no JavaScript here. Android opens the app, and the Do screen
 * runs the action once the person is in.
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const def = widgetNamed(props.widgetInfo.widgetName);
  if (!def) return;
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
      props.renderWidget(renderDef(def));
      break;
    default:
      // WIDGET_DELETED has nothing to clean up. WIDGET_CLICK is only for custom click actions, and every cell opens a link.
      break;
  }
}
