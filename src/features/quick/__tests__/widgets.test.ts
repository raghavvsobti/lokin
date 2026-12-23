import { findAction } from '../actions';
import { QUICK_META } from '../catalog';
import { WIDGETS, cellsOf, rowsOf, widgetNamed } from '../widgets';
import { iconSvg } from '../widget-views';

describe('home screen widget config', () => {
  it('WIDGET-01 every cell opens betterish://Do?a= with a known action id', () => {
    for (const def of WIDGETS) {
      const cells = cellsOf(def);
      expect(cells.length).toBe(def.ids.length);
      for (const c of cells) {
        expect(c.uri).toBe(`betterish://Do?a=${c.id}`);
        expect(findAction(c.id)).toBeDefined();
        expect(c.short.length).toBeLessThanOrEqual(10);
      }
    }
  });

  it('WIDGET-02 shortcuts has the eight cells in order and quick log has the five', () => {
    expect(cellsOf(widgetNamed('LokinShortcuts')!).map((c) => c.id)).toEqual(['water', 'coffee', 'mood', 'note', 'task', 'reminder', 'zen', 'manifest']);
    expect(cellsOf(widgetNamed('LokinQuickLog')!).map((c) => c.id)).toEqual(['water', 'coffee', 'alcohol', 'haircut', 'beard']);
  });

  it('WIDGET-03 rows hold at most `cols` cells and keep the order', () => {
    const shortcuts = widgetNamed('LokinShortcuts')!;
    const rows = rowsOf(cellsOf(shortcuts), shortcuts.cols);
    expect(rows.map((r) => r.length)).toEqual([4, 4]);
    expect(rows.flat().map((c) => c.id)).toEqual(shortcuts.ids);
  });

  it('WIDGET-04 app.json declares both widgets with the names and labels the code draws', () => {
    const app = require('../../../../app.json') as { expo: { plugins: unknown[] } };
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'react-native-android-widget') as [string, { widgets: { name: string; label: string; previewImage: string }[] }];
    expect(plugin[1].widgets.map((w) => [w.name, w.label])).toEqual(WIDGETS.map((w) => [w.name, w.label]));
    expect(WIDGETS.map((w) => w.label)).toEqual(['Betterish shortcuts', 'Betterish quick log']);
    const fs = require('node:fs') as typeof import('node:fs');
    for (const w of plugin[1].widgets) expect(fs.existsSync(`${__dirname}/../../../../${w.previewImage}`)).toBe(true);
  });

  it('WIDGET-05 a cell icon is an svg built from the app icon paths', () => {
    for (const m of QUICK_META) expect(iconSvg(m.icon, '#17140f')).toMatch(/^<svg [^>]*viewBox="0 0 24 24"[^>]*>.+<\/svg>$/);
  });

  it('WIDGET-06 an unknown widget name draws nothing', () => {
    expect(widgetNamed('Nope')).toBeUndefined();
  });
});
