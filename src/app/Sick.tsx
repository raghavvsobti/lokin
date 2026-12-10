import * as Router from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { dialNumber } from '@/features/glow/emergency';
import { useGlow, type Illness, type Symptom } from '@/features/glow/store';
import { logDose } from '@/features/medicine/actions';
import { dayCount, labelGapEnds, seeDoctor, seeDoctorText, sickMatches } from '@/features/medicine/logic';
import { useMedicine, type Med } from '@/features/medicine/store';
import { useToday } from '@/features/today/store';
import { formatTime } from '@/lib/format';
import { go } from '@/lib/routes';
import { dayKey, minOf, useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, H2, Header, Note, Screen, Seg, T, TextBtn, toast } from '@/ui';

/** Artboard: design/screens/Sick.dc.html. Safety rules HS-1 to HS-8 in docs/specs/glow.md bind this screen. */

const SYMPTOMS: readonly Symptom[] = ['Fever', 'Acidity', 'Other'];
/** Runs while the route is focused; the cleanup runs on blur. Falls back to mount where there is no navigator. */
const useWhileFocused: (cb: () => void | (() => void)) => void =
  (Router as unknown as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

/** HS-4: the red flag answer is held in memory for 30 minutes at most. */
export const ANSWER_MS = 30 * 60 * 1000;

export default function Sick() {
  const { c } = useTheme();
  const at = useNow();
  const illnesses = useGlow((s) => s.illnesses);
  const allergies = useGlow((s) => s.card.allergies);
  const meds = useMedicine((s) => s.meds);
  const doses = useMedicine((s) => s.doses);
  const active = illnesses.find((i) => i.deletedAt === null && i.endedAt === null) ?? null;

  const [seg, setSeg] = useState<Symptom>(active?.symptom ?? 'Fever');
  const [answer, setAnswer] = useState<{ yes: boolean; at: number } | null>(null);
  const [ending, setEnding] = useState(false);
  const [mode, setModeAsk] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const clear = useCallback(() => { clearTimeout(timer.current); setAnswer(null); }, []);
  useWhileFocused(useCallback(() => clear, [clear]));
  useEffect(() => () => clearTimeout(timer.current), []);
  // An answer older than 30 minutes no longer counts, even if the timer was throttled.
  const live = answer && at - answer.at < ANSWER_MS ? answer : null;

  const respond = (yes: boolean) => {
    clearTimeout(timer.current);
    setAnswer({ yes, at });
    timer.current = setTimeout(clear, ANSWER_MS);
  };
  const pick = (v: Symptom) => { setSeg(v); clear(); };

  const symptom = active?.symptom ?? seg;
  const sub = active ? `Day ${dayCount(active.startedAt, at)}. ${active.symptom}` : 'Check how you feel';
  const number = dialNumber(useGlow.getState().card);

  const start = () => {
    useGlow.getState().startIllness(seg);
    setModeAsk(true);
  };
  const call = () => { Linking.openURL(`tel:${number}`).catch(() => toast(`Could not open the dialer. Dial ${number}.`)); };

  return (
    <Screen tab="health" gap={16}
      header={<Header title="I feel sick" sub={sub} back={{ label: 'Glow', to: 'Health' }}
        right={active ? <TextBtn label="I feel better" onPress={() => setEnding(true)} /> : undefined} />}>
      <Card>
        <H2 title="Main symptom" />
        <View style={{ marginTop: 12 }}>
          <Seg options={SYMPTOMS as unknown as string[]} value={symptom} onChange={(v) => (active ? undefined : pick(v as Symptom))} />
        </View>
      </Card>
      <Card>
        <T w={600}>Any of these right now?</T>
        <T size={15} lh={21} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Chest pain, trouble breathing, fainting, or swelling of the face or throat.</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Answer label="Yes" a11y="Yes, I have one of these" onPress={() => respond(true)} />
          <Answer label="No" a11y="No, none of these" onPress={() => respond(false)} />
        </View>
      </Card>

      {live?.yes ? (
        <View style={{ backgroundColor: c.danger, borderRadius: 22, padding: 20 }} accessibilityLiveRegion="assertive">
          <T size={26} lh={32} w={700} color={c.ondanger}>Get emergency help now</T>
          <T color={c.ondanger} style={{ marginTop: 6, marginBottom: 16 }}>Do not wait for medicine to work.</T>
          <View style={{ gap: 10 }}>
            <Btn label={`Call ${number}`} bg="#ffffff" color="#1d1d1f" onPress={call} />
            <Btn label="Show my card" bg="#ffffff" color="#1d1d1f" to="Emergency" />
          </View>
        </View>
      ) : null}

      {live && !live.yes ? (
        <NoAnswer symptom={symptom} active={active} meds={meds} doses={doses} allergies={allergies} at={at} onStart={start} />
      ) : null}

      <ConfirmSheet open={ending} title="End this sick log?" confirmLabel="End log" cancelLabel="Keep it"
        onCancel={() => setEnding(false)}
        onConfirm={() => { if (active) useGlow.getState().endIllness(active.id); setEnding(false); clear(); }} />
      <ConfirmSheet open={mode} title="Switch to Sick mode?" body="Today and your gym plan go easy while it is on." confirmLabel="Switch" cancelLabel="Not now"
        onCancel={() => setModeAsk(false)}
        onConfirm={() => { useToday.getState().setMode('Sick'); setModeAsk(false); }} />
    </Screen>
  );
}

function NoAnswer({ symptom, active, meds, doses, allergies, at, onStart }: {
  symptom: Symptom; active: Illness | null; meds: Med[]; doses: ReturnType<typeof useMedicine.getState>['doses']; allergies: string[]; at: number; onStart: () => void;
}) {
  const m = sickMatches(symptom, meds, doses, allergies, at);
  const doctor = active && seeDoctor(active, at);
  const today = dayKey(at);
  return (
    <>
      {doctor ? (
        <Card>
          <T w={600}>See a doctor</T>
          <T size={15} lh={20} color="sub">{seeDoctorText(active!, at)}</T>
        </Card>
      ) : null}
      {active ? (
        <Card padV={4}>
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: active.worse }} accessibilityLabel="Getting worse?"
            onPress={() => useGlow.getState().updateIllness(active.id, { worse: !active.worse })}
            style={{ minHeight: 56, justifyContent: 'center' }}>
            <T lh={22}>Getting worse? {active.worse ? 'Yes' : 'No'}</T>
          </Pressable>
        </Card>
      ) : null}
      <Card>
        <H2 title="In your cabinet" />
        {m.shown.length === 0 ? (
          <T size={15} lh={21} color="sub" style={{ marginTop: 8 }}>Nothing in your cabinet for this. Ask a pharmacist or doctor.</T>
        ) : m.shown.map((med) => <MatchRow key={med.id} med={med} at={at} doses={doses} today={today} />)}
        {m.hidden.map((h) => (
          <T key={h.med.id} size={14} lh={19} color="sub" style={{ marginTop: 10 }}>{`Hidden: ${h.med.name}. ${h.reason}`}</T>
        ))}
      </Card>
      {!active ? <Btn label="Start a sick log" onPress={onStart} /> : null}
      <Note>lokin checks expiry, allergies and your last dose first. It does not diagnose. See a doctor if a fever passes 3 days, you feel worse, or you are unsure.</Note>
    </>
  );
}

