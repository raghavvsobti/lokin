import { planAlarms, planReminders } from '@/features/alarms/planners';
import { testRequest } from '@/features/alarms/actions';
import { alarmSub, newAlarm, type Alarm } from '@/features/alarms/store';
import { create } from '@/lib/record';

import { toRings } from '../notify/ring';
import { toTriggers } from '../notify/triggers';
import type { TriggerCtx } from '../notify/types';

const AT = Date.UTC(2026, 11, 18, 8, 0);
const alarm = (o: Partial<Alarm>) => create<Alarm>({ ...newAlarm({ label: 'Gym', timeMin: 1200 }), ...o } as never, 0);
const plan = (...a: Alarm[]) => planAlarms({ alarms: { alarms: a, roast: 'Off', legacyWish: null, legacyRecapMin: null } } as never, AT);
const ctx = (over: Partial<TriggerCtx> = {}): TriggerCtx => ({ at: AT, tz: 'UTC', deviceTz: 'UTC', quiet: { on: false, from: 0, to: 0 }, briefOn: false, exact: true, ...over });
const A = { sound: 'content://a/1', soundName: 'Argon' };
const B = { sound: 'content://a/2', soundName: 'Neon' };

describe('RING-Sound each alarm its own', () => {
  it('RING-Sound-01 two alarms ring with two sounds, and one without keeps the shared one', () => {
    const rings = toRings(plan(alarm({ style: 'Alarm', ...A }), alarm({ style: 'Alarm', ...B, timeMin: 1230 }), alarm({ style: 'Alarm', timeMin: 1260 })), AT, 'UTC').slice(0, 3);
    expect(rings.map((r) => [r.sound, r.soundName])).toEqual([[A.sound, 'Argon'], [B.sound, 'Neon'], [undefined, undefined]]);
  });

  it('RING-Sound-02 a notification uses the channel of its sound, and the usual one when the phone lacks it', () => {
    const soundChannel = jest.fn((uri: string) => (uri === A.sound ? 'lokin-note-a' : null));
    const ids = (a: Partial<Alarm>, c = ctx({ soundChannel })) => toTriggers(plan(alarm(a)), c).map((t) => (t.trigger as { channelId: string }).channelId);
    expect(new Set(ids(A))).toEqual(new Set(['lokin-note-a']));
    expect(new Set(ids(B))).toEqual(new Set(['reminder_v1']));
    expect(new Set(ids(A, ctx()))).toEqual(new Set(['reminder_v1']));
    soundChannel.mockClear();
    ids({ ...A, style: 'Silent' });
    expect(soundChannel).not.toHaveBeenCalled();
  });

  it('RING-Sound-03 reminders and the test ring carry it, and the list names it', () => {
    const r = create({ title: 'Bank', from: '', trigger: 'Time', date: '2026-12-19', time: 600, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Alarm', snooze: '10 min', list: 'Home', note: '', ...B } as never, 0);
    expect(planReminders({ tasks: { reminders: [r], todos: [] } } as never, AT)[0]).toMatchObject(B);
    expect(testRequest(alarm({ style: 'Alarm', ...A }), AT)).toMatchObject(A);
    expect(alarmSub(alarm({ style: 'Alarm', ...A }))).toContain('Argon');
    expect(alarmSub(alarm({ style: 'Silent', ...A }))).not.toContain('Argon');
  });
});
