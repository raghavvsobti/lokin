import { useEffect, useRef, useState, useMemo } from 'react';
import { Pressable, View } from 'react-native';

import '@/features/glow/selectors';
import '@/features/gym/selectors';
import '@/features/salon/selectors';
import '@/features/sips/selectors';
import { MEAL_PLACES, useGlow, type MealPlace } from '@/features/glow/store';
import { slotNow } from '@/features/glow/meals';
import { GLOW_ICONS } from '@/features/glow/parts';
import { ExpiryRow, DoseRow } from '@/features/medicine/MedRow';
import { daysLeft, live, onGlowList } from '@/features/medicine/logic';
import { useMedicine } from '@/features/medicine/store';
import { ChunkyArc } from '@/features/glow/ChunkyArc';
import { WeekCard } from '@/features/glow/WeekCard';
import { weekSummary } from '@/features/glow/week';
import { useGym } from '@/features/gym/store';
import { CountText, Rise, Spring } from '@/features/glow/fx';
import { goalOr, waterStep, fill } from '@/features/water/logic';
import { addWater } from '@/features/water/actions';
import { useWater, useWaterToday } from '@/features/water/store';
import { useMode } from '@/features/today/store';
import { litres, plural, relDay } from '@/lib/format';
import { upcomingFasts } from '@/features/calendar/fasts';
import { useCalendar } from '@/features/calendar/store';
import { go } from '@/lib/routes';
import { syncHealthNow } from '@/features/glow/healthSync';
import { BOWL, useCheckinNow } from '@/features/checkin/useOpen';
import { isOn } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { useStat } from '@/lib/stats';
import { minOf, useDayKey, useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Bento, Cell, useBp, colsOf } from '@/features/bento/Grid';
import { Card, Field, Group, H2, Icon, Screen, Section, Seg, T, TabHeader, type RowSpec } from '@/ui';

/** Artboard: design/screens/Health.dc.html (the Glow tab). */

function WaterCard() {
  const { c } = useTheme();
  const mode = useWater((s) => s.mode);
  const bottle = useWater((s) => s.bottle);
  const glass = useWater((s) => s.glass);
  const history = useWater((s) => s.goalHistory);
  const prefs = { mode, bottle, glass, history };
  const day = useDayKey();
  const ml = useWaterToday();
  const goal = goalOr(prefs.history, day);
  const step = waterStep(prefs);
  const p = fill(goal, ml);
  return (
    <Card padH={16} padV={14}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 12 }}>
        <Pressable onPress={() => go('Water')} accessibilityRole="link" accessibilityLabel={`Open water, ${litres(ml).replace(/\s?L$/, ' litres')} of ${litres(goal).replace(/\s?L$/, '')}`} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 190, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <ChunkyArc size={84} stroke={14} pct={p} color={c.water} label={`Water, ${Math.round(p * 100)}% of the goal`}>
            <T size={15} w={700} title>{`${Math.round(p * 100)}%`}</T>
          </ChunkyArc>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={600}>Water</T>
            <CountText size={28} lh={34} w={700} title em={-0.02} value={ml} format={(n) => litres(Math.round(n))} />
            <T size={14} lh={19} color="sub">of {litres(goal)}</T>
          </View>
        </Pressable>
        <View style={{ flexGrow: 1, flexBasis: 110 }}>
          <Spring onPress={() => addWater(step.ml)} accessibilityRole="button" accessibilityLabel={`Add ${step.label}`}
            style={{ minHeight: 48, paddingHorizontal: 18, borderRadius: 24, backgroundColor: c.water, alignItems: 'center', justifyContent: 'center' }}>
            <T w={700} color={c.onwater} center>{step.label}</T>
          </Spring>
        </View>
      </View>
    </Card>
  );
}

