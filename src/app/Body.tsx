import { useState } from 'react';
import { View } from 'react-native';

import { GLOW_ICONS, Stats } from '@/features/glow/parts';
import { useGlow, type Illness } from '@/features/glow/store';
import { minutesOf } from '@/features/gym/logic';
import { useGym } from '@/features/gym/store';
import { dayCount } from '@/features/medicine/logic';
import { formatDay, plural } from '@/lib/format';
import { addDays, atMin, dayKey, useNow, weekday } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, DateField, Field, Group, H2, Header, Icon, Note, Screen, Section, Sheet, T, TextBtn, ConfirmSheet, toast, type RowSpec } from '@/ui';

/** Artboard: design/screens/Body.dc.html. P1: no Health Connect yet, so sleep and steps stay empty. */

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Body() {
  const { c } = useTheme();
  const at = useNow();
  const today = dayKey(at);
  const body = useGlow((s) => s.body);
  const illnesses = useGlow((s) => s.illnesses);
  const sessions = useGym((s) => s.sessions);
  const [open, setOpen] = useState<Illness | null>(null);
  const [note, setNote] = useState('');
  const [end, setEnd] = useState<string | null>(null);
  const [del, setDel] = useState(false);

  const last = [...sessions].filter((s) => s.deletedAt === null && s.status === 'done').sort((a, b) => b.date.localeCompare(a.date))[0];
  const sleepToday = body.find((b) => b.deletedAt === null && b.day === today);
  const nights = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const hasNights = nights.some((d) => body.some((b) => b.day === d && b.sleepMin));
  const hm = (min: number) => `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;

  const diary = illnesses.filter((i) => i.deletedAt === null).sort((a, b) => b.startedAt - a.startedAt);
  const rows: RowSpec[] = diary.map((s) => {
    const days = dayCount(s.startedAt, at, s.endedAt);
    return {
      key: s.id, lead: <Icon d={GLOW_ICONS.thermo} size={22} />, title: s.symptom,
      sub: s.endedAt ? [plural(days, 'day'), s.note].filter(Boolean).join('. ') : [`Day ${days}`, s.note].filter(Boolean).join('. '),
      trail: s.endedAt ? formatDay(dayKey(s.startedAt), 'monthYear') : 'Now',
      onPress: () => { setOpen(s); setNote(s.note); setEnd(s.endedAt ? dayKey(s.endedAt) : null); },
    };
  });

  const saveIllness = () => {
    if (!open) return;
    const p: Partial<Illness> = { note: note.trim() };
    if (end) p.endedAt = Math.max(atMin(end, 12 * 60), open.startedAt);
    useGlow.getState().updateIllness(open.id, p);
    setOpen(null);
  };

  return (
    <Screen tab="health" gap={16} header={<Header title="Recharge" back={{ label: 'Glow', to: 'Health' }} />}>
      <Card>
        <Stats items={[
          { value: sleepToday?.sleepMin ? hm(sleepToday.sleepMin) : '–', label: 'sleep' },
          { value: sleepToday?.steps != null ? new Intl.NumberFormat().format(sleepToday.steps) : '–', label: 'steps' },
          { value: last ? `${minutesOf(last)}m` : '–', label: last ? `gym, ${DAYS[weekday(last.date)]}` : 'gym' },
        ]} />
      </Card>
      <Card>
        <H2 title="Sleep, last 7 nights" right="Last night in color" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }} accessible accessibilityLabel={hasNights ? `Sleep per night: ${nights.map((d) => { const m = body.find((b) => b.day === d)?.sleepMin; return `${DAYS[weekday(d)]} ${m ? hm(m) : 'no data'}`; }).join(', ')}` : 'No sleep data yet'}>
          {nights.map((d, i) => {
            const m = body.find((b) => b.day === d)?.sleepMin ?? 0;
            return (
              <View key={d} style={{ flex: 1, height: 130, alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                {m ? <View style={{ width: '100%', height: Math.min(106, (m / 600) * 130), borderRadius: 8, backgroundColor: i === 6 ? c.tint : c.fill }} /> : <View style={{ width: '100%', height: 4, borderRadius: 2, backgroundColor: c.fill }} />}
                <T size={13} lh={18} color="sub">{LETTERS[weekday(d)]}</T>
              </View>
            );
          })}
        </View>
        {!hasNights ? <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>No sleep data yet</T> : null}
      </Card>
      {rows.length ? <Section title="Sick diary" /> : null}
      {rows.length ? <Group rows={rows} /> : null}
      <Note>Sleep and steps show up once Health Connect is on. Not here yet.</Note>

      <Sheet open={open !== null} onClose={() => setOpen(null)} title={open ? `${open.symptom}, ${formatDay(dayKey(open.startedAt), 'monthYear')}` : ''}>
        <Field value={note} onChangeText={setNote} placeholder="Add a note" accessibilityLabel="Note" multiline />
        {open?.endedAt !== null ? <DateField label="Ended" value={end} onChange={setEnd} onClear={() => setEnd(null)} /> : null}
        <Btn label="Save" onPress={saveIllness} />
        <TextBtn label="Delete" onPress={() => setDel(true)} />
      </Sheet>
      <ConfirmSheet open={del} title="Delete this entry?" confirmLabel="Delete" cancelLabel="Keep it" danger onCancel={() => setDel(false)}
        onConfirm={() => {
          if (open) { const id = open.id; useGlow.getState().removeIllness(id); toast('Deleted', { action: { label: 'Undo', onPress: () => useGlow.getState().restoreIllness(id) } }); }
          setDel(false); setOpen(null);
        }} />
    </Screen>
  );
}
