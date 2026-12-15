import '@/features';
import { useEffect } from 'react';
import { View } from 'react-native';

import { BossCard, BountyCard, BetCard, GoldenCard, SpinCard } from '@/features/spark/HookCards';
import { HOW, KIND_LABEL } from '@/features/spark/copy';
import { KINDS } from '@/features/spark/earn';
import { shardsToFreeze, syncHooks } from '@/features/spark/hookActions';
import { BADGES, weekEnd } from '@/features/spark/hooks';
import { tierLabel } from '@/features/spark/levels';
import { LAP, reachedTowns, ROUTE_NAME, SHARDS_PER_FREEZE } from '@/features/spark/route';
import { SeasonCard } from '@/features/spark/SeasonCard';
import { useSparkStore } from '@/features/spark/store';
import { count } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Card, CountUp, Group, Header, Hero, Note, Screen, Section, T, toast, Toggles, Track } from '@/ui';

/** Artboard: design/screens/Spark.dc.html */

export default function Spark() {
  const s = useStat('spark.summary');
  const h = useStat('spark.hooks');
  const quiet = useSparkStore((x) => x.quiet === true);
  const setQuiet = useSparkStore((x) => x.setQuiet);
  const badges = useSparkStore((x) => x.badges);
  const today = useDayKey();
  // Habits with days left this week, for a bet.
  const rows = useStat('habits.tickCounts', { from: today, to: weekEnd(today) }) ?? [];
  const betable = rows.filter((r) => r.planned > 0);
  // Anything the hooks owe is given as soon as the screen opens.
  useEffect(() => { try { syncHooks(); } catch { /* the next open tries again */ } }, [today]);

  if (!s) return <Screen tab="today" header={<Header title="Spark" back={{ label: 'Today', to: 'Main' }} />}><T color="sub">Spark is getting ready.</T></Screen>;

  const { level, stop } = s;
  const left = level.need - level.into;
  const week = KINDS.filter((k) => s.week[k] > 0);
  const earned = BADGES.filter((b) => badges?.[b.id]).length;
  const makeFreeze = () => {
    const r = shardsToFreeze();
    toast(r.ok ? 'Streak freeze added.' : r.reason);
  };

  return (
    <Screen tab="today" gap={12} header={<Header title="Spark" back={{ label: 'Today', to: 'Main' }} />}>
      <Hero bg={HERO.butter} tilt={-1}>
        <View accessible accessibilityLabel={`${count(s.balance)} Spark. Level ${level.level}, ${level.name}. ${stop.town.name}${stop.lapLabel ? `, ${stop.lapLabel}` : ''}. ${count(left)} to ${tierLabel(level.level + 1)}. Lifetime ${count(s.lifetime)}.`} style={{ gap: 6 }}>
          <T size={14} lh={19} w={600}>Your Spark</T>
          <CountUp value={s.balance} format={(n) => count(Math.round(n))} size={64} lh={68} w={700} title em={-0.03} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <T w={700}>{level.name}</T>
            <T color="sub">{`Level ${level.level}`}</T>
            {s.boostToday ? <T w={700} color="tint">Double day today</T> : null}
          </View>
          <T size={15} lh={20} w={600}>{`${stop.town.name}${stop.lapLabel ? `, ${stop.lapLabel}` : ''}`}</T>
        </View>
        <View style={{ marginTop: 14, gap: 8 }}>
          <Track pct={level.pct} h={12} />
          <T size={15} lh={20} w={600}>{`${count(left)} to ${tierLabel(level.level + 1)}`}</T>
          <T size={14} lh={19} color="sub">{`Lifetime ${count(s.lifetime)}`}</T>
          <T size={14} lh={19} color="sub">{s.jar > 0 ? `Jar: ${count(s.jar)} grown so far. Next week about ${count(s.jarNext)}.` : `Jar: unspent Spark grows 2% a week, up to 50. Next week about ${count(s.jarNext)}.`}</T>
        </View>
      </Hero>

      <Toggles rows={[{ title: 'Quiet mode', sub: 'Hides the badge, pops, level ups and shop prompts. Spark still adds up.', on: quiet, onChange: setQuiet }]} />

      <Section title="This week" right={week.length ? count(s.weekTotal) : undefined} />
      {week.length ? (
        <Group rows={week.map((k) => ({ title: KIND_LABEL[k], trail: count(s.week[k]) }))} />
      ) : (
        <Card><T color="sub">Nothing yet this week. Tick a habit and it starts.</T></Card>
      )}

      <Section title="Today's hooks" />
      {h ? (
        <>
          <GoldenCard today={h.today} />
          <SpinCard h={h} />
          <BountyCard h={h} />
          <BossCard h={h} />
          <BetCard h={h} habits={betable} balance={s.balance} />
        </>
      ) : null}

      {h && h.seasons.length > 0 ? (
        <>
          <Section title="Season" />
          {h.seasons.map((x) => <SeasonCard key={x.key} s={x} />)}
        </>
      ) : null}

      <Section title="Your road" />
      <Group rows={[
        { lead: 'flag', title: `Postcards`, sub: ROUTE_NAME, trail: `${reachedTowns(level.level).length} of ${LAP}`, to: 'SparkShelf' },
        { lead: 'gift', title: 'Badges', sub: 'One-time trophies.', trail: `${earned} of ${BADGES.length}`, to: 'SparkShelf' },
        { lead: 'bag', title: 'Shop', sub: 'Helpers and looks.', to: 'SparkShop' },
      ]} />
      {s.shards > 0 || s.shards >= SHARDS_PER_FREEZE ? (
        <Card style={{ gap: 8 }}>
          <T w={700}>{`Freeze shards: ${s.shards}`}</T>
          <T size={14} lh={19} color="sub">{`${SHARDS_PER_FREEZE} shards make a streak freeze.`}</T>
          <Btn kind="s" label="Make a freeze" disabled={s.shards < SHARDS_PER_FREEZE} onPress={makeFreeze} />
        </Card>
      ) : null}

      <Section title="How to earn" />
      <Group rows={HOW.map((r) => ({ title: r.title, sub: r.sub, trail: r.trail }))} />
      <Note>Untick something and its Spark goes back. What you buy is yours to keep.</Note>
    </Screen>
  );
}
