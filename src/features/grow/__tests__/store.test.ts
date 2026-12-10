import { deepEqual } from '@/lib/deep';
import { stat } from '@/lib/stats';
import { registry } from '@/lib/registry';
import { useTestClock } from '../../../../test/clock';
import { progressOf, totalHours, type Skill, type Topic } from '../logic';
import { toV2, useGrow } from '../store';
import '../selectors';

const D = '2026-12-10';

beforeEach(() => {
  registry.resetAll();
  useTestClock(`${D}T09:00`);
});

describe('grow store', () => {
  it('GROW-Grow-01 a fresh store holds no skills and no sample names', () => {
    const s = useGrow.getState();
    expect(s.skills).toEqual([]);
    expect(JSON.stringify(useGrow.getState().topics)).not.toMatch(/Guitar|planes/);
  });

  it('GROW-Grow-05 logging 45 minutes makes the skillHours stat 0.75 and undo reverts it', () => {
    const id = useGrow.getState().addSkill('Guitar', 20);
    const log = useGrow.getState().logPractice(id, 45, D);
    expect(stat('grow.skillHours', { skillId: id })).toBeCloseTo(0.75);
    useGrow.getState().removeLog(log);
    expect(stat('grow.skillHours', { skillId: id })).toBe(0);
    useGrow.getState().restoreLog(log);
    expect(stat('grow.skillHours', { skillId: id })).toBeCloseTo(0.75);
  });

  it('GROW-Grow-15 deleting a skill and a topic soft deletes them and the stats drop', () => {
    const sk = useGrow.getState().addSkill('Guitar', 20);
    const tp = useGrow.getState().addTopic('Why is the sky blue?', 5);
    expect(stat('grow.skillCount')).toBe(1);
    useGrow.getState().removeSkill(sk);
    useGrow.getState().removeTopic(tp);
    expect(stat('grow.skillCount')).toBe(0);
    expect(useGrow.getState().skills[0].deletedAt).not.toBeNull();
    expect(useGrow.getState().topics[0].deletedAt).not.toBeNull();
  });

  it('GROW-Grow-16 skillCount goes 1 then 0 when a skill is added and deleted', () => {
    expect(stat('grow.skillCount')).toBe(0);
    const id = useGrow.getState().addSkill('Spanish', 10);
    expect(stat('grow.skillCount')).toBe(1);
    useGrow.getState().removeSkill(id);
    expect(stat('grow.skillCount')).toBe(0);
  });

  it('GROW-Grow-11 mark done writes learnedOn today, and only today can be reopened', () => {
    const id = useGrow.getState().addTopic('Bread', 5);
    useGrow.getState().markLearned(id, D);
    expect(useGrow.getState().topics[0].learnedOn).toBe(D);
    expect(useGrow.getState().unlearn(id, '2026-12-11')).toBe(false);
    expect(useGrow.getState().topics[0].learnedOn).toBe(D);
    expect(useGrow.getState().unlearn(id, D)).toBe(true);
    expect(useGrow.getState().topics[0].learnedOn).toBeNull();
  });

  it('GROW-Grow-12 learn it again adds a fresh copy and leaves the old date', () => {
    const id = useGrow.getState().addTopic('Bread', 5);
    useGrow.getState().markLearned(id, '2026-12-01');
    const copy = useGrow.getState().learnAgain(id);
    const topics = useGrow.getState().topics;
    expect(topics).toHaveLength(2);
    expect(topics.find((t) => t.id === id)?.learnedOn).toBe('2026-12-01');
    expect(topics.find((t) => t.id === copy)?.learnedOn).toBeNull();
  });

  it('GROW-Grow-14 a 120 character title is kept in full', () => {
    const title = 'x'.repeat(120);
    useGrow.getState().addTopic(title, 10);
    expect(useGrow.getState().topics[0].title).toHaveLength(120);
  });

  it('GROW-Grow-08 the demo seed is the artboard sample with logs that sum to the sample hours', () => {
    registry.get('grow')?.applySeed(Date.now());
    expect(stat('grow.skillCount')).toBe(3);
    const guitar = useGrow.getState().skills.find((s) => s.name === 'Guitar');
    expect(stat('grow.skillHours', { skillId: guitar?.id ?? '' })).toBe(12);
  });
});

