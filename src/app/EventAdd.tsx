import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { back } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Card, Header, Labeled, NameCard, NavBtn, Note, Pills, Row, Screen, T } from '@/ui';
import { addDays, MONTHS, shortLabel, timeLabel, todayIso, WEEKDAYS, fromIso } from '@/features/calendar/dates';
import { Choice, MonthGrid } from '@/features/calendar/parts';
import { remindAt } from '@/features/calendar/remind';
import { nextFastDay, useCalendar, type FastBasis, type Repeat } from '@/features/calendar/store';
import { syncFastReminders } from '@/features/calendar/sync';

/** Artboard: design/screens/EventAdd.dc.html */

const KINDS = ['Plan', 'Flight', 'Fast', 'Day off'] as const;
type Kind = (typeof KINDS)[number];

const TIPS: Record<Kind, string> = {
  Plan: 'Plans show on Today when the day comes.',
  Flight: 'Flights also add a packing list and an airport cab reminder.',
  Fast: 'You confirm each date. Meal alerts pause that day.',
  'Day off': 'The office habit rests that day.',
};

const PLACEHOLDER: Record<Kind, string> = { Plan: 'Movie with Kabir', Flight: 'Flight to Mumbai', Fast: 'Ekadashi', 'Day off': 'Office holiday' };

const REPEATS: readonly Repeat[] = ['Never', 'Every day', 'Every week', 'Every month', 'Every year'];
const REMINDS = ['None', 'At the time', '1 hour before', 'Evening before', 'Morning of'] as const;
const FAST_REMINDS = ['None', 'Evening before'] as const;

type Open = '' | 'date' | 'time' | 'rep' | 'rem';

function defaults(k: Kind) {
  switch (k) {
    case 'Plan': return { time: 19 * 60 + 30 as number | null, rep: 'Never', rem: '1 hour before', att: 'None' as const };
    case 'Flight': return { time: 7 * 60 + 20 as number | null, rep: 'Never', rem: 'Evening before', att: 'Ticket' as const };
    case 'Fast': return { time: null, rep: 'Every Ekadashi', rem: 'Evening before', att: 'None' as const };
    default: return { time: null, rep: 'Never', rem: 'None', att: 'None' as const };
  }
}

/** Minutes after midnight on `day` (or the evening before) for a reminder choice. */
function reminderMoment(rem: string, day: string, time: number | null): { day: string; min: number } | null {
  switch (rem) {
    case 'At the time': return { day, min: time ?? 9 * 60 };
    case '1 hour before': return { day, min: Math.max(0, (time ?? 9 * 60) - 60) };
    case 'Evening before': return { day: addDays(day, -1), min: 20 * 60 };
    case 'Morning of': return { day, min: 8 * 60 };
    default: return null;
  }
}

function Expand({ children }: { children: ReactNode }) {
  return <View style={{ paddingTop: 4 }}>{children}</View>;
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minWidth: 56, minHeight: 44, paddingHorizontal: 10, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={15} w={600}>{label}</T>
    </Pressable>
  );
}

