'use no memo';
// The widget library calls these components as plain functions, outside React. The React Compiler
// would add hooks to them, and a hook outside React throws, which leaves the widget blank.
import { FlexWidget, SvgWidget, TextWidget } from 'react-native-android-widget';

import { ICONS } from '@/ui/icon-paths';

import { WIDGET_COLORS, cellsOf, rowsOf, type WidgetCell, type WidgetDef } from './widgets';

type Colors = (typeof WIDGET_COLORS)['light'] | (typeof WIDGET_COLORS)['dark'];

/** A 24x24 line icon from the app's icon set as an SVG string. */
export function iconSvg(name: WidgetCell['icon'], color: string, d?: string): string {
  return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d ?? ICONS[name]}</svg>`;
}

function Cell({ cell, c }: { cell: WidgetCell; c: Colors }) {
  return (
    <FlexWidget
      clickAction="OPEN_URI" clickActionData={{ uri: cell.uri }} accessibilityLabel={cell.label}
      style={{ flex: 1, height: 'match_parent', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: c.cell, borderRadius: 18, borderWidth: 1, borderColor: c.line }}
    >
      <FlexWidget style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: cell.tone as `#${string}`, borderWidth: 2, borderColor: '#17140f', alignItems: 'center', justifyContent: 'center' }}>
        <SvgWidget svg={iconSvg(cell.icon, '#17140f', cell.d)} style={{ width: 22, height: 22 }} />
      </FlexWidget>
      <TextWidget text={cell.short} style={{ fontSize: 12, fontWeight: '600', color: c.ink, marginTop: 4 }} />
    </FlexWidget>
  );
}

function Body({ def, c }: { def: WidgetDef; c: Colors }) {
  const rows = rowsOf(cellsOf(def), def.cols);
  return (
    <FlexWidget style={{ height: 'match_parent', width: 'match_parent', flexDirection: 'column', padding: 8, backgroundColor: c.paper, borderRadius: 24, flexGap: 8 }}>
      {rows.map((row, r) => (
        <FlexWidget key={r} style={{ flex: 1, width: 'match_parent', flexDirection: 'row', flexGap: 8 }}>
          {row.map((cell) => <Cell key={cell.id} cell={cell} c={c} />)}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** A widget in both looks. Android picks by the phone's theme. */
export function renderDef(def: WidgetDef) {
  return { light: <Body def={def} c={WIDGET_COLORS.light} />, dark: <Body def={def} c={WIDGET_COLORS.dark} /> };
}
