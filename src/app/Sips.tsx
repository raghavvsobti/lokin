import '@/features/supplies/selectors';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { GLOW_ICONS, RowsCard } from '@/features/glow/parts';
import { beansLow, avg7, chartDays, closeLine, cupSub, cupsOn, heroMessage, level, mgOn, quickSet, usualNote, type Quick } from '@/features/sips/logic';
import { cupArt, cupName, cupTint, useSips, type Cup, type Usual } from '@/features/sips/store';
import { formatMoney } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { minOf, useDayKey, useNow, weekday } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Art, Btn, Card, Header, Hero, Icon, IconBtn, Row, Screen, Section, Sheet, T, TimeField, toast } from '@/ui';

/** Artboard: design/screens/Sips.dc.html */

const BAR = { ok: '', high: '#ff6a13', over: '#d1281f' } as const;

function Chart() {
  const { c } = useTheme();
  const cups = useSips((s) => s.cups);
  const limit = useSips((s) => s.limitMg);
  const today = useDayKey();
  const days = chartDays(cups, today, limit);
  const avg = avg7(cups, today);
  const max = Math.max(5, ...days.map((x) => x.cups));
  return (
    <Card padH={16} padV={14}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4, gap: 8 }}>
        <T w={600}>Last 7 days</T>
        <T size={15} color="sub">{avg === null ? 'No data yet' : `Avg ${avg} a day`}</T>
      </View>
      <T size={13} lh={18} color="sub" style={{ marginBottom: 8 }}>Orange is close to your limit.</T>
      <View style={{ height: 150, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }} accessible accessibilityLabel={`Cups per day: ${days.map((x) => x.label).join('. ')}`}>
        {days.map((x, i) => {
          const isToday = i === 6;
          const color = isToday ? c.ink : x.level === 'ok' ? c.tint : x.level === 'high' ? BAR.high : BAR.over;
          return (
            <View key={x.day} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessibilityLabel={x.label}>
              <T size={13} lh={17} w={isToday ? 700 : 400} color={isToday ? 'ink' : 'sub'}>{String(x.cups)}</T>
              <View style={{ width: '100%', maxWidth: 30, height: Math.round((x.cups * 80) / max), minHeight: x.cups ? 4 : 0, borderRadius: 8, backgroundColor: color }} />
              <T size={13} lh={16} color="sub">{'MTWTFSS'[weekday(x.day)]}</T>
              <T size={13} lh={16} w={isToday ? 700 : 600}>{String(Number(x.day.slice(8)))}</T>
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
  const at = useNow();
  const day = useDayKey();
  const today = cupsOn(s.cups, day).sort((a, b) => b.at - a.at);
  const mg = mgOn(s.cups, day);
  // Supplies has the stock; Sips shows how many coffee and tea supplies run low, and hides the row otherwise.
  const beans = beansLow(useStat('supplies.low'));
  const n = today.length;
  const lv = level(mg, s.limitMg);
  const [menu, setMenu] = useState<{ kind: 'cup'; cup: Cup } | { kind: 'usual'; usual: Usual } | null>(null);

  const logCup = (spec: Parameters<typeof s.add>[0], name: string) => {
    haptic.tap();
    const cup = useSips.getState().add(spec);
    toast(`Logged ${name}`, { action: { label: 'Undo', onPress: () => useSips.getState().remove(cup.id) } });
  };
  const quick = (q: Quick) => logCup({ ...q.spec, sugar: 'None', where: 'Home', place: '', price: null }, q.label);
  const removeCup = (cup: Cup) => {
    s.remove(cup.id);
    setMenu(null);
    toast('Deleted a cup', { action: { label: 'Undo', onPress: () => useSips.getState().restore(cup.id) } });
  };

  const usuals = s.usuals.filter((u) => u.deletedAt === null);
  const close = closeLine(mg, s.limitMg);

  return (
    <Screen tab="health" gap={12}
      header={<Header title="Sip check" sub="Coffee and tea log" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Log a cup" to="SipAdd" />} />}>
      <Hero bg={HERO.caffeine} pad={18}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <T size={15} lh={20}>Today</T>
          <T size={15} lh={20}>Limit {s.limitMg} mg</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <T size={44} lh={50} w={800} title em={-0.03}>{`${n} ${n === 1 ? 'cup' : 'cups'}`}</T>
          <T w={600}>{mg} mg</T>
        </View>
        <View style={{ height: 10, borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.12)', overflow: 'hidden', marginBottom: 8 }}>
          <View style={{ height: 10, borderRadius: 10, width: `${Math.min(100, (mg / s.limitMg) * 100)}%`, backgroundColor: lv === 'ok' ? '#1d1d1f' : BAR[lv] }} />
        </View>
        <T size={15} lh={20} style={{ marginBottom: close ? 2 : 14 }}>{heroMessage(mg, s.limitMg, s.lastCup, minOf(at))}</T>
        {close ? <T size={15} lh={20} w={600} style={{ marginBottom: 14 }}>{close}</T> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {quickSet(s.cups).map((q) => (
            <Pressable key={q.label} onPress={() => quick(q)} accessibilityRole="button" accessibilityLabel={`Log ${q.label}`}
              style={({ pressed }) => ({ flex: 1, minWidth: 44, minHeight: 76, paddingVertical: 6, paddingHorizontal: 4, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.7 : 1 })}>
              <Art xml={cupArt(q.spec.drink)} size={36} />
              <T size={14} lh={18} w={600} center>{`+ ${q.label}`}</T>
            </Pressable>
          ))}
        </View>
      </Hero>
      <Chart />
      <Section title="Today" />
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16 }}>
        {today.length ? today.map((r, i) => (
          <Pressable key={r.id} onPress={() => go('SipAdd', { id: r.id })} onLongPress={() => setMenu({ kind: 'cup', cup: r })} accessibilityRole="button"
            accessibilityLabel={`${cupName(r.drink, r.milk)}. ${cupSub(r, at)}`} accessibilityHint="Long press to delete"
            style={{ minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: cupTint(r.drink), alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={GLOW_ICONS.cup} size={26} color="#1d1d1f" sw={1.8} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>{cupName(r.drink, r.milk)}</T>
              <T size={14} lh={19} color="sub">{cupSub(r, at)}</T>
            </View>
            {r.price ? <T size={15} lh={20} color="sub" style={{ maxWidth: '40%', textAlign: 'right' }}>{formatMoney(r.price)}</T> : null}
          </Pressable>
        )) : <View style={{ minHeight: 64, justifyContent: 'center' }}><T color="sub">No cups yet today.</T></View>}
      </View>
      <Section title="Your usuals" />
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16 }}>
        {usuals.length ? usuals.map((u, i) => (
          <Pressable key={u.id} onPress={() => logCup(u.cup, u.label)} onLongPress={() => setMenu({ kind: 'usual', usual: u })} accessibilityRole="button"
            accessibilityLabel={`Log ${u.label}. ${usualNote(u, s.cups, at)}`} accessibilityHint="Long press to edit or delete"
            style={{ minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: cupTint(u.cup.drink), alignItems: 'center', justifyContent: 'center' }}><Art xml={cupArt(u.cup.drink)} size={38} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22} w={600}>{u.label}</T>
              <T size={14} lh={19} color="sub">{usualNote(u, s.cups, at)}</T>
            </View>
            <T size={15} w={600} color="sub">Log</T>
          </Pressable>
        )) : <View style={{ minHeight: 64, justifyContent: 'center' }}><T color="sub">Log a cup and save it as a usual.</T></View>}
      </View>
      <RowsCard>
        <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Icon d={GLOW_ICONS.clock} size={22} />
          <View style={{ flex: 1 }}><TimeField label="Last cup by" value={s.lastCup} onChange={(m) => s.setLastCup(m)} /></View>
        </View>
        <View style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: c.line }}>
          <Icon d={GLOW_ICONS.bars} size={22} />
          <T style={{ flex: 1 }}>Daily limit</T>
          <Pressable onPress={() => s.setLimit(s.limitMg - 25)} accessibilityRole="button" accessibilityLabel="Lower limit" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>−</T></Pressable>
          <T w={600} center style={{ minWidth: 70 }}>{`${s.limitMg} mg`}</T>
          <Pressable onPress={() => s.setLimit(s.limitMg + 25)} accessibilityRole="button" accessibilityLabel="Raise limit" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>+</T></Pressable>
        </View>
        {beans !== null ? (
          <View style={{ borderTopWidth: 1, borderTopColor: c.line }}>
            <Row first lead={<Icon d={GLOW_ICONS.bars} size={22} />} title="Beans and tea leaves" trail={`${beans} low`} to="Supplies" />
          </View>
        ) : null}
      </RowsCard>

      <Sheet open={menu !== null} onClose={() => setMenu(null)} title={menu?.kind === 'cup' ? cupName(menu.cup.drink, menu.cup.milk) : menu ? menu.usual.label : ''}>
        {menu?.kind === 'cup' ? (
          <Btn label="Delete" kind="s" onPress={() => removeCup(menu.cup)} />
        ) : menu ? (
          <View style={{ gap: 8 }}>
            <Btn label="Edit" kind="s" onPress={() => { const id = menu.usual.id; setMenu(null); go('SipAdd', { usual: id }); }} />
            <Btn label="Delete" kind="s" onPress={() => { const u = menu.usual; s.removeUsual(u.id); setMenu(null); toast(`Deleted ${u.label}`, { action: { label: 'Undo', onPress: () => useSips.getState().restoreUsual(u.id) } }); }} />
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
