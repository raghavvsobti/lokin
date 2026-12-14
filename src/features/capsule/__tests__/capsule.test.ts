import '@/features';
import { useTestClock } from '../../../../test/clock';
import { planPreview } from '@/lib/notify';
import { registry } from '@/lib/registry';

import { openDay, problem, stateOf, waitLine } from '../logic';
import { liveCapsules, useCapsule } from '../store';

describe('time capsule', () => {
  beforeEach(() => { registry.resetAll(); useTestClock('2026-12-14T10:00:00', 'Asia/Dubai'); });

  it('SPECIAL-Capsule-01 a letter is sealed until its day, then ready, then opened', () => {
    expect(openDay('2026-12-14', '1 month')).toBe('2027-01-13');
    expect(stateOf({ openOn: '2027-01-13', openedAt: null }, '2026-12-14')).toBe('sealed');
    expect(stateOf({ openOn: '2026-12-14', openedAt: null }, '2026-12-14')).toBe('ready');
    expect(stateOf({ openOn: '2026-12-14', openedAt: 5 }, '2026-12-14')).toBe('opened');
    expect(waitLine({ openOn: '2026-12-24', openedAt: null }, '2026-12-14')).toBe('Opens in 10 days');
    expect(waitLine({ openOn: '2027-06-14', openedAt: null }, '2026-12-14')).toBe('Opens in 6 months');
    expect(problem('  ')).toBe('Write a line or two first.');
  });

  it('SPECIAL-Capsule-02 a sealed letter cannot be opened early', () => {
    const id = useCapsule.getState().seal('Hello you', '2027-01-13');
    useCapsule.getState().open(id);
    expect(liveCapsules(useCapsule.getState())[0]!.openedAt).toBeNull();
    useTestClock('2027-01-13T10:00:00', 'Asia/Dubai');
    useCapsule.getState().open(id);
    expect(liveCapsules(useCapsule.getState())[0]!.openedAt).not.toBeNull();
  });

  it('SPECIAL-Capsule-03 a ping is planned for 9 am on the day it opens', () => {
    const id = useCapsule.getState().seal('Hello you', '2026-12-20');
    const p = planPreview(Date.now()).find((o) => o.key === `capsule:${id}`)!;
    expect(p.title).toBe('A letter from past you');
    expect(new Date(p.at).toISOString()).toBe('2026-12-20T05:00:00.000Z');
  });
});
