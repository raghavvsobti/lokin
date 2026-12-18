import '@/features';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { answered, dayOf, DRINKS, FOODS, GAPS, GROOMS, lastNight, MEAL_TITLE, mealLine, mealProblem, open, QUESTIONS as ALL_QUESTIONS, questionsFor, sinceLine, week, weekLine, weekStrip, type Food, type Groom, type Meal, type Question } from '@/features/checkin/logic';
import { useCheckin } from '@/features/checkin/store';
import { WeekStrip } from '@/features/checkin/WeekStrip';
import { blankVisit, CUT_SERVICES, useSalon } from '@/features/salon/store';
import { logDose, logDoseOn, undoDoseOn } from '@/features/medicine/actions';
import { currentMeds, live as liveMeds } from '@/features/medicine/logic';
import { useMedicine } from '@/features/medicine/store';
import { formatTime, plural } from '@/lib/format';
import { usePings } from '@/lib/notify';
import { requestNotifyPermission, useNotifyStatus } from '@/lib/notify/permissions';
import { live } from '@/lib/record';
import { addDays, atMin, minOf, now as clockNow, useDayKey, useNow, type Day } from '@/lib/time';
import { Btn, Card, Checks, Chips, Field, Group, Header, inputStyle, Nudge, Pills, refuse, Screen, Section, Seg, T, TimeField, Toggles, type NudgeRef } from '@/ui';
import { useTheme } from '@/theme';

/** Artboard: design/screens/CheckIn.dc.html */

const WHICH = ['Today', 'Yesterday'] as const;
const GAP_NAME = (m: number) => `Every ${m / 60} h`;
const HINT: Record<Meal, string> = { breakfast: 'Poha and chai', lunch: 'Dal, rice, sabzi', dinner: 'Paneer tikka, roti' };
const BEARD = ['Beard trim', 'Shave'];

