// "Up next": the next thing with a time today, across habits, reminders, medicine and the calendar.
import { nextUp, upcoming, upNextLine, type UpFacts } from '../upNext';

const facts = (over: Partial<UpFacts> = {}): UpFacts => ({ nowMin: 9 * 60, habits: [], reminders: [], meds: [], events: [], ...over });

describe('up next', () => {
  it('TODAY-UpNext-01 nothing with a time left gives null', () => {
    expect(nextUp(facts())).toBeNull();
    expect(nextUp(facts({ habits: [{ name: 'Gym', time: 8 * 60, done: false }] }))).toBeNull();
  });

  it('TODAY-UpNext-02 the earliest thing ahead wins across all four kinds', () => {
    const f = facts({
      habits: [{ name: 'Gym', time: 18 * 60 + 30, done: false }],
      reminders: [{ title: 'Call Asha', time: 17 * 60, done: false }],
      meds: [{ name: 'Vitamin D', times: [21 * 60], taken: 0 }],
      events: [{ title: 'Dentist', time: 12 * 60 }],
    });
    expect(nextUp(f)).toMatchObject({ kind: 'event', title: 'Dentist', at: 720 });
    expect(upcoming(f).map((i) => i.title)).toEqual(['Dentist', 'Call Asha', 'Gym', 'Vitamin D']);
  });

  it('TODAY-UpNext-03 done habits, done reminders and all day events are skipped', () => {
    const f = facts({
      habits: [{ name: 'Read', time: 10 * 60, done: true }],
      reminders: [{ title: 'Bins', time: 10 * 60, done: true }, { title: 'Anytime', time: null, done: false }],
      events: [{ title: 'Holiday', time: null }],
    });
    expect(nextUp(f)).toBeNull();
  });

  it('TODAY-UpNext-04 taken doses use up the earliest slots', () => {
    const meds = [{ name: 'Antibiotic', times: [14 * 60, 8 * 60, 20 * 60], taken: 1 }];
    expect(upcoming(facts({ nowMin: 7 * 60, meds })).map((i) => i.at)).toEqual([14 * 60, 20 * 60]);
  });

  it('TODAY-UpNext-05 something at exactly now still counts, and a tie puts medicine first', () => {
    const f = facts({ habits: [{ name: 'Gym', time: 540, done: false }], meds: [{ name: 'Pill', times: [540], taken: 0 }] });
    expect(upcoming(f).map((i) => i.kind)).toEqual(['medicine', 'habit']);
  });

  it('TODAY-UpNext-06 the line reads Next: name at time', () => {
    expect(upNextLine({ kind: 'habit', title: 'Gym', at: 18 * 60 + 30 })).toMatch(/^Next: Gym at 6:30 ?pm$/i);
  });
});