function MealCard() {
  const now = useNow();
  const { slot, day, time } = slotNow(now);
  const meal = useGlow((s) => s.meals.find((m) => m.deletedAt === null && m.day === day && m.slot === slot));
  const [food, setFood] = useState(meal?.food ?? '');
  const [place, setPlace] = useState<MealPlace>(meal?.place ?? 'Eating in');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const key = `${day}:${slot}`;
  // A new slot starts clean from what is stored for it.
  useEffect(() => { setFood(meal?.food ?? ''); setPlace(meal?.place ?? 'Eating in'); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const write = (p: { place?: MealPlace; food?: string }) => useGlow.getState().setMeal(slot, p, day);
  // Text waiting for the 800 ms save. Leaving the screen saves it instead of dropping it.
  const pending = useRef<(() => void) | null>(null);
  const saveFood = (text: string) => {
    clearTimeout(timer.current);
    pending.current = null;
    if (text.trim() || meal) write({ food: text.trim() });
  };
  useEffect(() => () => { clearTimeout(timer.current); pending.current?.(); }, []);

  return (
    <Card>
      <H2 title={slot} right={time} />
      <View style={{ marginVertical: 12 }}>
        <Seg options={MEAL_PLACES} value={place} onChange={(v) => { setPlace(v); write({ place: v, food: food.trim() }); }} />
      </View>
      <T size={14} lh={19} color="sub">What you ate</T>
      <Field value={food} onChangeText={(t) => { setFood(t); clearTimeout(timer.current); pending.current = () => saveFood(t); timer.current = setTimeout(() => saveFood(t), 800); }} onBlur={() => saveFood(food)}
        placeholder="What is on the plate?" multiline accessibilityLabel="What you ate" />
    </Card>
  );
}

/** The weekly summary, fed from the water, medicine, gym and sleep logs. */
function useWeekSummary() {
  const today = useDayKey();
  const at = useNow();
  const entries = useWater((s) => s.entries);
  const history = useWater((s) => s.goalHistory);
  const meds = useMedicine((s) => s.meds);
  const doses = useMedicine((s) => s.doses);
  const sessions = useGym((s) => s.sessions);
  const plan = useGym((s) => s.days);
  const body = useGlow((s) => s.body);
  const nowMin = minOf(at);
  const summary = useMemo(
    () => weekSummary({ today, nowMin, water: entries, goalOn: (d) => goalOr(history, d), meds, doses, sessions, plan, body }),
    [today, nowMin, entries, history, meds, doses, sessions, plan, body],
  );
  return summary;
}

function WeekSection() {
  return <WeekCard summary={useWeekSummary()} />;
}

/** Wide web: the bento arrangement of the same sections. */
function GlowWide({ medicine, water, rows, taking, expiring, cabinetEmpty, day, pill }: { medicine: boolean; water: boolean; rows: RowSpec[]; taking: Parameters<typeof MedList>[0]['taking']; expiring: Parameters<typeof MedList>[0]['taking']; cabinetEmpty: boolean; day: string; pill: React.ReactNode }) {
  const summary = useWeekSummary();
  const cols = Math.min(colsOf(useBp()) === 3 ? 3 : 2, Math.max(1, Math.ceil(rows.length / 3)));
  const per = Math.ceil(rows.length / cols);
  const groups = Array.from({ length: cols }, (_, k) => rows.slice(k * per, (k + 1) * per)).filter((g) => g.length);
  return (
    <Bento>
      {summary ? <Cell span={water ? 2 : 3}><WeekCard summary={summary} /></Cell> : null}
      {water ? <Cell span={summary ? 1 : 3}><Rise i={0}><WaterCard /></Rise></Cell> : null}
      <Cell span={medicine ? 2 : 3}><Rise i={1}><MealCard /></Rise></Cell>
      {medicine ? (
        <Cell span={1}>
          <View style={{ gap: 12 }}>
            <Section title="Medicine" right="See all" onRight={() => go('Medicine')} />
            <MedList taking={taking} expiring={expiring} empty={cabinetEmpty} day={day} pill={pill} />
          </View>
        </Cell>
      ) : null}
      {groups.map((g, i) => <Cell key={i} span={1}><Rise i={4}><Group rows={g} /></Rise></Cell>)}
    </Bento>
  );
}

export default function Glow() {
  const day = useDayKey();
  const at = useNow();
  const meds = useMedicine((s) => s.meds);
  const doses = useMedicine((s) => s.doses);
  const cups = useStat('sips.todayCups');
  const salon = useStat('salon.next');
  const gymToday = useStat('gym.today');
  const sick = useStat('sick.active');
  const sickDays = useStat('sick.days');
  const steps = useStat('glow.stepsToday');
  const mode = useMode();
  const pill = <Icon d={GLOW_ICONS.pill} size={22} />;

  const cabinet = live(meds);
  const taking = cabinet.filter((m) => onGlowList(m, doses, at));
  const expiring = cabinet.filter((m) => !taking.includes(m) && (daysLeft(m, day) ?? 99) <= 30);

  const salonSub = !salon ? 'Log your first visit' : salon.inDays > 0 ? `Next haircut in ${plural(salon.inDays, 'day')}` : salon.inDays === 0 ? 'Next haircut today' : `Haircut due ${plural(-salon.inDays, 'day')} ago`;
  const gymSub = sick && mode === 'Sick' ? 'Rest while sick' : !gymToday ? 'Pick a split' : gymToday.type === 'Rest' ? 'Today: rest day' : `Today: ${gymToday.type.toLowerCase()} day`;
  const fasts = useCalendar((s) => s.fasts);
  const fastDates = useCalendar((s) => s.fastDates);
  const fastList = useMemo(() => upcomingFasts(fasts, fastDates, day), [fasts, fastDates, day]);
  const nextFast = fastList[0];
  const fastCount = fastList.length;
  const sickSub = sick ? `Day ${sickDays ?? 1}. ${sick.symptom}` : undefined;

  const check = useCheckinNow();
  useEffect(() => { void syncHealthNow(); }, []);
  const off = useDiscover((s) => s.off);
  const bp = useBp();
  const wide = bp !== 'phone';
  const all: RowSpec[] = [
    { lead: <Icon d={BOWL} size={22} />, title: 'Food and drinks', sub: check.left.length ? check.line : check.junk ? `${check.junk} junk ${check.junk === 1 ? 'meal' : 'meals'} this week` : 'Meals, drinks, haircuts', to: 'CheckIn' },
    { lead: <Icon d={GLOW_ICONS.cup} size={22} />, title: 'Sip check', sub: cups ? `Coffee and tea. ${plural(cups, 'cup')} today` : 'No cups yet today', to: 'Sips' },
    { lead: <Icon d={GLOW_ICONS.scissors} size={22} />, title: 'Fresh cuts', sub: salonSub, to: 'Salon' },
    { lead: <Icon d={GLOW_ICONS.dumbbell} size={22} />, title: 'Gym era', sub: gymSub, to: 'GymPlan' },
    { lead: <Icon d={GLOW_ICONS.pulse} size={22} />, title: 'Recharge', sub: steps != null ? `${litresFree(steps)} steps` : 'Sleep, steps and gym', to: 'Body' },
    { lead: <Icon name="moon" size={22} />, title: 'Fasting', sub: nextFast?.next ? `${nextFast.rule.name}, ${relDay(nextFast.next.date, day).toLowerCase()}` : fastCount ? 'Your fast days' : 'Ekadashi, Purnima or your own', to: 'Fast' },
    { lead: <Icon d={GLOW_ICONS.thermo} size={22} />, title: 'I feel sick', sub: sickSub, to: 'Sick' },
    { lead: <Icon d={GLOW_ICONS.cross} size={22} />, title: 'Emergency card', to: 'Emergency' },
    { lead: <Icon name="lock" size={22} />, title: 'Private log', sub: 'Opens with your phone lock', to: 'PrivateLog' },
  ];
  // A place that is switched off leaves its row, card or section out.
  const rows = all.filter((r) => isOn(off, r.to ?? ''));

  if (wide) {
    return (
      <Screen tab="health" gap={16} header={<TabHeader title="Glow" />}>
        <GlowWide medicine={isOn(off, 'Medicine')} water={isOn(off, 'Water')} rows={rows} taking={taking} expiring={expiring} cabinetEmpty={cabinet.length === 0} day={day} pill={pill} />
      </Screen>
    );
  }
  return (
    <Screen tab="health" gap={16} header={<TabHeader title="Glow" />}>
      <WeekSection />
      {isOn(off, 'Water') ? <Rise i={0}><WaterCard /></Rise> : null}
      <Rise i={1}><MealCard /></Rise>
      {isOn(off, 'Medicine') ? <Rise i={2}><Section title="Medicine" right="See all" onRight={() => go('Medicine')} /></Rise> : null}
      {isOn(off, 'Medicine') ? (
        <Rise i={3}>
          <MedList taking={taking} expiring={expiring} empty={cabinet.length === 0} day={day} pill={pill} />
        </Rise>
      ) : null}
      {rows.length ? <Rise i={4}><Group rows={rows} /></Rise> : null}
    </Screen>
  );
}

const litresFree = (n: number): string => new Intl.NumberFormat().format(n);

function MedList({ taking, expiring, empty, day, pill }: { taking: ReturnType<typeof live<import('@/features/medicine/store').Med>>; expiring: typeof taking; empty: boolean; day: string; pill: React.ReactNode }) {
  const { c } = useTheme();
  const total = taking.length + expiring.length;
  return (
    <View style={{ backgroundColor: c.card, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 2 }}>
      {taking.map((m, i) => <DoseRow key={m.id} med={m} today={day} first={i === 0} />)}
      {expiring.map((m, i) => <ExpiryRow key={m.id} med={m} today={day} first={taking.length + i === 0} />)}
      {total === 0 ? (
        <Pressable onPress={() => go(empty ? 'MedAdd' : 'Medicine')} accessibilityRole="button" accessibilityLabel={empty ? 'Add your first medicine' : 'Nothing due today'}
          style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {pill}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>{empty ? 'Add your first medicine' : 'Nothing due today'}</T>
            {empty ? <T size={14} lh={19} color="sub">No medicine added yet.</T> : null}
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

