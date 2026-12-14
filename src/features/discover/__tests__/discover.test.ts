import '@/features';
import { useTestClock } from '../../../../test/clock';
import { ROUTES } from '@/lib/routes';
import { registry } from '@/lib/registry';

import { canHide, FEATURES, isOn, sections, shortcuts, tipFor, visible } from '../catalog';
import { useDiscover } from '../store';

describe('discover', () => {
  beforeEach(() => { registry.resetAll(); useTestClock('2026-12-14T10:00:00', 'Asia/Dubai'); });

  it('FIND-Catalog-01 every place is a real screen, listed once', () => {
    const ids = FEATURES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(ROUTES).toContain(id);
  });

  it('FIND-Catalog-02 switching a place off hides it; core places stay', () => {
    const d = useDiscover.getState();
    d.setOn('Fast', false);
    d.setOn('Settings', false);
    const off = useDiscover.getState().off;
    expect(off).toEqual(['Fast']);
    expect(isOn(off, 'Fast')).toBe(false);
    expect(isOn(off, 'Settings')).toBe(true);
    expect(isOn(off, 'HabitAdd')).toBe(true);
    expect(visible(off).some((f) => f.id === 'Fast')).toBe(false);
    expect(canHide('Search')).toBe(false);
    expect(sections(off).map((s) => s.label)).toEqual(['Today', 'Squad', 'Glow', 'Brain', 'Stash', 'The app']);
  });

  it('FIND-Tip-01 the tip is a place never opened, the same all day, and stops after a skip', () => {
    const base = { off: [] as string[], opened: {} as Record<string, number>, skipped: [] as string[], tips: true };
    const a = tipFor(base, '2026-12-14')!;
    expect(tipFor(base, '2026-12-14')!.id).toBe(a.id);
    expect(a.core).toBeFalsy();
    expect(tipFor({ ...base, opened: { [a.id]: 1 } }, '2026-12-14')!.id).not.toBe(a.id);
    expect(tipFor({ ...base, skipped: [a.id] }, '2026-12-14')!.id).not.toBe(a.id);
    expect(tipFor({ ...base, off: [a.id] }, '2026-12-14')!.id).not.toBe(a.id);
    expect(tipFor({ ...base, tips: false }, '2026-12-14')).toBeNull();
    const all = Object.fromEntries(FEATURES.map((f) => [f.id, 1]));
    expect(tipFor({ ...base, opened: all }, '2026-12-14')).toBeNull();
  });

  it('FIND-Pins-01 shortcuts are pins first, then recents, never a switched-off place', () => {
    const d = useDiscover.getState();
    d.togglePin('Vault');
    d.markOpened('Water');
    d.markOpened('NotAScreen');
    useTestClock('2026-12-14T11:00:00', 'Asia/Dubai');
    d.markOpened('Sips');
    d.markOpened('Settings');
    expect(shortcuts(useDiscover.getState()).map((f) => f.id)).toEqual(['Vault', 'Sips', 'Water']);
    d.setOn('Vault', false);
    expect(useDiscover.getState().pins).toEqual([]);
    expect(shortcuts(useDiscover.getState()).map((f) => f.id)).toEqual(['Sips', 'Water']);
  });

  it('FIND-Pins-02 at most six pins', () => {
    const d = useDiscover.getState();
    for (const id of ['Water', 'Todo', 'Calendar', 'Notes', 'Vault', 'Sips']) expect(d.togglePin(id)).toBe(true);
    expect(d.togglePin('Fast')).toBe(false);
    expect(d.togglePin('Water')).toBe(true);
    expect(useDiscover.getState().pins).toHaveLength(5);
  });
});
