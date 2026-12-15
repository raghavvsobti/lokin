import { useState } from 'react';
import { View } from 'react-native';

import { count, formatTime } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { Btn, Card, Pills, Sheet, T, toast, Track } from '@/ui';

import { goldenOf } from './golden';
import { BET, betPayout, betStakes, weekEnd } from './hooks';
import { lookName, placeBet, spin } from './hookActions';
import type { HooksState } from './state';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The weekday of a day key, for "Boss day is Friday". */
export const weekdayName = (day: string): string => DAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]!;

const Title = ({ children, right }: { children: string; right?: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
    <T w={700} style={{ flexShrink: 1 }}>{children}</T>
    {right ? <T size={15} lh={20} w={700} color="tint">{right}</T> : null}
  </View>
);

/** The golden hour of today. */
export function GoldenCard({ today }: { today: string }) {
  const g = useStat('spark.goldenHour') ?? goldenOf(today);
  return (
    <Card style={{ gap: 4 }} accessibilityLabel={`Golden hour. ${formatTime(g.startMin)} to ${formatTime(g.endMin)}. Ticks in it count twice.`}>
      <Title right="x2">Golden hour</Title>
      <T size={20} lh={26} w={700} title>{`${formatTime(g.startMin)} to ${formatTime(g.endMin)}`}</T>
      <T size={14} lh={19} color="sub">Ticks made in this hour count twice. A new hour every day.</T>
    </Card>
  );
}

/** The free spin after the first tick of the day. */
export function SpinCard({ h }: { h: HooksState }) {
  const [shown, setShown] = useState('');
  const go = () => {
    const r = spin();
    if (!r.ok) { toast(r.reason); return; }
    setShown(r.look ? `You won ${lookName(r.look)}.` : r.shards ? 'You won a freeze shard.' : `You won ${r.spark} Spark.`);
  };
  return (
    <Card style={{ gap: 8 }}>
      <Title>Daily spin</Title>
      {h.spin.used ? <T size={14} lh={19} color="sub">{shown || 'You spun today. Come back tomorrow.'}</T>
        : h.spin.ready ? <T size={14} lh={19} color="sub">One free spin. 5 to 50 Spark, a freeze shard or a rare look.</T>
          : <T size={14} lh={19} color="sub">Tick a habit to get today's free spin.</T>}
      {h.spin.ready ? <Btn label="Spin" onPress={go} /> : null}
    </Card>
  );
}

export function BountyCard({ h }: { h: HooksState }) {
  const b = h.bounty;
  return (
    <Card style={{ gap: 8 }}>
      <Title right={`+${b.reward}`}>Weekly bounty</Title>
      {b.habit ? (
        <>
          <T size={14} lh={19} color="sub">{`Tick ${b.habit.name} ${b.need} days this week. It was your weakest habit last week.`}</T>
          <Track pct={Math.min(100, Math.round((b.ticks / b.need) * 100))} h={10} />
          <T size={15} lh={20} w={600}>{b.claimed ? 'Done. Bounty paid.' : `${Math.min(b.ticks, b.need)} of ${b.need} days`}</T>
        </>
      ) : <T size={14} lh={19} color="sub">Next week a habit gets a bounty, once there is a week of history.</T>}
    </Card>
  );
}

export function BossCard({ h }: { h: HooksState }) {
  const b = h.boss;
  const line = b.claimed ? 'Boss beaten. Badge earned.'
    : b.today ? `Today is boss day. Tick every stop on time. ${b.onTime} of ${b.planned} so far.`
      : b.day < h.today ? 'This week\'s boss day has passed.' : `Boss day is ${weekdayName(b.day)}. Tick every stop on time.`;
  return (
    <Card style={{ gap: 4 }}>
      <Title right={`+${b.reward}`}>Boss day</Title>
      <T size={14} lh={19} color="sub">{line}</T>
    </Card>
  );
}

/** Stake Spark on a weekly goal. */
export function BetCard({ h, habits, balance }: { h: HooksState; habits: { id: string; name: string; planned: number }[]; balance: number }) {
  const [open, setOpen] = useState(false);
  const [habit, setHabit] = useState('');
  const [times, setTimes] = useState('');
  const [stake, setStake] = useState(String(BET.min));
  const bet = h.bet.current;
  const row = habits.find((x) => x.name === habit) ?? habits[0];
  const max = row?.planned ?? 1;
  const picks = Array.from({ length: Math.min(7, max) }, (_, i) => String(i + 1));
  const n = Number(times && picks.includes(times) ? times : picks[Math.min(2, picks.length - 1)] ?? '1');
  const place = () => {
    if (!row) return;
    const r = placeBet(row.id, n, Number(stake));
    if (!r.ok) { toast(r.reason); return; }
    setOpen(false);
    toast('Bet placed. Good luck.');
  };
  return (
    <Card style={{ gap: 8 }}>
      <Title right={bet ? `Stake ${count(bet.stake)}` : undefined}>Bet on yourself</Title>
      {bet ? (
        <>
          <T size={14} lh={19} color="sub">{`Tick ${bet.name} ${bet.count} times by ${weekdayName(weekEnd(bet.from))}. Win and get ${count(betPayout(bet.stake))}. Lose and the stake is gone.`}</T>
          <Track pct={Math.min(100, Math.round((bet.ticks / bet.count) * 100))} h={10} />
          <T size={15} lh={20} w={600}>{bet.result === 'won' ? 'You won.' : bet.result === 'lost' ? 'Not this time.' : `${Math.min(bet.ticks, bet.count)} of ${bet.count}`}</T>
        </>
      ) : (
        <>
          <T size={14} lh={19} color="sub">Stake 100 to 500 Spark on a goal for this week. Win and get double. Lose and the stake is gone. It is the one way Spark goes down.</T>
          <Btn kind="s" label="Place a bet" disabled={habits.length === 0 || balance < BET.min} onPress={() => setOpen(true)} />
        </>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Bet on yourself">
        <View style={{ gap: 12 }}>
          <T size={14} lh={19} color="sub">Pick a habit.</T>
          <Pills wrap options={habits.map((x) => x.name)} value={row?.name ?? ''} onChange={(v) => { setHabit(v); setTimes(''); }} />
          <T size={14} lh={19} color="sub">How many times from today to Sunday?</T>
          <Pills wrap options={picks} value={String(n)} onChange={setTimes} />
          <T size={14} lh={19} color="sub">Stake</T>
          <Pills wrap options={betStakes().filter((x) => x <= Math.max(BET.min, balance)).map(String)} value={stake} onChange={setStake} />
          <T size={14} lh={19} color="sub">{`Win and get ${count(betPayout(Number(stake)))}. Lose and ${count(Number(stake))} is gone.`}</T>
          <Btn label="Place bet" onPress={place} />
        </View>
      </Sheet>
    </Card>
  );
}
