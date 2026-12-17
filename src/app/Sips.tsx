import '@/features/supplies/selectors';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { GLOW_ICONS, RowsCard } from '@/features/glow/parts';
import { useShowing } from '@/features/security/focused';
import { agoLine, beansLow, avg7, chartDays, closeLine, cupSub, cupsOn, heroMessage, level, mgOn, quickAt, quickSet, quickSub, usualNote, weekHasCups, type Quick } from '@/features/sips/logic';
import { caffeine, cupArt, cupName, cupTint, SIZES, useSips, type Cup, type Usual } from '@/features/sips/store';
import { formatMoney } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { minOf, now, useDayKey, useNow, weekday } from '@/lib/time';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { Art, Btn, Card, Header, Hero, Icon, IconBtn, Row, Screen, Section, Sheet, T, TimeField, toast } from '@/ui';
import { Vessel } from '@/features/fx/Gauges';
import { rowMain, rowWrap } from '@/features/fx/rowfit';
import { CountText } from '@/features/glow/fx';

/** Artboard: design/screens/Sips.dc.html */

const BAR = { ok: '', high: '#ff6a13', over: '#d1281f' } as const;
const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

function Chart() {
  const { c } = useTheme();
  const cups = useSips((s) => s.cups);
  const limit = useSips((s) => s.limitMg);
  const today = useDayKey();
  const days = chartDays(cups, today, limit);
  const avg = avg7(cups, today);
  const max = Math.max(5, ...days.map((x) => x.cups));
  if (!weekHasCups(cups, today)) {
    return (
      <Card padH={16} padV={14}>
        <T w={600}>Last 7 days</T>
        <T size={15} lh={20} color="sub" style={{ marginTop: 4 }}>Log a cup and the week fills in here.</T>
      </Card>
    );
  }
  return (
    <Card padH={16} padV={14}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4, columnGap: 8 }}>
        <T w={600}>Last 7 days</T>
        {avg === null ? null : <T size={15} color="sub">{`Avg ${avg} a day`}</T>}
      </View>
      <T size={13} lh={18} color="sub" style={{ marginBottom: 8 }}>Orange is close to your limit.</T>
      <View style={{ height: 150, flexDirection: 'row', alignItems: 'flex-end', gap: 6 }} accessible accessibilityLabel={`Cups per day: ${days.map((x) => x.label).join('. ')}`}>
        {days.map((x, i) => {
          const isToday = i === 6;
          const color = isToday ? c.ink : x.level === 'ok' ? HERO.mint : x.level === 'high' ? BAR.high : BAR.over;
          return (
            <View key={x.day} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessibilityLabel={x.label}>
              <T size={13} lh={17} w={isToday ? 700 : 400} color={isToday ? 'ink' : 'sub'}>{String(x.cups)}</T>
              <View style={{ width: '100%', maxWidth: 30, height: Math.round((x.cups * 80) / max), minHeight: x.cups ? 4 : 0, borderRadius: 8, backgroundColor: color }} />
              <T size={13} lh={16} color="sub">{DAY_LETTERS[weekday(x.day)]}</T>
              <T size={13} lh={16} w={isToday ? 700 : 600}>{String(Number(x.day.slice(8)))}</T>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

export default function Sips() {
  const hi = useHeroInk();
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
  const [menu, setMenu] = useState<{ kind: 'cup'; cup: Cup } | { kind: 'usual'; usual: Usual } | { kind: 'size'; q: Quick } | null>(null);
  // The tiles stay put while the screen is open, so a second tap lands on the drink the first one did.
  // Coming back from Log a cup, they are worked out again from what has been logged since.
  const [tiles, setTiles] = useState(() => quickSet(useSips.getState().cups));
  const showing = useShowing();
  const wasShowing = useRef(showing);
  useEffect(() => {
    if (showing && !wasShowing.current) setTiles(quickSet(useSips.getState().cups));
    wasShowing.current = showing;
  }, [showing]);
  const lastTap = useRef({ key: '', at: 0 });

  const logCup = (spec: Parameters<typeof s.add>[0], name: string) => {
    // A double tap is one cup. Another tap on the same thing within 0.8 s is ignored.
    const key = `${name}|${spec.drink}|${spec.size}|${spec.milk}`;
    const t = now();
    if (lastTap.current.key === key && t - lastTap.current.at < 800) return;
    lastTap.current = { key, at: t };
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
  const ago = agoLine(s.cups, day, at);

  return (
    <Screen tab="health" gap={16}
      header={<Header title="Sip check" sub="Coffee and tea log" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Log a cup" to="SipAdd" />} />}>
      <Hero bg={HERO.sand} pad={18}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <T size={15} lh={20}>Today</T>
          <T size={15} lh={20}>Limit {s.limitMg} mg</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 10 }}>
          <Vessel kind="cup" size={64} pct={s.limitMg > 0 ? mg / s.limitMg : 0} color={lv === 'ok' ? hi.ink : BAR[lv]} track={hi.soft}
            label={`Caffeine, ${mg} of ${s.limitMg} milligrams`} />
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', columnGap: 8, flexWrap: 'wrap' }}>
            <CountText size={44} lh={50} w={800} title em={-0.03} value={n} format={(v) => `${Math.round(v)} ${Math.round(v) === 1 ? 'cup' : 'cups'}`} />
            <T w={600}>{mg} mg</T>
          </View>
        </View>
        <View style={{ marginBottom: 10 }} accessible accessibilityLabel={`${mg} of ${s.limitMg} milligrams`}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: hi.soft, overflow: 'hidden' }}>
            <View style={{ height: 8, borderRadius: 4, width: `${Math.min(100, s.limitMg > 0 ? Math.round((mg / s.limitMg) * 100) : 0)}%`, backgroundColor: lv === 'ok' ? hi.ink : BAR[lv] }} />
          </View>
          <T size={14} lh={19} w={600} style={{ marginTop: 4 }}>{`${mg} of ${s.limitMg} mg`}</T>
        </View>
        <T size={15} lh={20}>{heroMessage(mg, s.limitMg, s.lastCup, minOf(at))}</T>
        {ago ? <T size={15} lh={20} style={{ marginTop: 2 }}>{ago}</T> : null}
        {close ? <T size={15} lh={20} w={600} style={{ marginTop: 2 }}>{close}</T> : null}
      </Hero>
      <Section title="Tap to log" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map((q) => (
          <Pressable key={q.label + q.spec.size} onPress={() => quick(q)} onLongPress={() => setMenu({ kind: 'size', q })} accessibilityRole="button"
            accessibilityLabel={`Log ${q.label}`} accessibilityHint="Long press to pick a size"
            style={({ pressed }) => ({ flexGrow: 1, flexBasis: 140, minHeight: 112, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 22, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: cupTint(q.spec.drink), alignItems: 'center', justifyContent: 'center' }}><Art xml={cupArt(q.spec.drink)} size={40} /></View>
            <T size={15} lh={20} w={600} center>{q.label}</T>
            <T size={13} lh={17} color="sub" center>{quickSub(q)}</T>
          </Pressable>
        ))}
        <Pressable onPress={() => go('SipAdd')} accessibilityRole="button" accessibilityLabel="Log another drink"
          style={({ pressed }) => ({ flexGrow: 1, flexBasis: 140, minHeight: 112, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}>
          <Icon name="plus" size={28} />
          <T size={15} lh={20} w={600} center>Another drink</T>
          <T size={13} lh={17} color="sub" center>Pick size, milk, time</T>
        </Pressable>
      </View>
      <T size={13} lh={18} color="sub" center>Hold a drink to pick another size.</T>
      <Chart />
      <Section title="Today" />
      <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16 }}>
        {today.length ? today.map((r, i) => (
          <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <Pressable onPress={() => go('SipAdd', { id: r.id })} onLongPress={() => setMenu({ kind: 'cup', cup: r })} accessibilityRole="button"
              accessibilityLabel={`${cupName(r.drink, r.milk)}. ${cupSub(r, at)}`} accessibilityHint="Tap to edit the time. Long press to delete"
              style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 44, minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: cupTint(r.drink), alignItems: 'center', justifyContent: 'center' }}>
                <Icon d={GLOW_ICONS.cup} size={26} color={hi.ink} sw={1.8} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T lh={22}>{cupName(r.drink, r.milk)}</T>
                <T size={14} lh={19} color="sub">{`${cupSub(r, at)}. ${r.mg} mg`}</T>
                {r.price ? <T size={14} lh={19} color="sub">{formatMoney(r.price)}</T> : null}
              </View>
            </Pressable>
            <Pressable onPress={() => removeCup(r)} accessibilityRole="button" accessibilityLabel={`Remove ${cupName(r.drink, r.milk)}`}
              style={{ minWidth: 44, minHeight: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }}>
              <T size={14} lh={19} w={600} color="sub">Remove</T>
            </Pressable>
          </View>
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
      <Section title="Limits" />
      <RowsCard>
        <View style={{ paddingVertical: 8 }}>
          <TimeField label="Last cup by" value={s.lastCup} onChange={(m) => s.setLastCup(m)} />
        </View>
        <View style={{ ...rowWrap, minHeight: 56, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.line }}>
          <T style={rowMain}>Daily limit</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={() => s.setLimit(s.limitMg - 25)} accessibilityRole="button" accessibilityLabel="Lower limit" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>−</T></Pressable>
          <T w={600} center style={{ minWidth: 70 }}>{`${s.limitMg} mg`}</T>
          <Pressable onPress={() => s.setLimit(s.limitMg + 25)} accessibilityRole="button" accessibilityLabel="Raise limit" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>+</T></Pressable>
          </View>
        </View>
        {beans !== null ? (
          <View style={{ borderTopWidth: 1, borderTopColor: c.line }}>
            <Row first lead={<Icon d={GLOW_ICONS.bars} size={22} />} title="Beans and tea leaves" trail={`${beans} low`} to="Supplies" />
          </View>
        ) : null}
      </RowsCard>

      <Sheet open={menu !== null} onClose={() => setMenu(null)} title={menu?.kind === 'cup' ? cupName(menu.cup.drink, menu.cup.milk) : menu?.kind === 'size' ? menu.q.label : menu ? menu.usual.label : ''}>
        {menu?.kind === 'size' ? (
          <View style={{ gap: 8 }}>
            {SIZES.map((z) => {
              const sized = quickAt(menu.q, z);
              const mgz = caffeine(sized.spec.drink, z);
              return (
                <Pressable key={z} onPress={() => { setMenu(null); quick(sized); }} accessibilityRole="button" accessibilityLabel={`Log ${sized.label}, ${mgz} mg`}
                  style={{ minHeight: 52, paddingVertical: 8, paddingHorizontal: 22, borderRadius: 26, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
                  <T w={700} lh={20} center>{`${z}, ${mgz} mg`}</T>
                </Pressable>
              );
            })}
          </View>
        ) : menu?.kind === 'cup' ? (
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
