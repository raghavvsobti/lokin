import { isRingRequest, toRings } from '../notify/ring';
import type { PingRequest } from '../notify/types';

const base = { key: 'alarm:a:ring', ownerId: 'a', kind: 'alarm', title: 'Wake up', body: 'Wake up', to: 'Habit', params: { id: 'h1' }, channel: 'alarm', when: { type: 'daily', min: 360 } } as PingRequest;

describe('alarms ring like a call', () => {
  it('RING-01 only alarm-style pings go to the ringer', () => {
    expect(isRingRequest({ channel: 'alarm' })).toBe(true);
    expect(isRingRequest({ channel: 'alarm_novib' })).toBe(true);
    expect(isRingRequest({ channel: 'reminder' })).toBe(false);
  });

  it('RING-02 a daily alarm gives one ring a day for 30 days, opens its screen, and carries snooze', () => {
    const at = Date.UTC(2026, 11, 18, 8, 0);
    const rings = toRings([{ ...base, followUps: { gapMin: 10, times: 3 } }], at, 'Asia/Dubai');
    expect(rings).toHaveLength(30);
    expect(rings[0]).toMatchObject({ title: 'Wake up', url: 'betterish://Habit?id=h1', vibrate: true, snoozeMin: 10, snoozeLeft: 3 });
    expect(new Date(rings[0]!.at).toISOString()).toBe('2026-12-19T02:00:00.000Z');
    expect(rings[1]!.at - rings[0]!.at).toBe(86_400_000);
  });

  it('RING-03 skipped days do not ring, and no vibration is kept', () => {
    const at = Date.UTC(2026, 11, 18, 8, 0);
    const rings = toRings([{ ...base, channel: 'alarm_novib', skip: ['2026-12-19'] }], at, 'Asia/Dubai');
    expect(new Date(rings[0]!.at).toISOString()).toBe('2026-12-20T02:00:00.000Z');
    expect(rings[0]).toMatchObject({ vibrate: false, snoozeLeft: 0 });
  });
});
