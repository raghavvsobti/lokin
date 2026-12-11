import { KINDS } from '@/lib/notify';
import { behaviorFor, muteForeground, resetMutes } from '@/lib/notify/handler';

afterEach(resetMutes);

describe('water pings are seen', () => {
  it('FOUND-Notify-40 water rings on the Reminders channel, not the quiet one that never pops up', () => {
    expect(KINDS.water.channel).toBe('reminder');
  });
  it('FOUND-Notify-41 with the app open, a water or habit ping shows a banner without sound', () => {
    for (const k of ['water', 'habit', 'sip', 'gym'] as const) expect(behaviorFor(k)).toMatchObject({ shouldShowBanner: true, shouldPlaySound: false, shouldShowList: true });
  });
  it('FOUND-Notify-42 while Zen mutes the phone, the water banner waits in the list', () => {
    muteForeground('zen', true);
    expect(behaviorFor('water')).toMatchObject({ shouldShowBanner: false, shouldShowList: true });
  });
});
