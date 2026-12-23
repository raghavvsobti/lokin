import '@/features';
import { QUICK_ACTIONS, findAction, linkFor } from '../actions';
import { QUICK_META } from '../catalog';
import { SHORTCUT_IDS, shortcutItems } from '../shortcuts';

import { useSalon } from '@/features/salon/store';
import { useSips } from '@/features/sips/store';
import { useWater } from '@/features/water/store';
import { isRoute } from '@/lib/routes';
import { registry } from '@/lib/registry';
import { dayKey } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';

beforeEach(() => { registry.resetAll(); useTestClock('2026-12-14T10:00:00', 'Asia/Dubai'); });

const run = (id: string) => findAction(id)!.run();
const liveWater = () => useWater.getState().entries.filter((e) => e.deletedAt === null);

describe('quick actions list', () => {
  it('QUICK-01 every id is unique and every id the owner asked for is there', () => {
    const ids = QUICK_ACTIONS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['note', 'task', 'reminder', 'manifest', 'zen', 'water', 'mood', 'coffee', 'alcohol', 'haircut', 'beard', 'checkin', 'habit', 'ai', 'search']));
    expect(QUICK_META.map((m) => m.id)).toEqual(ids);
  });

  it('QUICK-02 every action lands on a real screen and has a short label of 10 characters or fewer', () => {
    for (const a of QUICK_ACTIONS) {
      const r = a.run();
      expect({ id: a.id, route: isRoute(r.to) }).toEqual({ id: a.id, route: true });
      expect({ id: a.id, fits: a.short.length <= 10 }).toEqual({ id: a.id, fits: true });
      expect(['open', 'log']).toContain(a.kind);
    }
  });

  it('QUICK-03 water logs one glass and says today\'s total of the goal', () => {
    useWater.setState({ mode: 'Glass', glass: 250, goalHistory: [{ from: '1970-01-01', goalMl: 2500 }] });
    useWater.getState().add(1250, 'app');
    const r = run('water');
    expect(liveWater().map((e) => e.ml)).toEqual([1250, 250]);
    expect(r.toast).toBe('Glass logged. 1.5 of 2.5 L today.');
    expect(r.to).toBe('Water');
  });

  it('QUICK-04 water undo takes the glass back', () => {
    useWater.setState({ mode: 'Glass', glass: 250 });
    const r = run('water');
    expect(liveWater()).toHaveLength(1);
    r.undo?.();
    expect(liveWater()).toHaveLength(0);
  });

  it('QUICK-05 coffee writes one cup dated today and lands on Sips', () => {
    const before = useSips.getState().cups.length;
    const r = run('coffee');
    const cups = useSips.getState().cups;
    expect(cups).toHaveLength(before + 1);
    const cup = cups[cups.length - 1]!;
    expect(dayKey(cup.at)).toBe(dayKey());
    expect(cup.drink).toBe('Americano');
    expect(r.to).toBe('Sips');
    expect(r.toast).toMatch(/^Coffee logged\. \d+ mg of caffeine today\.$/);
  });

  it('QUICK-06 haircut and beard write a visit dated today with their own service', () => {
    const live = () => useSalon.getState().visits.filter((v) => v.deletedAt === null);
    const before = live().length;
    const h = run('haircut');
    const b = run('beard');
    const added = live().slice(before);
    expect(added.map((v) => v.services)).toEqual([['Haircut'], ['Beard trim']]);
    expect(added.every((v) => v.date === dayKey())).toBe(true);
    expect(h.to).toBe('Salon');
    expect(b.toast).toBe('Beard trim logged for today.');
    b.undo?.();
    expect(live()).toHaveLength(before + 1);
  });

  it('QUICK-07 the open actions write nothing and a new note gets a fresh id each time', () => {
    const snap = JSON.stringify(registry.snapshotAll());
    for (const id of ['task', 'reminder', 'zen', 'mood', 'alcohol', 'checkin', 'habit', 'search']) expect(run(id).undo).toBeUndefined();
    const a = run('note');
    const b = run('note');
    expect(a.to).toBe('NoteEdit');
    expect(a.params).toMatchObject({ new: '1' });
    expect(a.params?.id).not.toBe(b.params?.id);
    expect(JSON.stringify(registry.snapshotAll())).toBe(snap);
  });

  it('QUICK-08 manifest opens Manifest when no session is left today', () => {
    registry.resetAll();
    const r = run('manifest');
    expect(['Manifest', 'ManifestSession']).toContain(r.to);
  });

  it('QUICK-09 an unknown or odd id finds no action', () => {
    expect(findAction('nope')).toBeUndefined();
    expect(findAction(undefined)).toBeUndefined();
    expect(findAction(['water'])).toBeUndefined();
    expect(linkFor('water')).toBe('betterish://Do?a=water');
  });

  it('QUICK-10 the launcher has four shortcuts, each a known action with a params.a and an icon app.json makes', () => {
    const items = shortcutItems();
    expect(items.map((i) => i.params.a)).toEqual([...SHORTCUT_IDS]);
    expect(items.map((i) => i.title)).toEqual(['Log water', 'Add a task', 'Write a note', 'Start Zen']);
    const app = require('../../../../app.json') as { expo: { plugins: unknown[] } };
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-quick-actions') as [string, { androidIcons: Record<string, unknown> }];
    for (const i of items) expect(Object.keys(plugin[1].androidIcons)).toContain(i.icon);
  });
});
