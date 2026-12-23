import * as Router from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ElementRef } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, View } from 'react-native';

import { dialNumber } from '@/features/glow/emergency';
import { useGlow, type Illness, type Symptom } from '@/features/glow/store';
import { logDose } from '@/features/medicine/actions';
import { dayCount, labelGapEnds, seeDoctor, seeDoctorText, sickMatches } from '@/features/medicine/logic';
import { useMedicine, type Med } from '@/features/medicine/store';
import { setMode } from '@/features/today/actions';
import { useToday } from '@/features/today/store';
import { formatTime } from '@/lib/format';
import { go } from '@/lib/routes';
import { dayKey, minOf, useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, H2, Header, Note, Screen, Seg, T, TextBtn, Toggles, toast } from '@/ui';
import { openUrl } from '@/lib/open-url';

/** Artboard: design/screens/Sick.dc.html. Safety rules HS-1 to HS-8 in docs/specs/glow.md bind this screen. */

const SYMPTOMS: readonly Symptom[] = ['Fever', 'Acidity', 'Other'];
/** Runs while the route is focused; the cleanup runs on blur. Falls back to mount where there is no navigator. */
const useWhileFocused: (cb: () => void | (() => void)) => void =
  (Router as unknown as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

/**
 * HS-4 and HS-11: the red flag list. Q-H2 adds stroke signs, heavy bleeding and a baby with a fever.
 * Changing this text needs a pharmacist or doctor's review (HS-11); the safety tests pin it.
 */
export const RED_FLAGS = 'Chest pain, trouble breathing, fainting, swelling of the face or throat, a drooping face, weak arm or slurred speech, heavy bleeding, or a fever in a baby under 3 months.';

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
  const [another, setAnother] = useState(false);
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
    toast('Sick log started. Rest up.');
    setModeAsk(true);
  };
  const call = () => { openUrl(`tel:${number}`).catch(() => toast(`Could not open the dialer. Dial ${number}.`)); };

  return (
    <Screen tab="health" gap={16}
      header={<Header title="I feel sick" sub={sub} back={{ label: 'Glow', to: 'Health' }}
        right={active ? <TextBtn label="I feel better" onPress={() => setEnding(true)} /> : undefined} />}>
      {active && seeDoctor(active, at) ? (
        <Card>
          <T w={600} accessibilityRole="header">See a doctor</T>
          <T size={15} lh={20} color="sub">{seeDoctorText(active, at)}</T>
        </Card>
      ) : null}
      <Card>
        <H2 title="Main symptom" />
        <View style={{ marginTop: 12 }}>
          <Seg options={SYMPTOMS as unknown as string[]} value={symptom} onChange={(v) => (active ? undefined : pick(v as Symptom))} />
        </View>
      </Card>
      <Card>
        <T w={600}>Any of these right now?</T>
        <T size={15} lh={21} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>{RED_FLAGS}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Answer label="Yes" a11y="Yes, I have one of these" picked={live?.yes === true} onPress={() => respond(true)} />
          <Answer label="No" a11y="No, none of these" picked={live?.yes === false} onPress={() => respond(false)} />
        </View>
      </Card>

      {live?.yes ? (
        <RedPanel number={number} onCall={call} />
      ) : null}

      {live && !live.yes ? (
        <NoAnswer symptom={symptom} active={active} meds={meds} doses={doses} allergies={allergies} at={at} onStart={start} onAnother={() => setAnother(true)} />
      ) : null}

      <ConfirmSheet open={another} title="End your current sick log first?" body="Only one sick log can be open at a time." confirmLabel="End it" cancelLabel="Keep it"
        onCancel={() => setAnother(false)}
        onConfirm={() => { if (active) useGlow.getState().endIllness(active.id); setAnother(false); }} />
      <ConfirmSheet open={ending} title="End this sick log?" confirmLabel="End log" cancelLabel="Keep it"
        onCancel={() => setEnding(false)}
        onConfirm={() => {
          if (active) useGlow.getState().endIllness(active.id);
          // Feeling better ends Sick mode too, so Today and the gym plan go back to normal.
          if (useToday.getState().mode === 'Sick') setMode('Normal');
          setEnding(false); clear();
        }} />
      <ConfirmSheet open={mode} title="Switch to Sick mode?" body="Today and your gym plan go easy while it is on." confirmLabel="Switch" cancelLabel="Not now"
        onCancel={() => setModeAsk(false)}
        onConfirm={() => { setMode('Sick'); setModeAsk(false); }} />
    </Screen>
  );
}

/** HS-5: the red panel. A live region (assertive), and the screen reader lands on the first button, Call. */
function RedPanel({ number, onCall }: { number: string; onCall: () => void }) {
  const { c } = useTheme();
  const first = useRef<ElementRef<typeof Pressable>>(null);
  useEffect(() => {
    // findNodeHandle throws on web. There the button takes keyboard focus, which a screen reader follows.
    if (Platform.OS === 'web') {
      (first.current as unknown as { focus?: () => void } | null)?.focus?.();
      return;
    }
    const node = findNodeHandle(first.current);
    if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
  }, []);
  const white = { minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: '#ffffff', alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ backgroundColor: c.danger, borderRadius: 22, padding: 20 }} accessibilityLiveRegion="assertive">
      <T size={26} lh={32} w={700} color={c.ondanger}>Get emergency help now</T>
      <T color={c.ondanger} style={{ marginTop: 6, marginBottom: 16 }}>Do not wait for medicine to work.</T>
      <View style={{ gap: 10 }}>
        <Pressable ref={first} onPress={onCall} accessibilityRole="button" style={({ pressed }) => [white, pressed && { opacity: 0.75 }]}>
          <T w={600} lh={20} color="#17140f" center>{`Call ${number}`}</T>
        </Pressable>
        <Btn label="Show my card" bg="#ffffff" color="#17140f" to="Emergency" />
      </View>
    </View>
  );
}

function NoAnswer({ symptom, active, meds, doses, allergies, at, onStart, onAnother }: {
  symptom: Symptom; active: Illness | null; meds: Med[]; doses: ReturnType<typeof useMedicine.getState>['doses']; allergies: string[]; at: number; onStart: () => void; onAnother: () => void;
}) {
  const m = sickMatches(symptom, meds, doses, allergies, at);
  const today = dayKey(at);
  return (
    <>
      {active ? (
        <Toggles rows={[{ title: 'Getting worse?', sub: active.worse ? 'Yes. See a doctor if it keeps up.' : 'No', on: active.worse, onChange: (v) => useGlow.getState().updateIllness(active.id, { worse: v }) }]} />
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
      {!active ? <Btn label="Start a sick log" onPress={onStart} /> : <Btn label="Start another sick log" kind="s" onPress={onAnother} />}
      <Note>Betterish checks expiry, allergies and your last dose first. It does not diagnose. See a doctor if a fever passes 3 days, you feel worse, or you are unsure.</Note>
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <Btn label="Open saved label" kind="s" onPress={() => go('MedAdd', { id: med.id })} style={{ flexGrow: 1, flexBasis: 130 }} />
        <Btn label="Log a dose" kind="s" onPress={() => logDose(med.id)} style={{ flexGrow: 1, flexBasis: 130 }} />
      </View>
    </View>
  );
}

function Answer({ label, a11y, onPress, picked }: { label: string; a11y: string; onPress: () => void; picked?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ selected: !!picked }}
      style={({ pressed }) => ({ flex: 1, minHeight: 52, borderRadius: 26, backgroundColor: picked ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T w={600} color={picked ? c.onink : c.ink}>{label}</T>
    </Pressable>
  );
}
