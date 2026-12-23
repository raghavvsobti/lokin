import { QUICK_META, linkFor, type QuickMeta } from './catalog';

/** The brand colours a widget uses. A widget cannot read the app theme. */
export const WIDGET_COLORS = {
  light: { paper: '#efe8da', cell: '#fbf8f1', line: '#ddd3bf', ink: '#17140f', accent: '#ff5c39' },
  dark: { paper: '#17140f', cell: '#28241e', line: '#34302a', ink: '#efe8da', accent: '#ff5c39' },
} as const;

export type WidgetDef = {
  /** The Java class and the key in the task handler. Must match `app.json`. */
  name: string;
  /** Shown in the widget picker. Must match `app.json`. */
  label: string;
  description: string;
  /** Action ids, in reading order. */
  ids: readonly string[];
  cols: number;
};

export const WIDGETS: readonly WidgetDef[] = [
  {
    name: 'LokinShortcuts', label: 'Betterish shortcuts', cols: 4,
    description: 'Water, coffee, mood, a note, a task, a reminder, Zen and manifest. One tap each.',
    ids: ['water', 'coffee', 'mood', 'note', 'task', 'reminder', 'zen', 'manifest'],
  },
  {
    name: 'LokinQuickLog', label: 'Betterish quick log', cols: 5,
    description: 'Log water, a coffee, a drink, a haircut or a beard trim in one tap.',
    ids: ['water', 'coffee', 'alcohol', 'haircut', 'beard'],
  },
];

/** One cell of a widget: what it shows and the link a tap opens. */
export type WidgetCell = QuickMeta & { uri: string };

/** The cells of one widget, in order. An id that is not a quick action is dropped. */
export function cellsOf(def: WidgetDef): WidgetCell[] {
  return def.ids.flatMap((id) => {
    const m = QUICK_META.find((x) => x.id === id);
    return m ? [{ ...m, uri: linkFor(m.id) }] : [];
  });
}

/** Cells grouped into rows of `cols`. */
export function rowsOf(cells: readonly WidgetCell[], cols: number): WidgetCell[][] {
  const out: WidgetCell[][] = [];
  for (let i = 0; i < cells.length; i += cols) out.push(cells.slice(i, i + cols));
  return out;
}

export const widgetNamed = (name: string): WidgetDef | undefined => WIDGETS.find((w) => w.name === name);
