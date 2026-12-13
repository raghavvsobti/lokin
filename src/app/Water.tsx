import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { CountText, Rise, Spring } from '@/features/glow/fx';
import { Tank } from '@/features/water/Tank';
import { addWater } from '@/features/water/actions';
import { playPour } from '@/features/water/pour';
import { addButtons, fill, goalOr, leftText, reminderLine, stepGoal, validateSize } from '@/features/water/logic';
import { BOTTLE_SIZES, GLASS_SIZES, litres, sizeOf, useWater, useWaterToday, type WaterMode } from '@/features/water/store';
import { formatTime } from '@/lib/format';
import { openNotifySettings, requestNotifyPermission, useNotifyStatus } from '@/lib/notify/permissions';
import { usePings } from '@/lib/notify';
import { minOf, useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Field, Header, Pills, Screen, Seg, Sheet, T, TextBtn, TimeField, Toggles, toast } from '@/ui';

/** Artboard: design/screens/Water.dc.html */

const MODES: WaterMode[] = ['Bottle', 'Glass'];

/** Quick picks for the reminder gap. The steppers still reach anything from 30 min to 4 hours. */
const GAP_OF = { '30 min': 30, '1 hour': 60, '90 min': 90, '2 hours': 120 } as const;
const GAP_NAMES = [...Object.keys(GAP_OF), 'Custom'] as (keyof typeof GAP_OF | 'Custom')[];
const gapName = (m: number) => (Object.keys(GAP_OF) as (keyof typeof GAP_OF)[]).find((k) => GAP_OF[k] === m) ?? 'Custom';
const gapText = (m: number) => (m % 60 === 0 ? `Every ${m / 60 === 1 ? 'hour' : `${m / 60} hours`}` : m > 60 ? `Every ${Math.floor(m / 60)} h ${m % 60} min` : `Every ${m} min`);
const OTHER = 'Other';

/** `2.25 litres` for the screen reader, from the same formatter as the screen. */
const spoken = (ml: number): string => litres(ml).replace(/\s?L$/, ' litres');

