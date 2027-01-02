/** Parts of the Med kit screen: search and filter bar, rows, and the sheets. HS-1 and HS-8 bind every line of copy here. */
import { Image } from 'expo-image';
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { rowMain, rowTrail, rowWrap } from '@/features/fx/rowfit';
import { formatDay, formatTime, plural } from '@/lib/format';
import { uriOf } from '@/lib/media';
import { go } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Check, Field, Group, Icon, IconBtn, Press, Sheet, T, TextBtn, type RowSpec } from '@/ui';

import { logDose } from './actions';
import { FLAGS, purposeText, searchScore, SORTS, type Flag, type Query, type Sort, type Use } from './cabinet';
import { courseEnded, daysLeft, expiryText } from './logic';
import { useMedicine, type DoseLog, type Med } from './store';

const X = '<path d="M6 6l12 12M18 6L6 18"/>';
const MINUS = '<path d="M5 12h14"/>';
const DOWN = '<path d="M7 10l5 5 5-5"/>';

/* ---------- search and filters ---------- */

function FilterChip({ label, n, on, down, onPress, a11y }: { label: string; n?: number; on: boolean; down?: boolean; onPress: () => void; a11y?: string }) {
  const { c } = useTheme();
  const ink = on ? c.onink : c.ink;
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={a11y ?? (n === undefined ? label : `${label}, ${n}`)} to={0.95}
      style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? c.ink : c.fill, borderWidth: 1.5, borderColor: on ? c.ink : c.line }}>
      <T size={15} lh={20} w={600} color={ink}>{label}</T>
      {n !== undefined && !on ? <T size={15} lh={20} color="sub">{String(n)}</T> : null}
      {on ? <Icon d={X} size={16} color={ink} /> : down ? <Icon d={DOWN} size={18} color={ink} /> : null}
    </Press>
  );
}

/** Stays put while the list scrolls, so a search or a filter is always one tap away. */
export function KitBar({ view, uses, flags, onChange, onUses, onSort }: {
  view: Query; uses: readonly Use[]; flags: readonly { key: Flag; label: string; n: number }[];
  onChange: (p: Partial<Query>) => void; onUses: () => void; onSort: () => void;
}) {
  const { c } = useTheme();
  const use = view.use ? uses.find((u) => u.key === view.use) : undefined;
  // A picked filter stays on the bar even when another one leaves it with nothing, so it can be taken off.
  const chips = view.flag && !flags.some((f) => f.key === view.flag) ? [{ ...FLAGS.find((f) => f.key === view.flag)!, n: 0 }, ...flags] : flags;
  return (
    <View style={{ gap: 8, paddingBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, minHeight: 48, paddingLeft: 14, paddingRight: 2, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line }}>
          <Icon name="find" size={20} color="sub" />
          <Field value={view.q} onChangeText={(q) => onChange({ q })} placeholder="Search name or use" accessibilityLabel="Search the Med kit" autoCorrect={false} returnKeyType="search"
            style={{ flex: 1, minWidth: 0, minHeight: 44 }} />
          {view.q ? (
            <Pressable onPress={() => onChange({ q: '' })} accessibilityRole="button" accessibilityLabel="Clear search" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={X} size={18} color="sub" />
            </Pressable>
          ) : null}
        </View>
        <IconBtn icon="gear" label="Sort and select" onPress={onSort} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {uses.length ? (
          <FilterChip label={use?.label ?? 'Used for'} on={!!view.use} down onPress={() => (view.use ? onChange({ use: null }) : onUses())}
            a11y={view.use ? `Used for ${use?.label ?? ''}. Tap to clear` : 'Used for. Pick a use'} />
        ) : null}
        {chips.map((f) => <FilterChip key={f.key} label={f.label} n={f.n} on={view.flag === f.key} onPress={() => onChange({ flag: view.flag === f.key ? null : f.key })} />)}
      </ScrollView>
    </View>
  );
}

/* ---------- a row ---------- */

export type Tone = 'danger' | 'ink' | 'sub';
type RowProps = { id: string; name: string; detail: string; trail: string; spoken: string; tone: Tone; first: boolean; last: boolean; picked: boolean | null; onPress: (id: string) => void; onHold: (id: string) => void };

