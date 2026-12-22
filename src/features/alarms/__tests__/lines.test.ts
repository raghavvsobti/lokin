import { expand } from '@/lib/notify';
import { toRings } from '@/lib/notify/ring';
import { atMin } from '@/lib/time';

import { QUOTES, roast, roastsFor, topicOf, TOPICS } from '../lines';
import { inWords, nextRing } from '../next';
import { planAlarms } from '../planners';
import { ringStyle } from '../ring-style';
import { empty, newAlarm, type Alarm } from '../store';

const at = atMin('2026-12-22', 12 * 60);
const alarm = (p: Partial<Alarm>): Alarm => ({ ...newAlarm({ style: 'Alarm', snooze: { gapMin: 5, times: 3 } }), id: 'a', createdAt: 1, updatedAt: 1, deletedAt: null, ...p } as Alarm);

describe('ALARM-Lines what an alarm says', () => {
  it('ALARM-Lines-01 the topic comes from the kind first, then the name', () => {
    expect(topicOf('Gym', 'habit')).toBe('gym');
    expect(topicOf('Vitamin D', 'medicine')).toBe('medicine');
    expect(topicOf('Paani pi le')).toBe('water');
    expect(topicOf('Read')).toBe('study');
    expect(topicOf('Call mom')).toBe('people');
    expect(topicOf('Wake up')).toBe('wake');
    expect(topicOf('', 'alarm', 360)).toBe('wake');
    expect(topicOf('Alarm', 'alarm', 900)).toBe('general');
    expect(topicOf('Xyz')).toBe('general');
  });

  it('ALARM-Lines-02 every topic has lines, and roasts in both languages for four levels', () => {
    for (const t of TOPICS) {
      expect(QUOTES[t].length).toBeGreaterThanOrEqual(4);
      for (const lang of ['Hinglish', 'English'] as const) {
        expect(roastsFor(t, lang)).toHaveLength(4);
        for (const level of roastsFor(t, lang)) expect(level.length).toBeGreaterThan(0);
      }
    }
  });

  it('ALARM-Lines-03 the third snooze is the "bohot ho gaya" one, later ones stay at the last level, and off is off', () => {
    expect(roast('wake', 'Hinglish', 3, 0)).toContain('Bohot ho gaya');
    expect(roastsFor('wake', 'Hinglish')[3]).toContain(roast('wake', 'Hinglish', 9, 1));
    expect(roast('wake', 'Off', 2)).toBeNull();
    expect(roast('wake', 'English', 0)).toBeNull();
  });

  it('ALARM-Lines-04 a ring carries its topic and own line, and plain repeats carry the roasts', () => {
    const [req] = planAlarms({ alarms: { ...empty(), alarms: [alarm({ label: 'Gym', line: 'For the beach' })] } }, at);
    expect(toRings([req!], at)[0]).toMatchObject({ topic: 'gym', line: 'For the beach', snoozeLeft: 3 });
    const all = expand(req!, at, 1);
    expect(all.slice(-3).map((o) => o.req.body)).toEqual(req!.followBodies);
    expect(req!.followBodies).toHaveLength(3);
    const [quiet] = planAlarms({ alarms: { ...empty(), roast: 'Off', alarms: [alarm({})] } }, at);
    expect(quiet!.followBodies).toBeUndefined();
  });

  it('ALARM-Lines-05 the phone gets the flame in four moods, the lines and the roasts', () => {
    const s = ringStyle('English');
    expect(Object.keys(s.looks).sort()).toEqual(['asleep', 'blazing', 'shivering', 'warm']);
    expect(Object.keys(s.roasts)).toEqual([...TOPICS]);
    expect(ringStyle('Off').roasts).toEqual({});
  });

  it('ALARM-Lines-06 the next alarm is the soonest one that is on', () => {
    const data = { ...empty(), alarms: [alarm({ id: 'late', timeMin: 20 * 60 }), alarm({ id: 'soon', timeMin: 13 * 60 }), alarm({ id: 'off', timeMin: 12 * 60 + 5, on: false })] };
    expect(nextRing(data, at)?.alarm.id).toBe('soon');
    expect(nextRing(empty(), at)).toBeNull();
    expect([inWords(60_000 * 4), inWords(60_000 * 380), inWords(3_600_000 * 50)]).toEqual(['in 4 min', 'in 6 h 20 min', 'in 2 days']);
  });
});
