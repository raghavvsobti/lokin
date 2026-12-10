import { Pressable, View } from 'react-native';

import { dayKey, group, plural, weekday } from '@/features/glow/dates';
import { GLOW_ICONS, SoftBtn, tapHaptic } from '@/features/glow/parts';
import { MEAL_PLACES, slotNow, useGlow } from '@/features/glow/store';
import { dayTitle, useGym, planDay } from '@/features/gym/store';
import { daysLeft, scheduled, soon, takenToday, useMedicine } from '@/features/medicine/store';
import { nextVisit, useSalon } from '@/features/salon/store';
import { cupsOn, useSips } from '@/features/sips/store';
import { Bottle } from '@/features/water/Bottle';
import { litres, sizeOf, useWater, useWaterToday } from '@/features/water/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Card, Field, Group, H2, Icon, Screen, Section, Seg, T, TabHeader, type RowSpec } from '@/ui';

/** Artboard: design/screens/Health.dc.html (the Glow tab). */

function WaterCard() {
  const { c } = useTheme();
  const w = useWater();
  const ml = useWaterToday();
  const p = Math.min(1, ml / w.goal);
  const bottle = w.mode === 'Bottle';
  const amount = bottle ? sizeOf(w) * 0.25 : sizeOf(w);
  return (
    <Card padH={16} padV={10}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable onPress={() => go('Water')} accessibilityRole="link" accessibilityLabel={`Open water, ${litres(ml)} of ${litres(w.goal)}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Bottle pct={p} w={38} h={82} label={`Water bottle, ${Math.round(p * 100)}% full`} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={600}>Water</T>
            <T size={26} lh={32} w={700} title em={-0.02}>{litres(ml)}</T>
            <T size={14} lh={19} color="sub">of {litres(w.goal)}</T>
          </View>
        </Pressable>
        <Pressable onPress={() => { tapHaptic(); w.add(amount); }} accessibilityRole="button"
          style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 18, borderRadius: 24, backgroundColor: c.water, justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <T w={600} color={c.onwater}>{bottle ? '¼ bottle' : '1 glass'}</T>
        </Pressable>
      </View>
    </Card>
  );
}

function MealCard() {
  const { slot, time } = slotNow();
  const meal = useGlow((s) => s.meals.find((m) => m.day === dayKey() && m.slot === slot));
  const setMeal = useGlow((s) => s.setMeal);
  return (
    <Card>
      <H2 title={slot} right={time} />
      <View style={{ marginVertical: 12 }}>
        <Seg options={MEAL_PLACES} value={meal?.place ?? 'Eating in'} onChange={(place) => setMeal(slot, { place })} />
      </View>
      <T size={13} lh={18} color="sub">What you ate</T>
      <Field value={meal?.food ?? ''} onChangeText={(food) => setMeal(slot, { food })} placeholder="Type what you ate" multiline accessibilityLabel="What you ate" />
    </Card>
  );
}

export default function Glow() {
  const meds = useMedicine((s) => s.meds);
  const toggleTaken = useMedicine((s) => s.toggleTaken);
  const cups = useSips((s) => cupsOn(s.cups, new Date()).length);
  const visits = useSalon((s) => s.visits);
  const gymDay = useGym((s) => planDay(s.days, weekday()));
  const steps = useGlow((s) => s.body.find((b) => b.day === dayKey())?.steps);
  const next = nextVisit(visits);
  const pill = <Icon d={GLOW_ICONS.pill} size={22} />;

  const medRows: RowSpec[] = [
    ...meds.filter(scheduled).map((m): RowSpec => ({
      key: m.id, lead: pill, title: m.name,
      sub: [m.when, m.prescribed ? 'as prescribed' : ''].filter(Boolean).join(', ') || 'Daily',
      trail: <SoftBtn label={takenToday(m) ? 'Taken' : 'Take'} a11y={`${takenToday(m) ? 'Taken' : 'Take'} ${m.name}`} onPress={() => { tapHaptic(); toggleTaken(m.id); }} />,
    })),
    ...meds.filter((m) => !scheduled(m) && soon(m)).map((m): RowSpec => {
      const d = daysLeft(m) ?? 0;
      return {
        key: m.id, lead: pill, title: m.name, sub: m.left != null ? `${m.left} ${m.unit} left` : m.purpose,
        trail: <T size={15} lh={20} w={600} style={{ textAlign: 'right' }}>{d < 0 ? 'Expired' : `Expires in ${plural(d, 'day')}`}</T>,
      };
    }),
  ];

  const salonSub = !next ? 'Log your first visit' : next.inDays > 0 ? `Next haircut in ${plural(next.inDays, 'day')}` : next.inDays === 0 ? 'Next haircut today' : `Haircut due ${plural(-next.inDays, 'day')} ago`;

  return (
    <Screen tab="health" gap={14} header={<TabHeader title="Glow" />}>
      <WaterCard />
      <MealCard />
      <Section title="Medicine" right="See all" onRight={() => go('Medicine')} />
      {medRows.length ? <Group rows={medRows} /> : <Group rows={[{ lead: pill, title: 'Nothing due today', to: 'Medicine' }]} />}
      <Group rows={[
        { lead: <Icon d={GLOW_ICONS.cup} size={22} />, title: 'Sip check', sub: `Coffee and tea. ${plural(cups, 'cup')} today`, to: 'Sips' },
        { lead: <Icon d={GLOW_ICONS.scissors} size={22} />, title: 'Fresh cuts', sub: salonSub, to: 'Salon' },
        { lead: <Icon d={GLOW_ICONS.dumbbell} size={22} />, title: 'Gym era', sub: `Today: ${dayTitle(gymDay.type).toLowerCase()}`, to: 'GymPlan' },
        { lead: <Icon d={GLOW_ICONS.pulse} size={22} />, title: 'Recharge', trail: steps != null ? `${group(steps)} steps` : '', to: 'Body' },
        { lead: <Icon d={GLOW_ICONS.thermo} size={22} />, title: 'I feel sick', to: 'Sick' },
        { lead: <Icon d={GLOW_ICONS.cross} size={22} />, title: 'Emergency card', to: 'Emergency' },
      ]} />
    </Screen>
  );
}
