import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useAlarms } from '@/features/alarms/store';
import { EditRow, GLOW_ICONS, RowsCard, useBackGuard } from '@/features/glow/parts';
import { useGymDraft } from '@/features/gym/draft';
import { checkRest, DAY_NAMES, plannedDays } from '@/features/gym/logic';
import { DAY_TYPES, DEFAULT_EX, planFrom, SPLITS, TEMPLATE, useGym, type DayType, type PlanDay, type Split, type Units } from '@/features/gym/store';
import { formatTime } from '@/lib/format';
import { back, go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, ConfirmSheet, Header, Icon, Labeled, NavBtn, Note, Pills, Row, Screen, Seg, Sheet, T, toast, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/GymPlanEdit.dc.html. Edits a draft; Save writes it in one action. */

const sameDays = (a: PlanDay[], b: PlanDay[]): boolean => JSON.stringify(a) === JSON.stringify(b);

export default function GymPlanEdit() {
  const { c } = useTheme();
  const { day: hl, alarmId: alarmParam } = useLocalSearchParams<{ day?: string; alarmId?: string }>();
  const g = useGym();
  const start = useMemo(() => ({
    split: g.split,
    days: g.days.length ? g.days : Array.from({ length: 7 }, (): PlanDay => ({ type: 'Rest', exercises: [] })),
    rest: String(g.defaultRestSec), units: g.units, alarmId: g.alarmId,
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  // Split and days live in the in-memory draft so ExercisePick (opened with draft=1) edits them too.
  const draft = useGymDraft((s) => s.draft);
  useEffect(() => {
    useGymDraft.getState().begin({ split: start.split, days: start.days });
    return () => useGymDraft.getState().clear();
  }, [start]);
  const split = draft?.split ?? start.split;
  const days = draft?.days ?? start.days;
  const setSplit = (v: Split) => useGymDraft.getState().setSplit(v);
  const setDays = (v: PlanDay[] | ((d: PlanDay[]) => PlanDay[])) => useGymDraft.getState().setDays(typeof v === 'function' ? v : () => v);
  // AlarmEdit returns here with the new alarm's id (link: 'GymPlanEdit').
  const [alarmId, setAlarmId] = useState<string | null>(start.alarmId);
  useEffect(() => { if (alarmParam) setAlarmId(alarmParam); }, [alarmParam]);
  const [rest, setRest] = useState(start.rest);
  const [units, setUnits] = useState<Units>(start.units);
  const [discard, setDiscard] = useState(false);
  const [replace, setReplace] = useState<Split | null>(null);
  const [typeFor, setTypeFor] = useState<number | null>(null);
  const [confirmType, setConfirmType] = useState<{ day: number; type: DayType } | null>(null);
  const alarms = useAlarms((s) => s.alarms);
  const restBox = useRef<NudgeRef>(null);

  const restN = Number(rest);
  const restCheck = checkRest(restN);
  const dirty = !sameDays(days, start.days) || split !== start.split || rest !== start.rest || units !== start.units || alarmId !== start.alarmId;
  const ask = () => (dirty ? setDiscard(true) : back('GymPlan'));
  useBackGuard(dirty, () => setDiscard(true));

  const alarm = alarmId ? alarms.find((a) => a.id === alarmId && a.deletedAt === null) : undefined;
  const customised = (d: PlanDay) => JSON.stringify(d.exercises) !== JSON.stringify(DEFAULT_EX[d.type]);

  const pickSplit = (s: Split) => {
    if (s === 'Custom') return setSplit('Custom');
    if (days.some((d) => d.exercises.length && customised(d)) && s !== split) return setReplace(s);
    applySplit(s);
  };
  const applySplit = (s: Split) => { setSplit(s); setDays(planFrom(TEMPLATE[s as Exclude<Split, 'Custom'>])); };
  const confirmReplace = () => {
    if (!replace) return;
    const before = days; const beforeSplit = split;
    applySplit(replace);
    setReplace(null);
    toast('Plan replaced', { ms: 10_000, action: { label: 'Undo', onPress: () => { setDays(before); setSplit(beforeSplit); } } });
  };
  const setType = (day: number, type: DayType) => { setSplit('Custom'); setDays((ds) => ds.map((d, i) => (i === day ? { type, exercises: [...DEFAULT_EX[type]] } : d))); };
  const chooseType = (day: number, type: DayType) => {
    setTypeFor(null);
    if (type === days[day].type) return;
    if (customised(days[day])) setConfirmType({ day, type });
    else setType(day, type);
  };

  const save = () => {
    // A bad rest is never saved: buzz and shake it. The red line under it is always shown.
    if (!restCheck.ok) return refuse(restBox);
    useGym.getState().savePlan({ split, days, defaultRestSec: restN, units, alarmId: alarm ? alarm.id : null });
    back('GymPlan');
  };

  return (
    <Screen gap={12}
      header={<Header title="Edit plan" sub="Tap a day to pick its exercises" back={{ label: 'Cancel', to: 'GymPlan' }} onBack={ask} right={<NavBtn label="Save" onPress={save} />} />}>
      <Labeled label="Start from">
        <Pills options={SPLITS} value={split} onChange={pickSplit} />
      </Labeled>
      <RowsCard>
        {days.map((d, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: i ? 1 : 0, borderTopColor: c.line, backgroundColor: hl === String(i) ? c.fill : undefined }}>
            <Pressable onPress={() => go('ExercisePick', { day: String(i), draft: '1' })} onLongPress={() => setTypeFor(i)} delayLongPress={350}
              accessibilityRole="button" accessibilityLabel={`${DAY_NAMES[i]}, ${d.type}, ${d.exercises.length} exercises. Opens the library.`}
              accessibilityActions={[{ name: 'changeType', label: 'Change day type' }]} onAccessibilityAction={() => setTypeFor(i)}
              style={({ pressed }) => ({ flex: 1, minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T lh={22}>{DAY_NAMES[i]}</T>
                <T size={14} lh={19} color="sub">{d.type}</T>
              </View>
              {d.type !== 'Rest' ? <T size={15} lh={20} color="sub">{String(d.exercises.length)}</T> : null}
            </Pressable>
            <Pressable onPress={() => setTypeFor(i)} accessibilityRole="button" accessibilityLabel={`Day type, ${DAY_NAMES[i]}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="go" size={18} color="sub" />
            </Pressable>
          </View>
        ))}
      </RowsCard>
      {plannedDays(days) === 0 ? <Note>No training days. That is a rest week.</Note> : <Note>Tap the arrow on a day to change it to push, pull, legs, upper, lower, full body or rest.</Note>}
      <Nudge ref={restBox} testID="rest-box"><RowsCard>
        <Row first lead={<Icon d={GLOW_ICONS.bell} size={22} />} title="Gym alarm" trail={alarm ? formatTime(alarm.timeMin) : 'Off'} onPress={() => go('AlarmEdit', alarm ? { id: alarm.id } : { link: 'GymPlanEdit', label: 'Gym' })} />
        <EditRow title="Default rest" value={rest} onChangeText={(s) => setRest(s.replace(/[^0-9]/g, ''))} suffix=" s" placeholder="90" keyboardType="number-pad" />
      </RowsCard></Nudge>
      {!restCheck.ok ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Pick 10 to 600 seconds.</T> : null}
      <Labeled label="Units"><Seg options={['kg', 'lb'] as const} value={units} onChange={setUnits} /></Labeled>

      <Sheet open={typeFor !== null} onClose={() => setTypeFor(null)} title="Day type">
        <View style={{ gap: 8 }}>
          {DAY_TYPES.map((t) => <Btn key={t} label={t} kind="s" onPress={() => chooseType(typeFor!, t)} />)}
        </View>
      </Sheet>
      <ConfirmSheet open={replace !== null} title="Replace your plan?" body="Your picks for each day will reset." confirmLabel="Replace" cancelLabel="Cancel" onCancel={() => setReplace(null)} onConfirm={confirmReplace} />
      <ConfirmSheet open={confirmType !== null} title="Change day type?" body="Your picks for this day will reset." confirmLabel="Change" cancelLabel="Cancel" onCancel={() => setConfirmType(null)}
        onConfirm={() => { if (confirmType) setType(confirmType.day, confirmType.type); setConfirmType(null); }} />
      <ConfirmSheet open={discard} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" danger onCancel={() => setDiscard(false)} onConfirm={() => { setDiscard(false); back('GymPlan'); }} />
    </Screen>
  );
}
