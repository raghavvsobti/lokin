import { buildBrief, type BriefInput } from '../brief';

const base = (o: Partial<BriefInput> = {}): BriefInput => ({
  habits: [], tomorrowHabits: [], mode: null, restDay: false, streak: { n: 0, lit: false, needed: 3, done: 0, freezes: 0 }, events: [], tomorrowEvent: null,
  mainQuest: null, tasksDue: 0, tasksLate: 0, remindersDue: 0, medicine: null, dosesOpen: null, call: null, birthdayToday: null, birthdayTomorrow: null, water: null, habitCount: 3, ...o,
});
const h = (id: string, name: string, time: number, done = false) => ({ id, name, time, done });
const GYM = h('gym', 'Gym', 420);
const OFFICE = h('office', 'Office', 600);
const text = (b: ReturnType<typeof buildBrief>) => b.lines.map((l) => l.text);

describe('Brief', () => {
  it('TODAY-Brief-01 morning habit line', () => {
    expect(text(buildBrief('morning', base({ habits: [GYM, OFFICE] }), 365))[0]).toBe('Gym at 7:00, then office.');
  });
  it('TODAY-Brief-02 sorted by time, not list order', () => {
    expect(text(buildBrief('morning', base({ habits: [OFFICE, GYM] }), 365))[0]).toBe('Gym at 7:00, then office.');
  });
  it('TODAY-Brief-03 past and done habits are not listed', () => {
    expect(text(buildBrief('morning', base({ habits: [{ ...GYM, done: true }] }), 900)).join()).not.toMatch(/Gym/);
  });
  it('TODAY-Brief-04 one habit left', () => {
    expect(text(buildBrief('morning', base({ habits: [GYM] }), 365))[0]).toBe('Gym at 7:00.');
  });
  it('TODAY-Brief-05 main quest steps left', () => {
    expect(text(buildBrief('morning', base({ mainQuest: { id: 't', title: 'Renew passport', stepsLeft: 3 } }), 365))).toContain('Main quest: Renew passport, 3 steps left.');
  });
  it('TODAY-Brief-06 one task due', () => {
    expect(text(buildBrief('morning', base({ tasksDue: 1 }), 365))).toContain('1 task due today.');
    expect(text(buildBrief('morning', base({ tasksDue: 2, tasksLate: 1 }), 365))).toContain('2 tasks due today. 1 late.');
  });
  it('TODAY-Brief-07 ghosted, pronoun', () => {
    expect(text(buildBrief('morning', base({ call: { name: 'Asha', pronoun: null } }), 365))).toContain('Asha thinks you ghosted them.');
    expect(text(buildBrief('morning', base({ call: { name: 'Asha', pronoun: 'her' } }), 365))).toContain('Asha thinks you ghosted her.');
  });
  it('TODAY-Brief-08 birthday tomorrow and TODAY-Brief-10 today', () => {
    expect(text(buildBrief('morning', base({ birthdayTomorrow: 'Rohan' }), 365))).toContain('Rohan turns a year older at midnight.');
    expect(text(buildBrief('morning', base({ birthdayToday: 'Rohan' }), 365))).toContain("It's Rohan's birthday today.");
  });
  it('TODAY-Brief-11 no habits', () => {
    const b = buildBrief('morning', base({ habitCount: 0 }), 365);
    expect(text(b)).toEqual(['Nothing planned yet. Add a habit.']);
    expect(b.cta.label).toBe('Add a habit');
  });
  it('TODAY-Brief-12/13 streak lit with plural', () => {
    expect(text(buildBrief('night', base({ streak: { n: 1, lit: true, needed: 3, done: 3, freezes: 0 } }), 1300))[0]).toBe('Streak is lit. 1 day strong.');
    expect(text(buildBrief('night', base({ streak: { n: 24, lit: true, needed: 3, done: 3, freezes: 0 } }), 1300))[0]).toBe('Streak is lit. 24 days strong.');
  });
  it('TODAY-Brief-14/15 not lit yet', () => {
    expect(text(buildBrief('night', base({ streak: { n: 4, lit: false, needed: 3, done: 2, freezes: 0 } }), 1300))[0]).toBe('Streak is not lit yet. One more tick.');
    expect(text(buildBrief('night', base({ streak: { n: 4, lit: false, needed: 3, done: 0, freezes: 1 } }), 1300))[0]).toBe('Streak is not lit yet. 3 more ticks. A freeze has your back.');
  });
  it('TODAY-Brief-16 rest day', () => {
    expect(text(buildBrief('night', base({ restDay: true }), 1300))[0]).toBe('Rest day. Streak is safe.');
  });
  it('TODAY-Brief-17/18 open habits', () => {
    const two = [h('o', 'Office', 600), h('r', 'Read', 1290)];
    expect(text(buildBrief('night', base({ habits: two }), 1300))).toContain('Office and read are still open.');
    const five = ['A', 'B', 'C', 'D', 'E'].map((n, i) => h(n, n, 400 + i));
    expect(text(buildBrief('night', base({ habits: five }), 1300))).toContain('A, b and 3 more are still open.');
    expect(text(buildBrief('night', base({ habits: [two[0]] }), 1300))).toContain('Office is still open.');
  });
  it('TODAY-Brief-19/20/21 water', () => {
    expect(text(buildBrief('night', base({ water: { goalMl: 2500, drunkMl: 1250 } }), 1300))).toContain('1.25 litres of water to go.');
    expect(text(buildBrief('night', base({ water: { goalMl: 2500, drunkMl: 1500 } }), 1300))).toContain('1 litre of water to go.');
    expect(text(buildBrief('night', base({ water: { goalMl: 2500, drunkMl: 2500 } }), 1300))).toContain('Water goal done.');
  });
  it('TODAY-Brief-22 tomorrow starts with an event', () => {
    const b = buildBrief('night', base({ tomorrowHabits: [{ name: 'Wake', time: 360 }], tomorrowEvent: { title: 'Flight', time: 330 } }), 1300);
    expect(text(b)).toContain('Tomorrow starts with Flight at 5:30 am.');
    expect(text(buildBrief('night', base({ tomorrowHabits: [{ name: 'Wake', time: 360 }] }), 1300))).toContain('Tomorrow starts at 6:00 am.');
  });
  it('TODAY-Brief-23 at most five lines, in order', () => {
    const b = buildBrief('morning', base({
      mode: { name: 'Travel', sub: 'Travel day. Gym and office rest.' }, habits: [GYM], events: [{ title: 'Dentist', time: 600 }, { title: 'Lunch', time: null }],
      mainQuest: { id: 't', title: 'X', stepsLeft: 1 }, call: { name: 'Asha', pronoun: null }, birthdayTomorrow: 'Rohan',
    }), 365);
    expect(b.lines).toHaveLength(5);
    expect(b.lines.map((l) => l.id)).toEqual(['M1', 'M2', 'M3-0', 'M3-1', 'M4']);
  });
  it('TODAY-Brief-29 a line that throws is dropped', () => {
    const bad = base({ habits: [GYM] });
    Object.defineProperty(bad, 'events', { get() { throw new Error('x'); } });
    const b = buildBrief('morning', bad, 365);
    expect(text(b)).toEqual(['Gym at 7:00.']);
  });
  it('TODAY-Brief-30 mode day with everything paused', () => {
    const m = buildBrief('morning', base({ mode: { name: 'Sick', sub: 'Sick day. Everything rests.' }, habits: [] }), 365);
    expect(text(m)).toEqual(['Sick day. Everything rests.']);
  });
  it('an empty morning says so', () => {
    expect(text(buildBrief('morning', base(), 365))).toEqual(['Clear day. Make it count.']);
  });
  it('night sub counts habits scheduled today', () => {
    expect(buildBrief('night', base({ habits: [GYM, { ...OFFICE, done: true }] }), 1300).sub).toBe('1 of 2 done');
  });
});