export default function EventAdd() {
  const fasts = useCalendar((s) => s.fasts);
  const addEvent = useCalendar((s) => s.addEvent);
  const addFast = useCalendar((s) => s.addFast);
  const today = todayIso();

  const [kind, setKind] = useState<Kind>('Plan');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(addDays(today, 2));
  const [time, setTime] = useState<number | null>(defaults('Plan').time);
  const [rep, setRep] = useState<string>('Never');
  const [rem, setRem] = useState<string>('1 hour before');
  const [att, setAtt] = useState<'None' | 'Ticket'>('None');
  const [open, setOpen] = useState<Open>('');
  const [view, setView] = useState(() => { const d = fromIso(addDays(today, 2)); return { y: d.getFullYear(), m: d.getMonth() }; });

  const pickKind = (k: Kind) => {
    const d = defaults(k);
    setKind(k); setTime(d.time); setRep(d.rep); setRem(d.rem); setAtt(d.att); setOpen('');
    if (k === 'Fast') {
      const eka = fasts.find((f) => f.id === 'ekadashi');
      const next = eka ? nextFastDay(eka, today) : null;
      if (next) pickDate(next.date);
    }
  };

  const pickDate = (d: string) => {
    setDate(d);
    const x = fromIso(d);
    setView({ y: x.getFullYear(), m: x.getMonth() });
  };

  const weekday = WEEKDAYS[fromIso(date).getDay()];
  const repeatOptions = kind === 'Fast' ? ['Never', 'Every Ekadashi', 'Every Purnima', 'Every Amavasya', `Every ${weekday}`] : REPEATS;
  const remindOptions: readonly string[] = kind === 'Fast' ? FAST_REMINDS : REMINDS;

  const save = async () => {
    const name = title.trim() || PLACEHOLDER[kind];
    if (kind === 'Fast') {
      let basis: FastBasis;
      if (rep === 'Every Ekadashi') basis = { type: 'tithi', tithis: [11, 26], at: 'sunrise' };
      else if (rep === 'Every Purnima') basis = { type: 'tithi', tithis: [15], at: 'evening' };
      else if (rep === 'Every Amavasya') basis = { type: 'tithi', tithis: [30], at: 'sunrise' };
      else if (rep.startsWith('Every ')) basis = { type: 'weekday', day: fromIso(date).getDay() };
      else basis = { type: 'date', date };
      addFast({ name, basis, repeats: rep === 'Never' ? 'Once' : rep, have: 'Fruit', remind: rem === 'None' ? 'None' : 'The evening before', needsConfirm: basis.type === 'tithi' });
      syncFastReminders().catch(() => {});
    } else {
      const at = reminderMoment(rem, date, time);
      const when = time != null ? `${shortLabel(date)}, ${timeLabel(time)}` : shortLabel(date);
      const notifId = at ? await remindAt(at.day, at.min, name, when, 'Calendar', rep === 'Every day').catch(() => null) : null;
      addEvent({ kind, title: name, date, time, repeat: rep as Repeat, remind: rem, attach: att, notifId });
    }
    back('Calendar');
  };

  const toggle = (k: Open) => setOpen((o) => (o === k ? '' : k));
  const nudge = (d: number) => setTime((t) => (((t ?? 9 * 60) + d) % 1440 + 1440) % 1440);

  return (
    <Screen tab="today" gap={12} header={<Header title="New event" back={{ label: 'Cancel', to: 'Calendar' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <Labeled label="Type">
        <Pills options={KINDS} value={kind} onChange={pickKind} />
      </Labeled>
      <NameCard label="Title" value={title} onChangeText={setTitle} placeholder={PLACEHOLDER[kind]} />
      <Card padH={16} padV={2}>
        <Row first lead="cal" title="Date" trail={shortLabel(date)} onPress={() => toggle('date')} />
        {open === 'date' ? (
          <Expand>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 4 }}>
              <Step label="‹" onPress={() => setView((v) => { const d = new Date(v.y, v.m - 1, 1); return { y: d.getFullYear(), m: d.getMonth() }; })} />
              <T w={600}>{`${MONTHS[view.m]} ${view.y}`}</T>
              <Step label="›" onPress={() => setView((v) => { const d = new Date(v.y, v.m + 1, 1); return { y: d.getFullYear(), m: d.getMonth() }; })} />
            </View>
            <MonthGrid year={view.y} month={view.m} selected={date} onPick={(d) => { pickDate(d); setOpen(''); }}
              onSwipe={(dir) => setView((v) => { const d = new Date(v.y, v.m + dir, 1); return { y: d.getFullYear(), m: d.getMonth() }; })} />
          </Expand>
        ) : null}
        <Row lead="clock" title="Time" trail={time == null ? 'All day' : timeLabel(time)} onPress={() => toggle('time')} />
        {open === 'time' ? (
          <Expand>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 12 }}>
              <Step label="−1 h" onPress={() => nudge(-60)} />
              <Step label="−15 min" onPress={() => nudge(-15)} />
              <Step label="+15 min" onPress={() => nudge(15)} />
              <Step label="+1 h" onPress={() => nudge(60)} />
            </View>
            <Choice options={['All day', 'Set a time'] as const} value={time == null ? 'All day' : 'Set a time'} onPick={(v) => setTime(v === 'All day' ? null : (time ?? 9 * 60))} />
          </Expand>
        ) : null}
        <Row title="Repeat" trail={rep} onPress={() => toggle('rep')} />
        {open === 'rep' ? <Expand><Choice options={repeatOptions} value={rep} onPick={(v) => { setRep(v); setOpen(''); }} /></Expand> : null}
        <Row lead="bell" title="Remind me" trail={rem} onPress={() => toggle('rem')} />
        {open === 'rem' ? <Expand><Choice options={remindOptions} value={rem} onPick={(v) => { setRem(v); setOpen(''); }} /></Expand> : null}
        <Row lead="lock" title="Attach from vault" trail={att} to="Vault" />
      </Card>
      <Note>{TIPS[kind]}</Note>
    </Screen>
  );
}
