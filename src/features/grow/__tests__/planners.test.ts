import { registry } from '@/lib/registry';
import { useTestClock } from '../../../../test/clock';
import { addSkill } from '../actions';
import { planGrow } from '../planners';
import { useGrow } from '../store';

const D = '2026-12-10';
const EVERY = [true, true, true, true, true, true, true];

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${D}T09:00`);
});

describe('skill nudges (Goals Skill tab writes here)', () => {
  it('GROW-Grow-03 addSkill from Goals keeps practice per week and the nudge instead of dropping them', () => {
    const id = addSkill({ name: 'Chess', targetHours: 20, perWeek: 3, nudge: { min: 18 * 60, days: EVERY } });
    expect(useGrow.getState().skills.find((s) => s.id === id)).toMatchObject({ perWeek: 3, nudge: { min: 18 * 60, days: EVERY } });
  });

  it('GROW-Grow-03 a nudge every day is one daily goal ping that opens Grow, and today is skipped once practised', () => {
    const id = addSkill({ name: 'Chess', targetHours: 20, perWeek: 0, nudge: { min: 18 * 60, days: EVERY } });
    const reqs = planGrow(useGrow.getState(), Date.now());
    expect(reqs).toEqual([expect.objectContaining({ kind: 'goal', ownerId: id, when: { type: 'daily', min: 18 * 60 }, title: 'Chess', to: 'Grow' })]);
    expect(reqs[0].skip).toBeUndefined();
    useGrow.getState().logPractice(id, 20, D);
    expect(planGrow(useGrow.getState(), Date.now())[0].skip).toEqual([D]);
  });

  it('GROW-Grow-03 weekday nudges become a weekly ping, and skills with no nudge or deleted make none', () => {
    const id = addSkill({ name: 'Chess', targetHours: 20, perWeek: 0, nudge: { min: 7 * 60, days: [true, false, true, false, false, false, false] } });
    addSkill({ name: 'Piano', targetHours: 20, perWeek: 0, nudge: null });
    expect(planGrow(useGrow.getState(), Date.now()).map((r) => r.when)).toEqual([{ type: 'weekly', days: [0, 2], min: 7 * 60 }]);
    useGrow.getState().removeSkill(id);
    expect(planGrow(useGrow.getState(), Date.now())).toEqual([]);
  });
});