function AddBtn({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Spring onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${label}`}
        style={{ minHeight: 52, paddingHorizontal: 2, borderRadius: 26, backgroundColor: c.water, alignItems: 'center', justifyContent: 'center' }}>
        <T size={16} w={700} color={c.onwater} center>{label}</T>
      </Spring>
    </View>
  );
}

function StepBtn({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Spring onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={24} lh={28}>{label}</T>
    </Spring>
  );
}


export default function Water() {
  const { c } = useTheme();
  const w = useWater();
  const day = useDayKey();
  const ml = useWaterToday();
  const goal = goalOr(w.goalHistory, day);
  const bottle = w.mode === 'Bottle';
  const size = sizeOf(w);
  const unit = bottle ? 'bottle' : 'glass';
  const p = fill(goal, ml);
  const marks: number[] = [];
  if (bottle) for (let v = size; v < goal; v += size) marks.push(v / goal);
  const sizes = bottle ? BOTTLE_SIZES : GLASS_SIZES;
  const label = (v: number) => (bottle ? `${v / 1000}\u00A0L` : `${v}\u00A0ml`);
  const todays = w.entries.filter((e) => e.deletedAt === null && e.day === day);
  const [list, setList] = useState(false);
  const [other, setOther] = useState(false);
  const [custom, setCustom] = useState('');
  const [sizeErr, setSizeErr] = useState('');
  const perm = useNotifyStatus().permission;
  const pingOn = usePings((s) => s.on.water !== false);
  const [denied, setDenied] = useState(false);
  const isOther = other || !sizes.includes(size);

  const saveCustom = () => {
    const raw = parseFloat(custom.replace(',', '.'));
    const val = bottle ? raw * 1000 : raw;
    const r = validateSize(w.mode, val);
    if (!r.ok) return setSizeErr(r.error);
    setSizeErr('');
    w.setSize(r.ml);
    setOther(false);
  };
  const toggleRemind = async (on: boolean) => {
    w.setRemind({ on });
    if (on && perm !== 'granted') {
      const r = await requestNotifyPermission().catch(() => 'denied' as const);
      setDenied(r !== 'granted');
    } else setDenied(false);
  };
  const removeEntry = (id: string, amount: number) => {
    w.remove(id);
    toast(`Removed ${amount} ml`, { action: { label: 'Undo', onPress: () => w.restore(id) } });
  };
  const undo = () => {
    const e = w.undo();
    if (e) toast(`Removed ${e.ml} ml`, { action: { label: 'Undo', onPress: () => w.restore(e.id) } });
  };
  const step = (dir: 1 | -1) => w.setGoal(stepGoal(goal, dir));
  const fmt = (m: number) => formatTime(m);

  return (
    <Screen tab="health" gap={16} header={<Header title="Hydration check" back={{ label: 'Glow', to: 'Health' }} />}>
      <Rise i={0}><Seg options={MODES} value={w.mode} onChange={(m) => { w.setMode(m); setOther(false); }} /></Rise>
      <Rise i={1}>
      <Card padH={16} padV={14}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Tank pct={p} w={124} h={250} marks={marks} label={`Water bottle, ${Math.round(p * 100)}% full`} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Pressable onPress={() => setList(true)} accessibilityRole="button" accessibilityLabel={`${litres(ml)} today. Open today's drinks`} style={{ minHeight: 48, justifyContent: 'center' }}>
              <CountText size={44} lh={48} w={700} title em={-0.03} value={ml} format={(n) => litres(Math.round(n))} />
            </Pressable>
            <T color="sub">of {litres(goal)}</T>
            <T w={600} lh={22} style={{ marginTop: 14, marginBottom: todays.length ? 16 : 6 }}>{leftText(goal, ml, size, w.mode)}</T>
            {todays.length === 0 ? <T size={14} lh={19} color="sub" style={{ marginBottom: 10 }}>Nothing yet. Tap a size below.</T> : null}
            <Btn label="Undo" kind="s" disabled={todays.length === 0} onPress={undo} style={{ alignSelf: 'flex-start' }} />
          </View>
        </View>
      </Card>
      </Rise>
      <Rise i={2}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {addButtons(w.mode).map(([l, f]) => <AddBtn key={l} label={l} onPress={() => addWater(Math.round(size * f))} />)}
      </View>
      </Rise>
      {todays.length ? <View style={{ alignItems: 'center' }}><TextBtn label={`See today's drinks (${todays.length})`} onPress={() => setList(true)} /></View> : null}
      <Rise i={3}>
      <Card padH={16} padV={14}>
        <T w={600} lh={22} style={{ marginBottom: 10 }}>{`How big is your ${unit}?`}</T>
        <Pills wrap options={[...sizes.map(label), OTHER]} value={isOther ? OTHER : label(size)}
          onChange={(v) => { if (v === OTHER) { setOther(true); setCustom(''); } else { setOther(false); setSizeErr(''); w.setSize(sizes[sizes.map(label).indexOf(v)]); } }} />
        {isOther ? (
          <View style={{ marginTop: 10 }}>
            <Field value={custom} onChangeText={setCustom} onBlur={saveCustom} onSubmitEditing={saveCustom} keyboardType="decimal-pad"
              placeholder={bottle ? 'Litres, like 1.2' : 'Millilitres, like 275'} accessibilityLabel={`Your ${unit} size`} />
            {sizeErr ? <T size={14} lh={19} color="danger" style={{ marginTop: 4 }}>{sizeErr}</T> : null}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <T w={600} style={{ flex: 1 }}>Daily goal</T>
          <StepBtn label="−" a11y={`Lower goal to ${spoken(stepGoal(goal, -1))}`} onPress={() => step(-1)} />
          <T w={600} center style={{ minWidth: 58 }}>{litres(goal)}</T>
          <StepBtn label="+" a11y={`Raise goal to ${spoken(stepGoal(goal, 1))}`} onPress={() => step(1)} />
        </View>
        <T size={13} lh={18} color="sub" style={{ marginTop: 8 }}>Told to limit fluids? Use your doctor's number.</T>
      </Card>
      </Rise>
      <Toggles rows={[{ title: 'Remind me', sub: w.remind.on ? reminderLine(w.remind, fmt) : 'Off', on: w.remind.on, onChange: toggleRemind }]} />
      {w.remind.on ? (
        <Card padH={16} padV={12}>
          <TimeField label="From" value={w.remind.start} onChange={(m) => w.setRemind({ start: m })} minuteStep={15} />
          <TimeField label="Until" value={w.remind.end} onChange={(m) => w.setRemind({ end: m })} minuteStep={15} />
          <T size={15} lh={20} color="sub" style={{ marginTop: 8, marginBottom: 6 }}>How often</T>
          <Pills options={GAP_NAMES} value={gapName(w.remind.gapMin)} onChange={(v) => { const m = v === 'Custom' ? null : GAP_OF[v]; if (m) w.setRemind({ gapMin: m }); }} wrap />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <T style={{ flex: 1 }}>{gapText(w.remind.gapMin)}</T>
            <StepBtn label="−" a11y="Shorter gap" onPress={() => w.setRemind({ gapMin: Math.max(30, w.remind.gapMin - 15) })} />
            <StepBtn label="+" a11y="Longer gap" onPress={() => w.setRemind({ gapMin: Math.min(240, w.remind.gapMin + 15) })} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
            <T size={15} lh={20} color="sub" style={{ flex: 1 }}>Each ping sounds like water pouring into a glass.</T>
            <TextBtn label="Hear it" onPress={playPour} />
          </View>
          {w.remind.end <= w.remind.start ? <T size={14} lh={19} color="danger">Until must be later than From, or nothing will ring.</T> : null}
          {!pingOn ? <T size={14} lh={19} color="sub">The water ping is off in Pings.</T> : null}
          {denied || perm === 'denied' || perm === 'blocked' ? (
            <View><T size={14} lh={19} color="sub">Notifications are off, so reminders will not ring.</T><TextBtn label="Open settings" onPress={() => { void openNotifySettings(); }} /></View>
          ) : null}
        </Card>
      ) : null}
      <Sheet open={list} onClose={() => setList(false)} title="Today's drinks">
        {todays.length === 0 ? <T color="sub">Dry so far. Go drink something.</T> : [...todays].sort((a, b) => b.at - a.at).map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}>
            <T style={{ flex: 1 }}>{`${formatTime(minOf(e.at))}. ${e.ml} ml`}</T>
            <TextBtn label="Delete" onPress={() => removeEntry(e.id, e.ml)} />
          </View>
        ))}
        <Btn label="Done" kind="s" onPress={() => setList(false)} />
      </Sheet>
    </Screen>
  );
}