/** One medicine. The rows of a block share a card: the first rounds the top, the last the bottom. Plain values only, so a keystroke redraws just the rows that changed. */
export const KitRow = memo(function KitRow({ id, name, detail, trail, spoken, tone, first, last, picked, onPress, onHold }: RowProps) {
  const { c } = useTheme();
  const choosing = picked !== null;
  return (
    <Pressable onPress={() => onPress(id)} onLongPress={() => onHold(id)} accessibilityRole={choosing ? 'checkbox' : 'button'} accessibilityState={choosing ? { checked: picked } : undefined}
      accessibilityLabel={spoken} accessibilityHint={choosing ? undefined : 'Long press to select several'}
      style={({ pressed }) => [{
        flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 16, backgroundColor: c.card,
        borderTopWidth: first ? 0 : 1, borderTopColor: c.line,
        borderTopLeftRadius: first ? 22 : 0, borderTopRightRadius: first ? 22 : 0, borderBottomLeftRadius: last ? 22 : 0, borderBottomRightRadius: last ? 22 : 0,
      }, pressed && { opacity: 0.6 }]}>
      {choosing ? <Check on={picked} /> : null}
      <View style={[rowWrap, { flex: 1, minWidth: 0 }]}>
        <View style={rowMain}>
          <T lh={22} w={500}>{name}</T>
          {detail ? <T size={14} lh={19} color="sub">{detail}</T> : null}
        </View>
        <View style={rowTrail}><T size={15} lh={20} w={tone === 'sub' ? 400 : 600} color={tone} style={{ flexShrink: 1, textAlign: 'right' }}>{trail}</T></View>
      </View>
    </Pressable>
  );
});

/* ---------- sheets ---------- */

/** Every use the user wrote on a medicine, with its count. */
export function UsesSheet({ open, onClose, uses, onPick }: { open: boolean; onClose: () => void; uses: readonly Use[]; onPick: (key: string) => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Used for">
      <Group rows={uses.map((u) => ({ key: u.key, title: u.label, trail: String(u.n), onPress: () => { onClose(); onPick(u.key); } }))} />
    </Sheet>
  );
}

export function SortSheet({ open, onClose, sort, onSort, onSelect }: { open: boolean; onClose: () => void; sort: Sort; onSort: (s: Sort) => void; onSelect: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Sort by">
      <Group rows={SORTS.map((s) => ({ key: s.key, title: s.label, trail: <View style={{ width: 24, height: 24 }}>{s.key === sort ? <Icon name="check" size={24} /> : null}</View>, onPress: () => { onClose(); onSort(s.key); } }))} />
      <Btn kind="s" label="Select several" onPress={() => { onClose(); onSelect(); }} />
    </Sheet>
  );
}

/** How many medicines "What did you take?" lists before you type. */
const PICKS = 12;

/** "What did you take?": the last ones logged come first, and typing finds any other. */
export function LogSheet({ open, onClose, meds, doses }: { open: boolean; onClose: () => void; meds: readonly Med[]; doses: readonly DoseLog[] }) {
  const { c } = useTheme();
  const [q, setQ] = useState('');
  useEffect(() => { if (open) setQ(''); }, [open]);
  const rows = useMemo(() => {
    if (!open) return [];
    if (q.trim()) return meds.map((m) => ({ m, s: searchScore(m, q) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s || a.m.name.localeCompare(b.m.name)).map((r) => r.m);
    const last = new Map<string, number>();
    for (const d of doses) if (d.deletedAt === null) last.set(d.medId, Math.max(last.get(d.medId) ?? 0, d.at));
    return [...meds].sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  }, [open, q, meds, doses]);
  const more = rows.length - PICKS;
  return (
    <Sheet open={open} onClose={onClose} title="What did you take?">
      <T size={14} lh={19} color="sub">One tap logs a dose now. Undo is on the message that follows.</T>
      {meds.length > PICKS ? (
        <View style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.fill }}>
          <Icon name="find" size={20} color="sub" />
          <Field value={q} onChangeText={setQ} placeholder="Search name or use" accessibilityLabel="Search what you took" autoCorrect={false} style={{ flex: 1, minWidth: 0, minHeight: 44 }} />
        </View>
      ) : null}
      {rows.length ? (
        <Group rows={rows.slice(0, PICKS).map((m) => ({ key: m.id, title: m.name, sub: m.dose.trim() || (m.purpose.trim() ? `For ${purposeText(m.purpose)}` : undefined), onPress: () => { onClose(); logDose(m.id); } }))} />
      ) : <T size={15} lh={20} color="sub">Nothing here matches. Expired medicines, finished courses and the ones under Today are not in this list.</T>}
      {more > 0 ? <T size={14} lh={19} color="sub">{`${more} more. Type a name or a use to find them.`}</T> : null}
    </Sheet>
  );
}

