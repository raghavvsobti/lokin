import '@/features/calendar/selectors';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { rowMain, rowTrail, rowWrap } from '@/features/fx/rowfit';
import { Platform, Pressable, View } from 'react-native';

import { usePickedDoc } from '@/features/calendar/actions';
import { nextFastDays, placeFor } from '@/features/calendar/fasts';
import { shortDay } from '@/features/calendar/format';
import { Choice } from '@/features/calendar/parts';
import { firstReminderPassed } from '@/features/calendar/planners';
import { AMAVASYA, EKADASHI, PURNIMA, REMINDS, REPEATS, liveEvents, useCalendar, type FastBasis, type Remind, type Repeat } from '@/features/calendar/store';
import { findZones, zoneOf, cityOfZone } from '@/features/squad/zones';
import { reconcile, openNotifySettings, requestNotifyPermission } from '@/lib/notify';
import { back, go } from '@/lib/routes';
import { activeTz, addDays, dayKey, isDay, minOf, now, parseDay, weekday, type Day, type Min } from '@/lib/time';
import { useTheme } from '@/theme';
import { SaveBar } from '@/features/today/SaveBar';
import { Card, ConfirmSheet, DateField, EmptyState, Field, Header, Icon, Labeled, Note, Pills, Screen, Sheet, T, TimeField, Toggles, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/EventAdd.dc.html. Doubles as the edit screen: EventAdd?id=... */

const KINDS = ['Plan', 'Flight', 'Fast', 'Day off'] as const;
type Kind = (typeof KINDS)[number];

/** Only what is true today (SQUAD EventAdd 11). The artboard lines come back when their features ship. */
const TIPS: Record<Kind, string> = {
  Plan: 'Plans show on your Calendar. The next one shows on Today.',
  Flight: 'Attach your ticket from the vault.',
  Fast: 'You confirm each date.',
  'Day off': 'Days off show on your Calendar.',
};

/** Hints only. A hint is never saved (SQUAD-EventAdd-03). */
const PLACEHOLDER: Record<Kind, string> = { Plan: 'Dentist', Flight: 'Flight', Fast: 'Fast', 'Day off': 'Day off' };

const FAST_REPEATS = ['Never', 'Every Ekadashi', 'Every Purnima', 'Every Amavasya'] as const;
const FAST_REMINDS = ['None', 'Evening before'] as const;
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** From 11 pm a plan for "today" has nowhere to go, so a fresh plan opens on tomorrow morning. */
const lateNight = (): boolean => minOf(now()) >= 23 * 60;
/** The next full hour, or 11 pm at the latest. After 11 pm it is 9 am (on tomorrow, see `lateNight`). */
const nextHour = (): Min => (lateNight() ? 9 * 60 : Math.min(23 * 60, (Math.floor(minOf(now()) / 60) + 1) * 60));

function defaults(k: Kind): { time: Min | null; allDay: boolean; rep: string; rem: string } {
  switch (k) {
    case 'Plan': return { time: nextHour(), allDay: false, rep: 'Never', rem: '1 hour before' };
    case 'Flight': return { time: null, allDay: false, rep: 'Never', rem: 'Evening before' };
    case 'Fast': return { time: null, allDay: true, rep: 'Every Ekadashi', rem: 'Evening before' };
    default: return { time: null, allDay: true, rep: 'Never', rem: 'None' };
  }
}

function basisOf(rep: string, date: Day): FastBasis {
  if (rep === 'Every Ekadashi') return EKADASHI;
  if (rep === 'Every Purnima') return PURNIMA;
  if (rep === 'Every Amavasya') return AMAVASYA;
  if (rep.startsWith('Every ')) return { type: 'weekday', day: weekday(date) };
  return { type: 'date', date };
}

function Expand({ children }: { children: ReactNode }) {
  return <View style={{ paddingTop: 4 }}>{children}</View>;
}

/** A row that opens a set of choices underneath, in the Group look. */
function ChoiceRow({ title, trail, lead, open, onToggle, children }: { title: string; trail: string; lead?: 'bell' | 'lock' | 'pin'; open: boolean; onToggle: () => void; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={`${title}, ${trail}`} accessibilityState={{ expanded: open }}
        style={{ ...rowWrap, minHeight: 56, paddingVertical: 8 }}>
        {lead ? <Icon name={lead} size={22} /> : null}
        <View style={rowMain}><T lh={22}>{title}</T></View>
        <View style={rowTrail}>
          <T size={15} lh={20} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{trail}</T>
          <Icon name="go" size={18} color={c.sub} />
        </View>
      </Pressable>
      {open ? <Expand>{children}</Expand> : null}
    </Card>
  );
}

function ZonePick({ value, onPick }: { value: string; onPick: (tz: string) => void }) {
  const [q, setQ] = useState('');
  const phone = activeTz();
  const hits = q.trim() ? findZones(q, 6) : [];
  return (
    <View style={{ gap: 8, paddingBottom: 12 }}>
      <Field value={q} onChangeText={setQ} placeholder="Search a city" accessibilityLabel="Search a city" style={{ minHeight: 44 }} />
      <Choice options={[cityOfZone(phone), ...hits.map((z) => z.city).filter((c) => c !== cityOfZone(phone))]} value={cityOfZone(value)}
        onPick={(city) => onPick(city === cityOfZone(phone) ? phone : (hits.find((z) => z.city === city)?.tz ?? phone))} />
    </View>
  );
}

function DeleteSheet({ repeating, title, onThis, onAll, onClose }: { repeating: boolean; title: string; onThis: () => void; onAll: () => void; onClose: () => void }) {
  const { c } = useTheme();
  const btn = (label: string, press: () => void, danger = false) => (
    <Pressable key={label} onPress={press} accessibilityRole="button" accessibilityLabel={label}
      style={{ minHeight: 48, borderRadius: 24, backgroundColor: danger ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
      <T w={600} color={danger ? c.onink : c.ink}>{label}</T>
    </Pressable>
  );
  return (
    <Sheet open onClose={onClose} title={repeating ? 'Delete this event or all?' : `Delete ${title}?`}>
      {repeating ? [btn('This one', onThis), btn('All of them', onAll, true), btn('Cancel', onClose)] : [btn('Delete', onAll, true), btn('Cancel', onClose)]}
    </Sheet>
  );
}

export default function EventAdd() {
  const { c } = useTheme();
  const { id, date: dateParam, day: dayParam, kind: kindParam } = useLocalSearchParams<{ id?: string; date?: string; day?: string; kind?: string }>();
  const events = useCalendar((s) => s.events);
  const existing = id ? liveEvents({ events }).find((e) => e.id === id) : undefined;
  const missing = !!id && !existing;
  const today = dayKey();
  const edit = !!existing;

  // A new event can open on a kind ("Add a fast"). Anything else falls back to Plan.
  const startKind: Kind = (KINDS as readonly string[]).includes(kindParam ?? '') ? (kindParam as Kind) : 'Plan';
  const base = existing
    ? { kind: existing.kind as Kind, time: existing.time, allDay: existing.time === null, rep: existing.repeat as string, rem: existing.remind as string }
    : defaults(startKind);
  const [kind, setKind] = useState<Kind>(existing?.kind ?? startKind);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState<Day>(existing?.date ?? (isDay(dateParam) ? dateParam : lateNight() ? addDays(today, 1) : today));
  const [allDay, setAllDay] = useState(base.allDay);
  const [time, setTime] = useState<Min | null>(base.time);
  const [tz, setTz] = useState<string>(existing?.tz ?? activeTz());
  const [rep, setRep] = useState<string>(base.rep);
  // A fresh plan starts at the next full hour today, so "1 hour before" has always gone by already.
  // It opened with a warning nobody caused. Until you pick a reminder yourself, the form uses
  // one that still rings: "At the time" when an hour before is already behind you.
  const [remPick, setRem] = useState<string | null>(existing ? base.rem : null);
  const [remBase, setRemBase] = useState<string>(base.rem);
  const [docId, setDocId] = useState<string | null>(existing?.vaultDocId ?? null);
  const [open, setOpen] = useState<'' | 'zone' | 'rep' | 'rem'>('');
  // The red line sits under the block at fault: `hintAt` says which, `hint` says what.
  const [hint, setHint] = useState('');
  const [hintAt, setHintAt] = useState<'title' | 'time'>('title');
  const titleBox = useRef<NudgeRef>(null);
  const timeBox = useRef<NudgeRef>(null);
  const [discard, setDiscard] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const saving = useRef(false);
  const picked = usePickedDoc((s) => s.picked);
  const rem = remPick ?? (remBase === '1 hour before' && time !== null && !allDay && firstReminderPassed({ remind: '1 hour before', time, tz: kind === 'Flight' ? tz : null, date }, now()) ? 'At the time' : remBase);
  const start = useRef(JSON.stringify([kind, title, date, allDay, time, tz, rep, rem, docId]));

  useEffect(() => {
    usePickedDoc.setState({ picked: null });
  }, []);
  useEffect(() => {
    if (picked) setDocId(picked.id);
  }, [picked]);

  if (missing) {
    return (
      <Screen tab="today" header={<Header title="Not found" back={{ label: 'Calendar', to: 'Calendar' }} />}>
        <EmptyState title="This isn't here anymore." body="This event isn't here." action={{ label: 'Back', to: 'Calendar' }} />
      </Screen>
    );
  }

  const dirty = JSON.stringify([kind, title, date, allDay, time, tz, rep, rem, docId]) !== start.current;
  const isFast = kind === 'Fast';
  const needTitle = !isFast;
  const blocked = needTitle && !title.trim();
  const pickKind = (k: Kind) => {
    const d = defaults(k);
    setKind(k); setAllDay(d.allDay); setTime(d.time); setRep(d.rep); setRemBase(d.rem); setRem(null); setOpen(''); setHint('');
  };

  const weekdayName = WEEKDAYS[weekday(date)]!;
  const repeatOptions: readonly string[] = isFast ? [...FAST_REPEATS, `Every ${weekdayName}`] : REPEATS;
  const remindOptions: readonly string[] = isFast ? FAST_REMINDS : REMINDS;
  const showDate = !isFast || rep === 'Never' || rep === `Every ${weekdayName}`;
  const timeOn = !isFast && !(kind !== 'Flight' && allDay);
  const pickedName = picked && picked.id === docId ? picked.name : docId ? 'Attached' : 'None';
  const leap = rep === 'Every year' && parseDay(date).m === 2 && parseDay(date).d === 29;
  const pastDate = date < today;
  const reminderPassed = !isFast && !edit && rem !== 'None' && !pastDate && firstReminderPassed({ remind: rem as Remind, time: timeOn ? time : null, tz: kind === 'Flight' ? tz : null, date }, now());

  const askReminders = async () => {
    const p = await requestNotifyPermission().catch(() => 'denied' as const);
    if (p !== 'granted') toast('Saved. Reminders are off. Turn them on in settings.', { action: { label: 'Open settings', onPress: () => void openNotifySettings().catch(() => undefined) }, ms: 8000 });
  };

  const save = async () => {
    if (saving.current) return;
    // Save with something missing: buzz, shake the block at fault and say what is missing under it.
    if (blocked) { setHintAt('title'); setHint('Add a title first.'); return refuse(titleBox); }
    if (kind === 'Flight' && time === null) { setHintAt('time'); setHint('Add the flight time.'); return refuse(timeBox); }
    saving.current = true;
    try {
      const s = useCalendar.getState();
      if (isFast) {
        const label = rep === 'Never' ? 'Fast' : rep.replace(/^Every /, '');
        const ruleId = s.addFast({ name: title.trim() || label, basis: basisOf(rep, date), remind: rem !== 'None' });
        const rule = useCalendar.getState().fasts.find((f) => f.id === ruleId)!;
        const next = nextFastDays(rule, [], dayKey(), 2, placeFor());
        const confirm = rule.basis.type === 'tithi' ? ' Confirm each one.' : '';
        if (next.length) toast(`Next dates: ${next.map((f) => shortDay(f.date)).join(', ')}.${confirm}`, { ms: 8000 });
        void reconcile('fast').catch(() => undefined);
        router.replace({ pathname: '/Fast', params: { id: ruleId } } as never);
        return;
      }
      const input = {
        kind: kind as 'Plan' | 'Flight' | 'Day off', title: title.trim(), date, time: timeOn ? time : null,
        tz: kind === 'Flight' ? tz : null, repeat: rep as Repeat, remind: rem as Remind, vaultDocId: kind === 'Flight' ? docId : null,
      };
      if (existing) s.updateEvent(existing.id, input);
      else s.addEvent(input);
      void reconcile('calendar').catch(() => undefined);
      if (rem !== 'None' && Platform.OS !== 'web') await askReminders();
      back('Calendar');
    } catch {
      saving.current = false;
      toast("Couldn't save. Try again.");
    }
  };

  const finish = (message: string, undo: () => void) => {
    setDeleting(false);
    void reconcile('calendar').catch(() => undefined);
    toast(message, { action: { label: 'Undo', onPress: () => { undo(); void reconcile('calendar').catch(() => undefined); } } });
    back('Calendar');
  };
  const deleteAll = () => {
    const s = useCalendar.getState();
    s.deleteEvent(existing!.id);
    finish(`Deleted ${existing!.title}.`, () => useCalendar.getState().restoreEvent(existing!.id));
  };
  const deleteOne = () => {
    const d = isDay(dayParam) ? dayParam : existing!.date;
    useCalendar.getState().skipDay(existing!.id, d);
    finish('Deleted this one.', () => useCalendar.getState().unskipDay(existing!.id, d));
  };

  const SaveBtn = (
    <Pressable onPress={save} accessibilityRole="button" accessibilityLabel="Save"
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: c.ink, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
      <T w={600} color={c.onink}>Save</T>
    </Pressable>
  );

  const toggle = (k: 'zone' | 'rep' | 'rem') => setOpen((o) => (o === k ? '' : k));

  return (
    <Screen tab="today" gap={12} footer={edit ? undefined : <SaveBar dock label="Add event" onPress={save} />} header={<Header title={edit ? 'Edit event' : 'New event'} back={{ label: 'Cancel', to: 'Calendar' }} onBack={() => (dirty ? setDiscard(true) : back('Calendar'))} right={SaveBtn} />}>
      {!edit ? (
        <Labeled label="Type">
          <Pills options={KINDS} value={kind} onChange={pickKind} />
        </Labeled>
      ) : null}
      <Nudge ref={titleBox} testID="title-box"><NameField value={title} onChange={(t) => { setTitle(t); setHint(''); }} placeholder={PLACEHOLDER[kind]} /></Nudge>
      {hint && hintAt === 'title' ? <T size={15} lh={20} w={600} color="danger" accessibilityLiveRegion="polite" style={{ paddingHorizontal: 4 }}>{hint}</T> : null}
      {showDate ? <DateField label="Date" value={date} onChange={setDate} /> : null}
      {pastDate && showDate ? <Note>This date has passed. No reminder will ring.</Note> : null}
      {!isFast && kind !== 'Flight' ? <Toggles rows={[{ title: 'All day', on: allDay, onChange: (v) => { setAllDay(v); if (!v && time === null) setTime(nextHour()); } }]} /> : null}
      {timeOn ? <Nudge ref={timeBox} testID="time-box"><TimeField label="Time" value={time} onChange={(m) => { setTime(m); setHint(''); }} placeholder="Pick a time" /></Nudge> : null}
      {hint && hintAt === 'time' ? <T size={15} lh={20} w={600} color="danger" accessibilityLiveRegion="polite" style={{ paddingHorizontal: 4 }}>{hint}</T> : null}
      {kind === 'Flight' ? (
        <ChoiceRow title="Time zone" trail={cityOfZone(tz)} open={open === 'zone'} onToggle={() => toggle('zone')}>
          <ZonePick value={tz} onPick={(z) => { setTz(z); setOpen(''); }} />
        </ChoiceRow>
      ) : null}
      <ChoiceRow title="Repeat" trail={rep} open={open === 'rep'} onToggle={() => toggle('rep')}>
        <Choice options={repeatOptions} value={rep} onPick={(v) => { setRep(v); setOpen(''); }} />
      </ChoiceRow>
      {leap ? <Note>On non leap years this falls on 28 February.</Note> : null}
      <ChoiceRow title="Remind me" lead="bell" trail={rem} open={open === 'rem'} onToggle={() => toggle('rem')}>
        <Choice options={remindOptions} value={rem} onPick={(v) => { setRem(v); setOpen(''); }} />
      </ChoiceRow>
      {reminderPassed ? <Note>That reminder time has passed.</Note> : null}
      {kind === 'Flight' ? (
        <Card padH={16} padV={2}>
          <Pressable onPress={() => go('Vault', { pick: '1' })} accessibilityRole="button" accessibilityLabel={`Attach from vault, ${pickedName}`}
            style={{ minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name="lock" size={22} />
            <View style={{ flex: 1, minWidth: 0 }}><T lh={22}>Attach from vault</T></View>
            <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}><T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{pickedName}</T></View>
            <Icon name="go" size={18} color="sub" />
          </Pressable>
          {docId && edit && docId === existing?.vaultDocId ? (
            <Pressable onPress={() => go('Vault', { doc: docId })} accessibilityRole="button" accessibilityLabel="Open ticket"
              style={{ minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, borderTopColor: c.line }}>
              <Icon name="doc" size={22} />
              <View style={{ flex: 1, minWidth: 0 }}><T lh={22}>Open ticket</T></View>
              <Icon name="go" size={18} color="sub" />
            </Pressable>
          ) : null}
        </Card>
      ) : null}
      <Note>{TIPS[kind]}</Note>
      {edit ? (
        <Card padH={16} padV={2}>
          <Pressable onPress={() => setDeleting(true)} accessibilityRole="button" accessibilityLabel="Delete event" style={{ minHeight: 52, justifyContent: 'center' }}>
            <T color="#d4351c" w={600}>Delete event</T>
          </Pressable>
        </Card>
      ) : null}
      {deleting && existing ? <DeleteSheet repeating={existing.repeat !== 'Never'} title={existing.title} onThis={deleteOne} onAll={deleteAll} onClose={() => setDeleting(false)} /> : null}
      <ConfirmSheet open={discard} title="Discard this event?" confirmLabel="Discard" cancelLabel="Keep editing" onConfirm={() => { setDiscard(false); back('Calendar'); }} onCancel={() => setDiscard(false)} />
    </Screen>
  );
}

function NameField({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder: string }) {
  return (
    <Card padH={20} padV={16}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Title</T>
      <Field value={value} onChangeText={onChange} placeholder={placeholder} size={26} lh={32} multiline accessibilityLabel="Title" />
    </Card>
  );
}

