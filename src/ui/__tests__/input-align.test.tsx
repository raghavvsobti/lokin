import { StyleSheet } from 'react-native';

import { Field, inputStyle } from '@/ui';
import { renderScreen, screen } from '../../../test/render';

type Entry = { name: string; isDirectory(): boolean };
const fs = require('fs') as { readFileSync(p: string, e: 'utf8'): string; readdirSync(p: string, o: { withFileTypes: true }): Entry[] };
const path = require('path') as { join(...p: string[]): string; relative(a: string, b: string): string };
const SRC = path.join(__dirname, '..', '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__tests__') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (p.endsWith('.tsx')) out.push(p);
  }
  return out;
}

describe('inputs line up with their labels', () => {
  it('UI-Input-01 a one-line input is centred with no line height and no font padding; many lines start at the top', () => {
    expect(inputStyle('#000', 15, 20, false)).toMatchObject({ textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 0 });
    expect(inputStyle('#000', 15, 20, false).lineHeight).toBeUndefined();
    expect(inputStyle('#000', 15, 20, true)).toMatchObject({ textAlignVertical: 'top', lineHeight: 20 });
  });

  it('UI-Input-02 Field picks the one-line style unless it is multiline', async () => {
    await renderScreen(<><Field accessibilityLabel="one" /><Field accessibilityLabel="many" multiline /></>);
    expect(StyleSheet.flatten(screen.getByLabelText('one').props.style)).toMatchObject({ textAlignVertical: 'center' });
    expect(StyleSheet.flatten(screen.getByLabelText('many').props.style)).toMatchObject({ textAlignVertical: 'top' });
  });

  it('UI-Input-03 every raw one-line TextInput in the app sets its own vertical centre or uses inputStyle', () => {
    const bad: string[] = [];
    for (const f of walk(SRC)) {
      const src = fs.readFileSync(f, 'utf8');
      for (const m of src.matchAll(/<TextInput\b[\s\S]*?\/>/g)) {
        const tag = m[0];
        if (/\bmultiline\b(?!=\{false\})/.test(tag)) continue;
        if (/inputStyle\(|textAlignVertical: 'center'/.test(tag)) continue;
        bad.push(`${path.relative(SRC, f)}: ${tag.slice(0, 60)}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
