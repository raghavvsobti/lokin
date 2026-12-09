import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { addDays, DAY_LETTERS, rupees, shortClock, weekday } from '@/features/glow/dates';
import { EditRow, GLOW_ICONS, RowsCard, tapHaptic } from '@/features/glow/parts';
import { cupArt, cupSub, cupsOn, cupTint, level, useSips, type Drink } from '@/features/sips/store';
import { parseTime } from '@/lib/notify';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Art, Card, Group, Header, Hero, Icon, IconBtn, Row, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Sips.dc.html */

const QUICK: { label: string; name: string; drink: Drink; milk: 'None' | 'Dairy' }[] = [
  { label: '+ Coffee', name: 'Coffee', drink: 'Filter kaapi', milk: 'None' },
  { label: '+ Chai', name: 'Masala chai', drink: 'Masala chai', milk: 'Dairy' },
  { label: '+ Green tea', name: 'Green tea', drink: 'Green tea', milk: 'None' },
];

const BAR = { ok: '', high: '#ff6a13', over: '#d1281f' } as const;

function Chart() {
  const { c } = useTheme();
  const cups = useSips((s) => s.cups);
  const limit = useSips((s) => s.limit);
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6)).map((d) => {
    const list = cupsOn(cups, d);
    return { d, n: list.length, mg: list.reduce((a, x) => a + x.mg, 0) };
  });
  const max = Math.max(5, ...days.map((x) => x.n));
  const avg = Math.round(days.reduce((a, x) => a + x.n, 0) / 7);
  return (
    <Card padH={16} padV={14}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
        <T w={600}>Last 7 days</T>
        <T size={15} color="sub">Avg {avg} a day</T>
      </View>
      <View style={{ height: 150, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }} accessibilityLabel={`Cups per day: ${days.map((x) => x.n).join(', ')}`}>
        {days.map((x, i) => {
          const today = i === 6;
          const color = today ? c.ink : level(x.mg, limit) === 'ok' ? c.tint : BAR.high;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <T size={13} lh={17} w={today ? 700 : 400} color={today ? 'ink' : 'sub'}>{String(x.n)}</T>
              <View style={{ width: '100%', maxWidth: 30, height: Math.round((x.n * 80) / max), borderRadius: 8, backgroundColor: color }} />
              <T size={13} lh={16} color="sub">{DAY_LETTERS[weekday(x.d)]}</T>
              <T size={13} lh={16} w={today ? 700 : 600}>{String(x.d.getDate())}</T>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

export default function Sips() {
  const { c } = useTheme();
  const s = useSips();
  const [limitText, setLimitText] = useState(String(s.limit));
  useEffect(() => setLimitText(String(s.limit)), [s.limit]);
  const today = cupsOn(s.cups, new Date()).sort((a, b) => b.at - a.at);
  const mg = today.reduce((a, x) => a + x.mg, 0);
  const n = today.length;
  const lv = level(mg, s.limit);
  const lastOk = (() => { const t = parseTime(s.lastCup); const d = new Date(); return d.getHours() * 60 + d.getMinutes() <= t.hour * 60 + t.minute; })();

  const quick = (q: (typeof QUICK)[number]) => {
    tapHaptic();
    s.add({ name: q.name, drink: q.drink, size: 'Medium', milk: q.milk, sugar: 'None', where: 'Home', place: '', price: null, at: Date.now() });
  };

  const usualRows: RowSpec[] = s.usuals.map((u) => ({
    key: u.id, title: u.name, sub: u.note, trail: 'Log', to: 'SipAdd', onPress: () => go('SipAdd', { usual: u.id }),
    lead: <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: cupTint(u.drink), alignItems: 'center', justifyContent: 'center' }}><Art xml={cupArt(u.drink)} size={38} /></View>,
  }));

  return (
    <Screen tab="health" gap={12}
      header={<Header title="Sip check" sub="Coffee and tea log" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Log a cup" to="SipAdd" />} />}>
      <Hero bg={HERO.caffeine} pad={18}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <T size={15} lh={20}>Today</T>
          <T size={15} lh={20}>Limit {s.limit} mg</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <T size={44} lh={50} w={800} title em={-0.03}>{`${n} ${n === 1 ? 'cup' : 'cups'}`}</T>
          <T w={600}>{mg} mg</T>
        </View>
        <View style={{ height: 10, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.12)', overflow: 'hidden', marginBottom: 8 }}>
          <View style={{ height: 10, borderRadius: 10, width: `${Math.min(100, (mg / s.limit) * 100)}%`, backgroundColor: lv === 'ok' ? '#1d1d1f' : BAR[lv] }} />
        </View>
        <T size={15} lh={20} style={{ marginBottom: 14 }}>
          {lv === 'over' ? 'Over your limit. Switch to water for today.' : `Room for ${s.limit - mg} mg more. ${lastOk ? `Last cup by ${shortClock(s.lastCup)}.` : `Past ${shortClock(s.lastCup)}. Protect your sleep.`}`}
        </T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {QUICK.map((q) => (
            <Pressable key={q.name} onPress={() => quick(q)} accessibilityRole="button" accessibilityLabel={`Log ${q.name}`}
              style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 76, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
              <Art xml={cupArt(q.drink)} size={36} />
              <T size={14} lh={18} w={600} center>{q.label}</T>
            </Pressable>
          ))}
        </View>
      </Hero>
      <Chart />
      <Section title="Today" />
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16 }}>
        {today.length ? today.map((r, i) => (
          <View key={r.id} style={{ minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: cupTint(r.drink), alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={GLOW_ICONS.cup} size={26} color="#1d1d1f" sw={1.8} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>{r.name}</T>
              <T size={14} lh={19} color="sub">{cupSub(r)}</T>
            </View>
            {r.price != null ? <T size={15} lh={20} color="sub" style={{ maxWidth: '40%', textAlign: 'right' }}>{rupees(r.price)}</T> : null}
          </View>
        )) : <View style={{ minHeight: 64, justifyContent: 'center' }}><T color="sub">No cups yet today.</T></View>}
      </View>
      <Section title="Your usuals" />
      <Group rows={usualRows} />
      <RowsCard>
        <EditRow first lead={<Icon d={GLOW_ICONS.clock} size={22} />} title="Last cup by" sub="Protects your sleep" value={s.lastCup} onChangeText={s.setLastCup} placeholder="3:00 pm" />
        <EditRow lead={<Icon d={GLOW_ICONS.bars} size={22} />} title="Daily limit" value={limitText} suffix=" mg" keyboardType="number-pad"
          onChangeText={(v) => setLimitText(v.replace(/[^0-9]/g, ''))}
          onBlur={() => { const v = Math.max(50, Math.min(1000, parseInt(limitText, 10) || 400)); s.setLimit(v); setLimitText(String(v)); }} />
        <Row lead={<Icon d={GLOW_ICONS.bag} size={22} />} title="Beans and tea leaves" sub="Refill radar" trail="1 low" to="Supplies" />
      </RowsCard>
    </Screen>
  );
}
