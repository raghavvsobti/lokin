import '@/features';
import { registry } from '@/lib/registry';
import type { Day } from '@/lib/time';

import { makeHabit, tickOn } from './helpers';
import { pastDays } from '../past';
import { stepCount, useStops } from '../stops';

const D = '2026-12-10' as Day;

describe('stop extras', () => {
  beforeEach(() => registry.resetAll());

  it('GRIND-Steps-01 steps are added, ticked per day and counted', () => {
    const s = useStops.getState();
    s.addStep('gym', ' Warm up ');
    s.addStep('gym', 'Lift');
    s.addStep('gym', '   ');
    const [a, b] = useStops.getState().steps.gym!;
    expect([a!.text, b!.text]).toEqual(['Warm up', 'Lift']);
    expect(s.toggleStep('gym', a!.id, D)).toBe(false);
    expect(stepCount(useStops.getState(), 'gym', D)).toEqual({ done: 1, total: 2 });
    expect(stepCount(useStops.getState(), 'gym', '2026-12-11' as Day)).toEqual({ done: 0, total: 2 });
  });

  it('GRIND-Steps-02 ticking the last step says so, unticking does not', () => {
    const s = useStops.getState();
    s.addStep('gym', 'Warm up');
    s.addStep('gym', 'Lift');
    const [a, b] = useStops.getState().steps.gym!;
    s.toggleStep('gym', a!.id, D);
    expect(s.toggleStep('gym', b!.id, D)).toBe(true);
    expect(s.toggleStep('gym', b!.id, D)).toBe(false);
  });

  it('GRIND-Steps-03 a removed step stops counting, and a note is kept', () => {
    const s = useStops.getState();
    s.addStep('gym', 'Warm up');
    s.addStep('gym', 'Lift');
    const [a] = useStops.getState().steps.gym!;
    s.toggleStep('gym', a!.id, D);
    s.removeStep('gym', a!.id);
    expect(stepCount(useStops.getState(), 'gym', D)).toEqual({ done: 0, total: 1 });
    s.setNote('gym', 'Carry a towel');
    expect(useStops.getState().notes.gym).toBe('Carry a towel');
  });

  it('GRIND-Past-01 past days list the stops of that day, newest first, with what was done', () => {
    const habits = [
      makeHabit({ id: 'gym', name: 'Gym', time: 420, activeFrom: '2026-12-07' as Day, flameFrom: '2026-12-07' as Day }),
      makeHabit({ id: 'read', name: 'Read', time: 1290, activeFrom: '2026-12-07' as Day, flameFrom: '2026-12-07' as Day }),
    ];
    const hist = { habits, ticks: [tickOn('gym', '2026-12-09' as Day), tickOn('read', '2026-12-09' as Day), tickOn('gym', '2026-12-08' as Day)], snapshots: [], skips: [], target: 'all' as const };
    const days = pastDays(hist, habits, {}, D, 14);
    expect(days.map((d) => d.day)).toEqual(['2026-12-09', '2026-12-08', '2026-12-07']);
    expect(days[0]).toMatchObject({ done: 2, total: 2, state: 'lit' });
    expect(days[1]!.stops).toEqual([{ id: 'gym', name: 'Gym', time: 420, done: true }, { id: 'read', name: 'Read', time: 1290, done: false }]);
    expect(days[2]).toMatchObject({ done: 0, total: 2 });
  });
});