/** One medicine at a glance, from the label the user copied. Only the lines that were filled in. */
export function MedSheet({ med, onClose, onDelete, today, doses }: { med: Med | null; onClose: () => void; onDelete: (m: Med) => void; today: string; doses: readonly DoseLog[] }) {
  const { c } = useTheme();
  const [asking, setAsking] = useState(false);
  useEffect(() => { setAsking(false); }, [med?.id]);
  const last = useMemo(() => (med ? doses.reduce((at, d) => (d.deletedAt === null && d.medId === med.id ? Math.max(at, d.at) : at), 0) : 0), [med, doses]);
  if (!med) return <Sheet open={false} onClose={onClose} title="">{null}</Sheet>;
  const m = med;
  if (asking) {
    return (
      <Sheet open onClose={onClose} title={`Delete ${m.name}?`}>
        <T size={15} lh={20} color="sub">Its dose history stays in your log.</T>
        <Btn label="Delete" bg={c.danger} color={c.ondanger} onPress={() => { onClose(); onDelete(m); }} />
        <Btn label="Keep it" kind="s" onPress={() => setAsking(false)} />
      </Sheet>
    );
  }
  const d = daysLeft(m, today);
  // The word first, then the date as printed: `Expired, Aug 2026`, `In 12 days, 22 Dec`, `May 2027`.
  const near = d === null || d > 30 ? '' : d < 0 ? 'Expired' : d === 0 ? 'Today' : `In ${plural(d, 'day')}`;
  const expiry = near ? `${near}, ${expiryText(m)}` : expiryText(m);
  const line = (title: string, value: string, strong?: boolean): RowSpec => ({
    key: title, title: <T size={14} lh={19} color="sub">{title}</T>, sub: <T lh={22} w={strong ? 600 : 400} color={strong ? 'danger' : undefined}>{value}</T>,
  });
  const gap = m.gapHours !== null ? plural(m.gapHours, 'hour') : m.gapText.trim();
  const most = m.maxDoses !== null ? plural(m.maxDoses, 'dose') : m.maxDayText.trim();
  const stock = (n: number) => useMedicine.getState().save({ ...m, stock: Math.max(0, n) });
  const rows: RowSpec[] = [
    ...(m.purpose.trim() ? [line('Used for', purposeText(m.purpose).replace(/^\p{Ll}/u, (ch) => ch.toUpperCase()))] : []),
    line('Dose on your label', m.dose.trim() || 'Not copied yet'),
    ...(gap ? [line('Gap between doses', gap)] : []),
    ...(most ? [line('Most in a day', most)] : []),
    ...(m.food !== 'Either' ? [line('Food', m.food)] : []),
    ...(m.warnings.trim() ? [line('Warnings', m.warnings.trim())] : []),
    line('Expires', expiry, d !== null && d < 0),
    ...(courseEnded(m, today) && m.course ? [line('Course', `Ended ${formatDay(m.course.endsOn, 'short')}`)] : m.prescribed && m.course ? [line('Course', `Until ${formatDay(m.course.endsOn, 'short')}`)] : []),
    ...(m.ingredients.length ? [line('Active ingredient', m.ingredients.join(', '))] : []),
    ...(m.when.trim() ? [line('Take it', m.when.trim())] : []),
    ...(m.remindTimes.length ? [line('Reminders', m.remindTimes.map((t) => formatTime(t)).join(', '))] : []),
    ...(last ? [line('Last logged', formatDay(dayKey(last), 'short'))] : []),
  ];
  if (m.stock !== null) {
    rows.push({
      key: 'left', title: <T size={14} lh={19} color="sub">Left</T>, sub: <T lh={22}>{m.unit === 'other' ? String(m.stock) : `${m.stock} ${m.unit}`}</T>,
      trail: (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Press onPress={() => stock(m.stock! - 1)} disabled={m.stock <= 0} accessibilityRole="button" accessibilityLabel="One fewer left" to={0.9}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, alignItems: 'center', justifyContent: 'center', opacity: m.stock <= 0 ? 0.4 : 1 }}>
            <Icon d={MINUS} size={22} />
          </Press>
          <IconBtn icon="plus" label="One more left" onPress={() => stock(m.stock! + 1)} />
        </View>
      ),
    });
  }
  return (
    <Sheet open onClose={onClose} title={m.name}>
      {m.labelPhoto ? <Image source={{ uri: uriOf(m.labelPhoto) }} style={{ width: '100%', height: 160, borderRadius: 16, backgroundColor: c.fill }} contentFit="cover" accessibilityLabel="Label photo" /> : null}
      <Group rows={rows} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Log a dose" kind="s" style={{ flex: 1 }} onPress={() => { onClose(); logDose(m.id); }} />
        <Btn label="Edit" style={{ flex: 1 }} onPress={() => { onClose(); go('MedAdd', { id: m.id }); }} />
      </View>
      <View style={{ alignItems: 'center' }}><TextBtn label="Delete medicine" onPress={() => setAsking(true)} /></View>
    </Sheet>
  );
}
