import { KINDS, toTriggers } from '@/lib/notify';
import { behaviorFor, muteForeground, resetMutes } from '@/lib/notify/handler';

afterEach(resetMutes);

describe('water pings are seen', () => {
  it('FOUND-Notify-40 water rings on its own Water channel with the pouring sound, not the quiet one', () => {
    expect(KINDS.water.channel).toBe('water');
    const t = toTriggers([{ key: 'water:d:600', kind: 'water', ownerId: 'd', when: { type: 'once', at: Date.parse('2030-01-01T10:00:00Z') }, title: 'Water', body: 'A glass now?', to: 'Water' }],
      { at: Date.parse('2030-01-01T00:00:00Z'), tz: 'UTC', deviceTz: 'UTC', quiet: { on: false, from: 0, to: 0 }, briefOn: false, showOnLock: true, exact: false } as never);
    expect(t[0]!.content.sound).toBe('pour.wav');
    expect((t[0]!.trigger as { channelId: string }).channelId).toBe('water_v1');
  });
  it('FOUND-Notify-43 with the app open, a water ping still pours, so you hear it is water', () => {
    expect(behaviorFor('water')).toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });
  });
  it('FOUND-Notify-41 with the app open, a habit ping shows a banner without sound', () => {
    for (const k of ['habit', 'sip', 'gym'] as const) expect(behaviorFor(k)).toMatchObject({ shouldShowBanner: true, shouldPlaySound: false, shouldShowList: true });
  });
  it('FOUND-Notify-42 while Zen mutes the phone, the water banner waits in the list', () => {
    muteForeground('zen', true);
    expect(behaviorFor('water')).toMatchObject({ shouldShowBanner: false, shouldShowList: true });
  });
});
