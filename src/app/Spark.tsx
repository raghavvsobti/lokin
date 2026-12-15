import '@/features';
import { useState } from 'react';
import { View } from 'react-native';

import { buy, whyNot } from '@/features/spark/actions';
import { HOW, KIND_LABEL } from '@/features/spark/copy';
import { KINDS } from '@/features/spark/earn';
import { boughtLine, confirmLine, FREEZE_CAP, ITEMS, type Item } from '@/features/spark/items';
import { tierLabel } from '@/features/spark/levels';
import { ShopArt } from '@/features/spark/ShopArt';
import { useSparkStore } from '@/features/spark/store';
import { count } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Card, ConfirmSheet, CountUp, Group, Header, Hero, Note, Screen, Section, T, toast, Track } from '@/ui';

/** Artboard: design/screens/Spark.dc.html */

/** The words on a shop button and whether it can be pressed. */
function stateOf(item: Item, owned: readonly string[], boughtFreezes: number, boostDay: string | null, today: string): { label: string; off: boolean; sub?: string } {
  if (item.kind === 'unlock') return owned.includes(item.id) ? { label: 'Owned', off: true } : { label: 'Buy', off: false };
  if (item.kind === 'freeze') {
    if (boughtFreezes >= FREEZE_CAP) return { label: `${boughtFreezes} in hand`, off: true };
    return { label: 'Buy', off: false, sub: boughtFreezes > 0 ? `${boughtFreezes} in hand` : undefined };
  }
  return boostDay !== null && boostDay >= today ? { label: 'Lined up', off: true } : { label: 'Buy', off: false };
}

export default function Spark() {
  const s = useStat('spark.summary');
  const owned = useSparkStore((x) => x.owned);
  const boostDay = useSparkStore((x) => x.boostDay);
  const today = useDayKey();
  const [pending, setPending] = useState<Item | null>(null);

  if (!s) return <Screen tab="today" header={<Header title="Spark" back={{ label: 'Today', to: 'Main' }} />}><T color="sub">Spark is getting ready.</T></Screen>;

  const { level } = s;
  const left = level.need - level.into;
  const ask = (item: Item) => {
    const why = whyNot(item.id);
    if (why) toast(why);
    else setPending(item);
  };
  const confirm = () => {
    const item = pending;
    setPending(null);
    if (!item) return;
    const r = buy(item.id);
    toast(r.ok ? boughtLine(item) : r.reason);
  };
  const week = KINDS.filter((k) => s.week[k] > 0);

  return (
    <Screen tab="today" gap={12} header={<Header title="Spark" back={{ label: 'Today', to: 'Main' }} />}>
      <Hero bg={HERO.butter} tilt={-1}>
        <View accessible accessibilityLabel={`${count(s.balance)} Spark. Level ${level.level}, ${level.name}. ${count(left)} to ${tierLabel(level.level + 1)}. Lifetime ${count(s.lifetime)}.`} style={{ gap: 6 }}>
          <T size={14} lh={19} w={600}>Your Spark</T>
          <CountUp value={s.balance} format={(n) => count(Math.round(n))} size={64} lh={68} w={700} title em={-0.03} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <T w={700}>{level.name}</T>
            <T color="sub">{`Level ${level.level}`}</T>
            {s.boostToday ? <T w={700} color="tint">Double day today</T> : null}
          </View>
        </View>
        <View style={{ marginTop: 14, gap: 8 }}>
          <Track pct={level.pct} h={12} />
          <T size={15} lh={20} w={600}>{`${count(left)} to ${tierLabel(level.level + 1)}`}</T>
          <T size={14} lh={19} color="sub">{`Lifetime ${count(s.lifetime)}`}</T>
        </View>
      </Hero>

      <Section title="This week" right={week.length ? count(s.weekTotal) : undefined} />
      {week.length ? (
        <Group rows={week.map((k) => ({ title: KIND_LABEL[k], trail: count(s.week[k]) }))} />
      ) : (
        <Card><T color="sub">Nothing yet this week. Tick a habit and it starts.</T></Card>
      )}

      <Section title="Shop" />
      {ITEMS.map((item) => {
        const st = stateOf(item, owned, s.boughtFreezes, boostDay, today);
        return (
          <Card key={item.id} style={{ gap: 12 }} accessibilityLabel={`${item.name}. ${item.line} ${count(item.cost)} Spark.`}>
            <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <ShopArt id={item.id} />
              <View style={{ flex: 1, gap: 2 }}>
                <T w={700}>{item.name}</T>
                <T size={14} lh={19} color="sub">{item.line}</T>
                <T size={15} lh={20} w={700} color="tint">{`${count(item.cost)} Spark`}</T>
                {st.sub ? <T size={14} lh={19} color="sub">{st.sub}</T> : null}
              </View>
            </View>
            <Btn kind={st.off ? 's' : 'p'} label={st.label} disabled={st.off} onPress={() => ask(item)} />
          </Card>
        );
      })}

      <Section title="How to earn" />
      <Group rows={HOW.map((r) => ({ title: r.title, sub: r.sub, trail: r.trail }))} />
      <Note>Untick something and its Spark goes back. What you buy is yours to keep.</Note>

      <ConfirmSheet open={pending !== null} title={pending ? confirmLine(pending) : 'Buy'} body={pending?.line} confirmLabel="Buy" onConfirm={confirm} onCancel={() => setPending(null)} />
    </Screen>
  );
}