function MatchRow({ med, at, doses, today }: { med: Med; at: number; doses: ReturnType<typeof useMedicine.getState>['doses']; today: string }) {
  const mine = doses.filter((d) => d.deletedAt === null && d.medId === med.id).sort((a, b) => b.at - a.at);
  const last = mine.find((d) => dayKey(d.at) === today) ?? null;
  const gap = labelGapEnds(last?.at ?? null, med.gapHours);
  return (
    <View style={{ marginTop: 12, gap: 2 }}>
      <T w={600}>{med.name}</T>
      <T size={15} lh={20}>{`From your label: ${med.dose}`}</T>
      {med.gapHours !== null ? <T size={14} lh={19} color="sub">{`Gap on your label: ${med.gapHours} hours`}</T> : med.gapText ? <T size={14} lh={19} color="sub">{`Gap on your label: ${med.gapText}`}</T> : null}
      {med.maxDoses !== null ? <T size={14} lh={19} color="sub">{`Most in a day on your label: ${med.maxDoses}`}</T> : null}
      {med.food ? <T size={14} lh={19} color="sub">{med.food}</T> : null}
      {med.warnings ? <T size={14} lh={19} color="sub">{med.warnings}</T> : null}
      <T size={14} lh={19} color="sub">{last ? `Last dose logged at ${formatTime(minOf(last.at))}` : 'No dose logged today'}</T>
      {gap ? <T size={14} lh={19} color="sub">{gap.line}</T> : null}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Btn label="Open saved label" kind="s" onPress={() => go('MedAdd', { id: med.id })} style={{ flex: 1 }} />
        <Btn label="Log a dose" kind="s" onPress={() => logDose(med.id)} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function Answer({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ flex: 1, minHeight: 52, borderRadius: 26, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T w={600}>{label}</T>
    </Pressable>
  );
}