describe('Brief, one row each', () => {
  it('TODAY-Brief-10 birthday today', () => {
    expect(text(buildBrief('morning', base({ birthdayToday: 'Rohan' }), 365))).toContain("It's Rohan's birthday today.");
  });
  it('TODAY-Brief-13 lit for 24 days says days', () => {
    expect(text(buildBrief('night', base({ streak: { n: 24, lit: true, needed: 3, done: 3, freezes: 0 } }), 1300))[0]).toBe('Streak is lit. 24 days strong.');
  });
  it('TODAY-Brief-15 none ticked with a freeze in hand', () => {
    expect(text(buildBrief('night', base({ streak: { n: 4, lit: false, needed: 3, done: 0, freezes: 1 } }), 1300))[0]).toBe('Streak is not lit yet. 3 more ticks. A freeze has your back.');
  });
  it('TODAY-Brief-18 five open habits', () => {
    const five = ['A', 'B', 'C', 'D', 'E'].map((n, i) => h(n, n, 400 + i));
    expect(text(buildBrief('night', base({ habits: five }), 1300))).toContain('A, b and 3 more are still open.');
  });
  it('TODAY-Brief-20 exactly one litre left is singular', () => {
    expect(text(buildBrief('night', base({ water: { goalMl: 2500, drunkMl: 1500 } }), 1300))).toContain('1 litre of water to go.');
  });
  it('TODAY-Brief-21 goal met', () => {
    expect(text(buildBrief('night', base({ water: { goalMl: 2500, drunkMl: 2600 } }), 1300))).toContain('Water goal done.');
  });
});
