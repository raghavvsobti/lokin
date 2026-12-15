import '@/features';
import { useTestClock } from '../../../../test/clock';
import { useInbox, type InboxItem } from '@/lib/inbox';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { MIN_MS } from '@/lib/time';

import { syncAnswered } from '../boot';
import { ANSWER_WINDOW_MS, answeredFrom, freshAnswered } from '../answered';
import { useNudges } from '../store';

const TZ = 'Asia/Dubai';
const item = (over: Partial<InboxItem>): InboxItem => ({
  id: Math.random().toString(36), createdAt: 0, updatedAt: 0, deletedAt: null, key: 'habit:gym:lead', fireAt: 1_000_000, kind: 'habit', title: 't', body: 'b', to: 'Habit',
  receivedAt: 1_000_000, readAt: null, openedAt: null, source: 'delivered', ...over,
});

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T10:00', TZ);
});

describe('pings answered in time', () => {
  it('ANS-01 opened within 30 minutes counts, later or never does not', () => {
    const f = 1_000_000;
    const out = answeredFrom([
      item({ key: 'habit:gym:lead', fireAt: f, openedAt: f + 5 * MIN_MS }),
      item({ key: 'habit:evening:2026-12-10', fireAt: f, openedAt: f + ANSWER_WINDOW_MS }),
      item({ key: 'water:d:600', fireAt: f, openedAt: f + ANSWER_WINDOW_MS + 1 }),
      item({ key: 'journal:evening', fireAt: f, openedAt: null }),
      item({ key: 'squad:p1:call', fireAt: f, openedAt: f + MIN_MS, kind: 'squad' }),
    ]);
    expect(out.map((a) => a.key)).toEqual(['habit:gym:lead', 'habit:evening:2026-12-10', 'squad:p1:call']);
    expect(out[2]!.kind).toBe('squad');
  });

  it('ANS-02 only the pings with a tone count, and removed items do not', () => {
    const f = 1_000_000;
    expect(answeredFrom([item({ key: 'wish:p:am', kind: 'wish', fireAt: f, openedAt: f + MIN_MS }), item({ key: 'medicine:m:1', kind: 'medicine', fireAt: f, openedAt: f + MIN_MS })])).toEqual([]);
    expect(answeredFrom([item({ fireAt: f, openedAt: f + MIN_MS, deletedAt: 5 })])).toEqual([]);
  });

  it('ANS-03 an open that came before the ring is not an answer', () => {
    expect(answeredFrom([item({ fireAt: 2_000_000, openedAt: 1_000_000 })])).toEqual([]);
  });

  it('ANS-04 one ping counts once for a day', () => {
    const a = { day: '2026-12-10', kind: 'habit', key: 'habit:gym:lead', at: 1 };
    expect(freshAnswered([a], [a, { ...a, day: '2026-12-11' }])).toEqual([{ ...a, day: '2026-12-11' }]);
  });

  it('ANS-05 the Inbox feeds the store, and the stat counts answered pings for each day', () => {
    const f = 1_000_000;
    useInbox.setState({ items: [item({ fireAt: f, openedAt: f + MIN_MS }), item({ key: 'journal:evening', kind: 'journal', fireAt: f, openedAt: f + 2 * MIN_MS })] });
    syncAnswered();
    syncAnswered();
    expect(useNudges.getState().answered).toHaveLength(2);
    const days = stat('nudges.answeredDays');
    expect(days).toHaveLength(1);
    expect(days![0]!.n).toBe(2);
  });

  it('ANS-06 the list keeps the latest 400', () => {
    const list = Array.from({ length: 450 }, (_, i) => ({ day: '2026-12-10', kind: 'habit', key: `habit:${i}:lead`, at: i }));
    useNudges.getState().addAnswered(list);
    const have = useNudges.getState().answered;
    expect(have).toHaveLength(400);
    expect(have[399]!.key).toBe('habit:449:lead');
  });
});