describe('grow migration', () => {
  const ctx = { now: Date.UTC(2026, 11, 10, 9), dropSeed: <T,>(l: T[], seed: T[]) => l.filter((row) => !seed.some((x) => deepEqual(x, row))) };
  const v1Skills = [
    { id: 'guitar', name: 'Guitar', hours: 12, target: 20 },
    { id: 'cooking', name: 'Cooking', hours: 7, target: 20 },
    { id: 'spanish', name: 'Spanish', hours: 4, target: 20 },
  ];
  const v1Topics = [
    { id: 't1', title: 'How do planes stay up?', mins: 10 },
    { id: 't2', title: 'Why is the sky blue?', mins: 5 },
    { id: 't3', title: 'How does compound interest work?', mins: 10 },
    { id: 't4', title: 'What makes bread rise?', mins: 5 },
    { id: 't5', title: 'How do vaccines train the body?', mins: 15 },
  ];

  it('GROW-Grow-19 saidOn is dropped and untouched sample rows are dropped', () => {
    const out = toV2({ skills: v1Skills, topics: v1Topics, saidOn: '2026-12-09' }, ctx as never) as Record<string, unknown>;
    expect(out).not.toHaveProperty('saidOn');
    expect(out.skills).toEqual([]);
    expect(out.topics).toEqual([]);
    expect(out.logs).toEqual([]);
  });

  it('GROW-Grow-19 a skill the user changed, and a topic they finished, are kept and converted', () => {
    const out = toV2({
      skills: [{ ...v1Skills[0], hours: 14 }, { id: 'mine', name: 'Chess', hours: 3, target: 10 }],
      topics: [{ ...v1Topics[0], doneOn: '2026-12-02' }],
      saidOn: '',
    }, ctx as never) as { skills: { id: string; targetHours: number }[]; logs: { skillId: string; minutes: number }[]; topics: { learnedOn: string }[] };
    expect(out.skills.map((s) => s.id)).toEqual(['guitar', 'mine']);
    expect(out.skills[1].targetHours).toBe(10);
    expect(out.topics[0].learnedOn).toBe('2026-12-02');
  });

  it('FOUND-Store-08 old hours stay on the skill as prior minutes and make no practice log', () => {
    const out = toV2({ skills: [{ id: 'mine', name: 'Chess', hours: 3, target: 10 }] }, ctx as never) as { skills: Skill[]; logs: unknown[] };
    expect(out.logs).toEqual([]);
    expect(out.skills[0]).toMatchObject({ id: 'mine', priorMinutes: 180 });
    expect(totalHours(out.skills[0], [])).toBe(3);
    expect(progressOf(totalHours(out.skills[0], []), 10).label).toBe('3 of 10 hours');
  });

  it('FOUND-Store-08 a v1 store holding only user topics (sample keys already gone) still converts them', () => {
    const out = toV2({ topics: [{ id: 'u1', title: 'Tides', mins: 5 }] }, ctx as never) as { skills: unknown[]; topics: Topic[] };
    expect(out.skills).toEqual([]);
    expect(out.topics[0]).toMatchObject({ id: 'u1', title: 'Tides', learnedOn: null, sort: 0, link: null, note: '', deletedAt: null });
  });

  it('GROW-Grow-05 prior minutes count in the skillHours stat without a range and not inside a range', () => {
    useGrow.setState({ skills: [{ id: 'k', name: 'Chess', targetHours: 10, priorMinutes: 120, createdAt: 1, updatedAt: 1, deletedAt: null }] });
    useGrow.getState().logPractice('k', 30, D);
    expect(stat('grow.skillHours', { skillId: 'k' })).toBeCloseTo(2.5);
    expect(stat('grow.skillHours', { skillId: 'k', range: { from: D, to: D } })).toBeCloseTo(0.5);
  });
});
