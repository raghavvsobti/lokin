/** Pieces shared by the Today stack: month calendar, week of flames, time and day picker. */
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { CellState } from '@/features/habits/streak';
import { FLAME, useTheme } from '@/theme';
import { Card, Flame, IconBtn, Icon, T } from '@/ui';
import { fmtTime, MONTHS, monthCells, today as todayKey, WD_LETTER, WD_SHORT, weekOf, type Days } from './dates';

/* ---------- month calendar ---------- */

function Ring({ color, gap }: { color: string; gap: string }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: -4, left: -4, width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: gap }} />
    </View>
  );
}

function Dot({ kind }: { kind: 'fill' | 'missed' | 'today' }) {
  const { c } = useTheme();
  const st = kind === 'fill' ? { backgroundColor: c.tint } : { borderWidth: 2, borderColor: kind === 'missed' ? FLAME.outer : c.ink };
  return <View style={[{ width: 12, height: 12, borderRadius: 6 }, st]} />;
}

/** Full month with dates: done filled, rest marked, missed ringed, today circled. */
export function MonthCalendar({ sub, cell }: { sub: (year: number, month: number) => string; cell: (k: string) => CellState }) {
  const { c } = useTheme();
  const now = todayKey();
  const [ym, setYm] = useState(() => { const [y, m] = now.split('-').map(Number); return { y, m: m - 1 }; });
  const shift = (n: number) => setYm(({ y, m }) => { const t = m + n; return { y: y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 }; });
  const cells = monthCells(ym.y, ym.m);
  const rows: (string | null)[][] = [];
  cells.forEach((k, i) => { if (i % 7 === 0) rows.push([]); rows[rows.length - 1].push(k); });
  while (rows[rows.length - 1].length < 7) rows[rows.length - 1].push(null);
  return (
    <Card padH={12} padV={14}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={20} lh={25} w={700}>{`${MONTHS[ym.m]} ${ym.y}`}</T>
          <T size={14} lh={19} color="sub">{sub(ym.y, ym.m)}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <IconBtn icon="back" label="Previous month" onPress={() => shift(-1)} />
          <IconBtn icon="go" label="Next month" onPress={() => shift(1)} />
        </View>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WD_LETTER.map((l, i) => <T key={i} size={13} lh={20} color="sub" center style={{ flex: 1 }}>{l}</T>)}
      </View>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', marginTop: 4 }}>
          {r.map((k, j) => {
            if (!k) return <View key={j} style={{ flex: 1 }} />;
            const s = cell(k);
            const isToday = k === now;
            return (
              <View key={k} style={{ flex: 1, alignItems: 'center', gap: 2 }} accessible accessibilityLabel={`${Number(k.slice(8))}${s.fill ? ', done' : s.missed ? ', missed' : ''}${s.label ? `, ${s.label}` : ''}${isToday ? ', today' : ''}`}>
                <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: s.fill ? c.tint : 'transparent', borderWidth: s.missed ? 2 : 0, borderColor: FLAME.outer }}>
                  {isToday ? <Ring color={c.ink} gap={c.paper} /> : null}
                  <T size={15} lh={20} w={s.fill ? 600 : 400} color={s.fill ? c.onink : s.missed ? FLAME.outer : c.sub}>{String(Number(k.slice(8)))}</T>
                </View>
                <T size={11} lh={12} color="sub" style={{ height: 12 }}>{s.label}</T>
              </View>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 }}>
        {(['fill', 'missed', 'today'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Dot kind={k} />
            <T size={13} lh={18} color="sub">{k === 'fill' ? 'Done' : k === 'missed' ? 'Missed' : 'Today'}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

/* ---------- this week as flames ---------- */

/** Mon..Sun with a flame each and the date, today in a dark pill. Uses the current theme, so it works inside a Hero too. */
export function WeekFlames({ lit }: { lit: (k: string) => boolean }) {
  const { c } = useTheme();
  const now = todayKey();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {weekOf(now).map((k, i) => {
        const on = k <= now && lit(k);
        const isToday = k === now;
        const col = k <= now ? c.ink : c.sub;
        return (
          <View key={k} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${WD_SHORT[i]} ${Number(k.slice(8))}${on ? ', lit' : ''}`}>
            <T size={13} lh={16} w={isToday ? 600 : 400} color={col}>{WD_SHORT[i]}</T>
            <Flame size={30} lit={on} />
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? c.ink : 'transparent' }}>
              <T size={13} lh={16} w={600} color={isToday ? c.onink : col}>{String(Number(k.slice(8)))}</T>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/* ---------- time and days ---------- */

function Step({ label, sign, onPress }: { label: string; sign: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={24} lh={28}>{sign}</T>
    </Pressable>
  );
}

export function DayPills({ days, onChange }: { days: Days; onChange: (d: Days) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      {WD_LETTER.map((l, i) => (
        <Pressable key={i} onPress={() => onChange(days.map((v, j) => (j === i ? !v : v)))} accessibilityRole="checkbox" accessibilityState={{ checked: days[i] }} accessibilityLabel={WD_SHORT[i]}
          style={{ flex: 1, minHeight: 46, paddingHorizontal: 2, borderRadius: 23, backgroundColor: days[i] ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
          <T size={15} w={600} color={days[i] ? c.onink : c.ink}>{l}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** − time + over day pills. `big` is the AlarmEdit look (48 Gabarito), else HabitAdd (40 Inter). */
export function TimeCard({ minutes, onMinutes, days, onDays, big, step = 5, label, footer }: {
  minutes: number; onMinutes: (m: number) => void; days?: Days; onDays?: (d: Days) => void; big?: boolean; step?: number; label?: (m: number) => string; footer?: ReactNode;
}) {
  const move = (v: number) => onMinutes((minutes + v + 1440) % 1440);
  const unit = step === 5 ? '5 minutes' : `${step} minutes`;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Step label={`${unit} earlier`} sign="−" onPress={() => move(-step)} />
        {(() => {
          // "7:00 am" stays on one line: the am or pm drops to a smaller size so a large font never wraps it.
          const txt = (label ?? fmtTime)(minutes);
          const m = /^(.+?)\s?([ap]\.?m\.?)$/i.exec(txt);
          const body = m ? <>{m[1]}<T size={big ? 24 : 20} lh={big ? 56 : 48} w={700}>{`\u00a0${m[2]}`}</T></> : txt;
          return big ? (
            <T size={48} lh={56} w={700} title em={-0.03} center style={{ flexShrink: 1 }}>{body}</T>
          ) : (
            <T size={40} lh={48} w={700} center style={{ flexShrink: 1 }}>{body}</T>
          );
        })()}
        <Step label={`${unit} later`} sign="+" onPress={() => move(step)} />
      </View>
      {days && onDays ? <View style={{ marginTop: big ? 16 : 14 }}><DayPills days={days} onChange={onDays} /></View> : null}
      {footer}
    </Card>
  );
}

/** Row icon at the artboard's 22 px. */
export const Lead = ({ name, d }: { name?: Parameters<typeof Icon>[0]['name']; d?: string }) => <Icon name={name} d={d} size={22} />;