function MealCard({ meal, day, onDone }: { meal: Meal; day: Day; onDone: () => void }) {
  const { c } = useTheme();
  const cur = useCheckin((s) => dayOf(s.days, day).meals[meal]);
  const [what, setWhat] = useState(cur && !cur.skipped ? cur.what : '');
  const [food, setFood] = useState<Food | null>(cur?.food ?? null);
  const [fault, setFault] = useState('');
  const box = useRef<NudgeRef>(null);
  // A tag saves on one tap, like drinks. Save only shows when you are changing an answer, for a text-only edit.
  const save = (skipped: boolean, pick: Food | null = food) => {
    const bad = mealProblem(pick, skipped);
    if (bad) { setFault(bad); refuse(box); return; }
    useCheckin.getState().answerMeal(day, meal, { what, food: pick, skipped });
    setFault('');
    onDone();
  };
  return (
    <Nudge ref={box}>
      <Card padH={16} padV={14}>
        <T w={600} lh={22}>{ALL_QUESTIONS.find((q) => q.id === meal)!.ask}</T>
        {cur ? null : <T size={14} lh={19} color="sub" style={{ marginTop: 2 }}>One tap saves. Say what it was if you like.</T>}
        <Field value={what} onChangeText={setWhat} placeholder={HINT[meal]} accessibilityLabel={`What you had for ${meal}`}
          style={[inputStyle(c.ink, 17, 24, false), { marginTop: 8, marginBottom: 10, borderRadius: 14, backgroundColor: c.fill, paddingHorizontal: 14, minHeight: 48 }]} />
        <Chips single options={FOODS} values={food ? [food] : []} onToggle={(v) => { setFood(v); save(false, v); }} />
        {fault ? <T size={14} lh={19} color="danger" style={{ marginTop: 8 }}>{fault}</T> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          {cur ? <Btn label="Save" onPress={() => save(false)} style={{ flexGrow: 1, minWidth: 120 }} /> : null}
          <Btn label="Skipped it" kind="s" onPress={() => save(true)} style={{ flexGrow: 1, minWidth: 120 }} />
        </View>
      </Card>
    </Nudge>
  );
}

function DrinksCard({ day, onDone }: { day: Day; onDone: () => void }) {
  const cur = useCheckin((s) => dayOf(s.days, day).drinks);
  const isToday = day === useDayKey();
  return (
    <Card padH={16} padV={14}>
      <T w={600} lh={22}>{isToday ? 'Any drinks last night?' : 'Any drinks the night before?'}</T>
      <T size={14} lh={19} color="sub" style={{ marginTop: 2, marginBottom: 10 }}>One tap saves.</T>
      <Chips single options={DRINKS} values={cur ? [cur] : []} onToggle={(v) => { useCheckin.getState().answerDrinks(day, v); onDone(); }} />
    </Card>
  );
}

function GroomCard({ day, onDone }: { day: Day; onDone: () => void }) {
  const cur = useCheckin((s) => dayOf(s.days, day).groom);
  const [pick, setPick] = useState<Groom[]>(cur ?? []);
  const [fault, setFault] = useState('');
  const box = useRef<NudgeRef>(null);
  const save = (v: Groom[], neither = false) => {
    if (v.length === 0 && !neither) { setFault('Pick one, or tap Neither.'); refuse(box); return; }
    useCheckin.getState().answerGroom(day, v);
    if (v.length) logSalon(day, v);
    onDone();
  };
  return (
    <Nudge ref={box}>
      <Card padH={16} padV={14}>
        <T w={600} lh={22}>{day === useDayKey() ? 'Haircut or beard trim today?' : 'Haircut or beard trim yesterday?'}</T>
        <T size={14} lh={19} color="sub" style={{ marginTop: 2, marginBottom: 10 }}>A yes goes into Salon too.</T>
        <Chips options={GROOMS} values={pick} onToggle={(v) => { setFault(''); setPick((p) => (p.includes(v) ? p.filter((x) => x !== v) : [...p, v])); }} />
        {fault ? <T size={14} lh={19} color="danger" style={{ marginTop: 8 }}>{fault}</T> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          <Btn label="Save" onPress={() => save(pick)} style={{ flexGrow: 1, minWidth: 120 }} />
          <Btn label="Neither" kind="s" onPress={() => save([], true)} style={{ flexGrow: 1, minWidth: 120 }} />
        </View>
      </Card>
    </Nudge>
  );
}


/** Meds: tick what you took. Each tick is a dose in the Med kit, so Glow and the Med kit agree. */
function MedsCard({ day, onDone }: { day: Day; onDone: () => void }) {
  const today = useDayKey();
  const meds = useMedicine((x) => x.meds);
  const doses = useMedicine((x) => x.doses);
  const from = atMin(day, 0);
  const to = atMin(addDays(day, 1), 0);
  const list = currentMeds(meds, doses, clockNow()).sort((a, b) => (a.remindTimes[0] ?? 9999) - (b.remindTimes[0] ?? 9999) || a.name.localeCompare(b.name));
  const takenOf = (id: string) => liveMeds(doses).filter((x) => x.medId === id && x.at >= from && x.at < to).length;
  const take = (id: string, first: number | undefined) => (day === today ? logDose(id) : logDoseOn(id, atMin(day, first ?? 12 * 60)));
  return (
    <Card padH={16} padV={14}>
      <T w={600} lh={22}>{day === today ? 'Took your meds today?' : 'Took your meds yesterday?'}</T>
      <T size={14} lh={19} color="sub" style={{ marginTop: 2, marginBottom: 10 }}>Tick each one you took. It goes into your Med kit.</T>
      <Checks rows={list.map((m) => {
        const planned = Math.max(1, m.remindTimes.length);
        const n = takenOf(m.id);
        const sub = planned > 1 ? `${n} of ${planned} taken` : m.dose.trim() || m.when || undefined;
        return { title: m.name, sub, on: n >= planned, onChange: (v: boolean) => (v || n < planned ? take(m.id, m.remindTimes[0]) : undoDoseOn(m.id, from, to)) };
      })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
        <Btn label="Done" onPress={() => { useCheckin.getState().answerMeds(day, true); onDone(); }} style={{ flexGrow: 1, minWidth: 120 }} />
        <Btn label="None today" kind="s" onPress={() => { useCheckin.getState().answerMeds(day, true); onDone(); }} style={{ flexGrow: 1, minWidth: 120 }} />
      </View>
    </Card>
  );
}

/** One salon visit per day holds what the check-in logged, so Salon's "last cut" stays right. */
function logSalon(day: Day, v: Groom[]) {
  const s = useSalon.getState();
  const found = live(s.visits).find((x) => x.date === day);
  const services = Array.from(new Set([...(found?.services ?? []), ...v]));
  if (found && v.every((x) => found.services.includes(x))) return;
  s.save(found ? { ...found, services } : { ...blankVisit(day), services });
}

const titleOf = (q: Question) => (q === 'drinks' ? 'Drinks last night' : q === 'groom' ? 'Haircut or trim' : q === 'meds' ? 'Meds' : MEAL_TITLE[q]);

function answerLine(q: Question, day: Day, d: ReturnType<typeof dayOf>): string {
  if (q === 'drinks') return d.drinks === 'None' ? 'No drinks' : d.drinks === 'A few' ? 'A few drinks' : 'Party';
  if (q === 'groom') return d.groom && d.groom.length ? d.groom.join(' and ') : 'Neither';
  if (q === 'meds') return 'Logged in your Med kit';
  const m = d.meals[q];
  return m ? mealLine(m) : '';
}

export default function CheckIn() {
  const today = useDayKey();
  const nowMs = useNow();
  const [which, setWhich] = useState<(typeof WHICH)[number]>('Today');
  const day = which === 'Today' ? today : addDays(today, -1);
  const s = useCheckin();
  const d = dayOf(s.days, day);
  const [editing, setEditing] = useState<Question | null>(null);
  const salon = useSalon((x) => x.visits);
  const pingOn = usePings((p) => p.on.checkin !== false);
  const perm = useNotifyStatus().permission;
  const [denied, setDenied] = useState(false);

  const hasMeds = useMedicine((x) => currentMeds(x.meds, x.doses, clockNow()).length > 0);
  const QUESTIONS = questionsFor(hasMeds);
  const left = open(d, s, 24 * 60, hasMeds);
  const done = QUESTIONS.length - left.length;
  const sub = left.length === 0 ? (which === 'Today' ? 'All answered. See you tomorrow.' : 'All answered.') : `${done} of ${QUESTIONS.length} answered`;

  const lastOf = (names: readonly string[]): Day | null => live(salon).filter((v) => v.services.some((x) => names.includes(x))).reduce<Day | null>((b, v) => (!b || v.date > b ? v.date : b), null);
  const w = week(s.days, today);
  const strip = weekStrip(s.days, today);
  const close = (q: Question) => { if (editing === q) setEditing(null); };

  const doneRows = QUESTIONS.filter((q) => answered(d, q.id) && editing !== q.id).map((q) => ({
    title: titleOf(q.id),
    sub: answerLine(q.id, day, d), trail: 'Change', onPress: () => setEditing(q.id),
  }));
  // Today asks only what makes sense by now. The rest waits under "Later today", one tap away.
  const due = new Set(open(d, s, which === 'Today' ? minOf(nowMs) : 24 * 60, hasMeds));
  const asking = QUESTIONS.filter((q) => due.has(q.id) || editing === q.id);
  const later = QUESTIONS.filter((q) => !answered(d, q.id) && !due.has(q.id) && editing !== q.id).map((q) => ({
    title: titleOf(q.id), sub: `Asks from ${formatTime(q.from)}`, trail: 'Answer now', onPress: () => setEditing(q.id),
  }));

  const toggle = async (on: boolean) => {
    s.setCfg({ on });
    if (on && perm !== 'granted') setDenied((await requestNotifyPermission().catch(() => 'denied' as const)) !== 'granted');
    else setDenied(false);
  };

  return (
    <Screen header={<Header title="Check-in" sub={sub} back={{ label: 'Today', to: 'Main' }} />} gap={16}>
      <Seg options={WHICH} value={which} onChange={(v) => { setWhich(v); setEditing(null); }} />
      {asking.map((q) => {
        const key = `${day}:${q.id}`;
        if (q.id === 'drinks') return <DrinksCard key={key} day={day} onDone={() => close('drinks')} />;
        if (q.id === 'groom') return <GroomCard key={key} day={day} onDone={() => close('groom')} />;
        if (q.id === 'meds') return <MedsCard key={key} day={day} onDone={() => close('meds')} />;
        return <MealCard key={key} meal={q.id as Meal} day={day} onDone={() => close(q.id)} />;
      })}
      {later.length ? (<><Section title="Later today" /><Group rows={later} /></>) : null}
      {doneRows.length ? (<><Section title="Answered" /><Group rows={doneRows} /></>) : null}

      <Section title="This week" />
      <Card padH={16} padV={14}>
        <WeekStrip days={strip} today={today} />
        <T size={14} lh={19} color="sub" style={{ marginTop: 12 }}>{weekLine(w)}</T>
      </Card>
      <Group rows={[
        { title: sinceLine(lastNight(s.days, ['Party'], s.partyBefore), today, 'party'), sub: w.drinkNights ? `${plural(w.drinkNights, 'night')} with drinks this week` : 'No drinks this week' },
        { title: sinceLine(lastOf(CUT_SERVICES), today, 'haircut'), sub: sinceLine(lastOf(BEARD), today, 'beard trim'), to: 'Salon' },
      ]} />

      <Section title="Ask me" />
      <Toggles rows={[{ title: 'Check-in pings', sub: s.on ? `${formatTime(s.start)} to ${formatTime(s.end)}, ${GAP_NAME(s.gapMin).toLowerCase()}. Only what is still open.` : 'Off', on: s.on, onChange: (v) => { void toggle(v); } }]} />
      {s.on ? (
        <Card padH={16} padV={12}>
          <TimeField label="From" value={s.start} onChange={(m) => s.setCfg({ start: m })} minuteStep={15} />
          <TimeField label="Until" value={s.end} onChange={(m) => s.setCfg({ end: m })} minuteStep={15} />
          <T size={15} lh={20} color="sub" style={{ marginTop: 8, marginBottom: 6 }}>How often</T>
          <Pills options={GAPS.map(GAP_NAME)} value={GAPS.includes(s.gapMin as (typeof GAPS)[number]) ? GAP_NAME(s.gapMin) : GAP_NAME(180)} onChange={(v) => s.setCfg({ gapMin: Number(v.replace(/\D/g, '')) * 60 })} wrap />
          {s.end <= s.start ? <T size={14} lh={19} color="danger" style={{ marginTop: 8 }}>Until must be later than From, or nothing will ring.</T> : null}
          {!pingOn ? <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>The check-in ping is off in Pings.</T> : null}
          {denied || perm === 'denied' || perm === 'blocked' ? <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>Notifications are off, so check-ins will not ring.</T> : null}
        </Card>
      ) : null}
    </Screen>
  );
}

