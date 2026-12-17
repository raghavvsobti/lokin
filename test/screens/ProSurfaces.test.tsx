import '@/features';

import { StyleSheet } from 'react-native';

import { StickerGrid, type Sticker } from '@/features/stash/Sticker';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { applyHero, HERO, TINT, THEMES } from '@/theme';
import { Hero, T } from '@/ui';
import { renderScreen, screen } from '../render';

const items: Sticker[] = [
  { key: 'a', icon: 'laptop', title: 'Tech flex', trail: '4', to: 'Gadgets', bg: HERO.sky },
  { key: 'b', icon: 'lock', title: 'The vault', trail: '5 docs', to: 'Vault', bg: 'ink' },
];
const use = (theme: 'slate' | 'bodega') => useSettings.setState({ ...empty(), mode: 'local', onboarded: true, theme });
/** Every style an element and its parents carry, flattened, outermost last. */
const stylesUp = (node: ReturnType<typeof screen.getByText>) => {
  const out: Record<string, unknown>[] = [];
  for (let n: typeof node | null = node; n; n = n.parent) out.push((StyleSheet.flatten(n.props.style) ?? {}) as Record<string, unknown>);
  return out;
};

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
});
afterAll(() => { applyHero('bodega'); });

describe('professional themes keep every surface plain', () => {
  it('PRO-SURF-01 a hero block is a card in the theme card colour, never a colour fill', async () => {
    use('slate');
    await renderScreen(<Hero bg="#ff00aa"><T>Who to ping</T></Hero>);
    const all = stylesUp(screen.getByText('Who to ping'));
    expect(all.some((s) => s.backgroundColor === '#ff00aa')).toBe(false);
    expect(all.some((s) => s.backgroundColor === THEMES.slate.light.card)).toBe(true);
  });

  it('PRO-SURF-02 Bodega keeps the colour fill', async () => {
    use('bodega');
    await renderScreen(<Hero bg="#ff00aa"><T>Who to ping</T></Hero>);
    expect(stylesUp(screen.getByText('Who to ping')).some((s) => s.backgroundColor === '#ff00aa')).toBe(true);
  });

  it('PRO-SURF-03 stash tiles sit straight on card colour, the vault included', async () => {
    use('slate');
    await renderScreen(<StickerGrid items={items} />);
    for (const title of ['Tech flex', 'The vault']) {
      const all = stylesUp(screen.getByText(title));
      expect(all.some((s) => s.backgroundColor === THEMES.slate.light.card)).toBe(true);
      expect(all.some((s) => Array.isArray(s.transform) && s.transform.some((t) => 'rotate' in (t as object)))).toBe(false);
    }
  });

  it('PRO-SURF-04 picture tiles use the theme neutrals, and the warm tints come back with Bodega', () => {
    applyHero('slate');
    expect(TINT).toHaveLength(6);
    expect(TINT.every((t) => (Object.values(THEMES.slate.hero) as string[]).includes(t))).toBe(true);
    applyHero('bodega');
    expect(TINT[0]).toBe('#f2e3c9');
  });
});
