import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, Platform, Pressable, View } from 'react-native';

import { BUNDLES, offFor } from '@/features/discover/bundles';
import { useDiscover } from '@/features/discover/store';
import { BigBtn, Footer } from '@/features/auth/parts';
import { answersOf, FASTS } from '@/features/shell/onboarding';
import { ONBOARD_HABITS, STARTER_HABITS } from '@/features/shell/starters';
import { freshOnboarding } from '@/features/shell/start';
import { Bio, bio, pin, unlockWays } from '@/lib/bio';
import { authenticate } from '@/lib/gate';
import { litres } from '@/lib/format';
import { go } from '@/lib/routes';
import { setSettings, useSettings, type OnboardingState, type OnboardingStep } from '@/lib/settings';
import { Rise } from '@/features/today/Rise';
import { HERO, useTheme } from '@/theme';
import { Card, Chips, Field, Header, Icon, Screen, T, TextBtn, TimeField, Toggles } from '@/ui';

/** Artboard: design/screens/Onboard.dc.html. Steps before the permissions screen (Setup). */

// The first step comes right after the name: what do you want Betterish for.
// Wake time and the water goal share one screen: two numbers with good defaults need one tap, not two.
const USE: OnboardingStep = 'use';
const STEPS: readonly OnboardingStep[] = [USE, 'wake', 'habits', 'birthdays', 'lock'];
const MAX_HABITS = 3;
const WATER_MIN = 1500;
const WATER_MAX = 4000;
const WATER_STEP = 250;
const DEFAULT_WAKE = 390;
const DEFAULT_WATER = 2500;

const TITLE: Record<string, { title: string; sub: string }> = {
  use: { title: 'What do you want Betterish for?', sub: 'Pick what you will use. Change it any time in Settings.' },
  wake: { title: 'Set your day', sub: 'Wake time and a water goal. Change both any time.' },
  habits: { title: 'Pick a habit to start', sub: 'Pick up to 3. More next week. No burnout era.' },
  birthdays: { title: 'Birthdays', sub: 'Add one now or do it later.' },
  lock: { get title() { return `Lock Betterish with ${bio() === 'Face ID' ? 'Face ID' : 'your fingerprint'}?`; }, sub: 'You can change this in Settings.' },
};

export default function Onboard() {
  const { c } = useTheme();
  const saved = useSettings((s) => s.onboarding);
  const step: OnboardingStep = saved?.step && STEPS.includes(saved.step) ? saved.step : USE;
  const idx = STEPS.indexOf(step);
  const a = answersOf(saved);
  const [custom, setCustom] = useState('');
  const [lockMsg, setLockMsg] = useState<string>();
  const title = useRef<View>(null);
  // Everything starts picked. The places left unpicked are switched off when the step is left.
  const [uses, setUses] = useState<string[]>(() => {
    const off = useDiscover.getState().off;
    return BUNDLES.filter((b) => !b.ids.some((id) => off.includes(id))).map((b) => b.key);
  });

  useEffect(() => {
    // findNodeHandle throws on web, and the web export has no screen reader focus API to call.
    if (Platform.OS === 'web' || !title.current) return;
    const h = findNodeHandle(title.current);
    if (h) AccessibilityInfo.setAccessibilityFocus(h);
  }, [step]);

  const write = (answers: Partial<OnboardingState['answers']>, to: OnboardingStep | null = step) => {
    const base = saved ?? freshOnboarding();
    setSettings({ onboarding: { ...base, step: to, answers: { ...base.answers, ...answers } } });
  };

  // Next accepts what the step shows (the 6:30 default, the 2.5 L goal). Skip saves nothing.
  const accepted = (): Partial<OnboardingState['answers']> =>
    step === 'wake' ? { wakeMin: a.wakeMin ?? DEFAULT_WAKE, waterGoalMl: a.waterGoalMl ?? DEFAULT_WATER } : {};
  const move = (answers: Partial<OnboardingState['answers']>) => {
    if (idx >= STEPS.length - 1) {
      write(answers, 'perms');
      router.replace('/Setup');
    } else write(answers, STEPS[idx + 1]);
  };
  const next = () => {
    if (step === USE) useDiscover.getState().setOff(offFor(uses));
    move(accepted());
  };
  const skip = () => move({});
  const back = () => {
    if (idx > 0) write({}, STEPS[idx - 1]);
  };

  const picked = [...a.habitKeys.map((k) => STARTER_HABITS[k].name), ...a.customHabits];
  const full = picked.length >= MAX_HABITS;
  const toggleKey = (k: string) => write({ habitKeys: a.habitKeys.includes(k) ? a.habitKeys.filter((x) => x !== k) : [...a.habitKeys, k] });
  const addCustom = () => {
    const name = custom.trim();
    if (!name || full) return;
    if (picked.some((p) => p.toLowerCase() === name.toLowerCase())) return setCustom('');
    write({ customHabits: [...a.customHabits, name] });
    setCustom('');
  };
  const goal = a.waterGoalMl ?? DEFAULT_WATER;

  const toggleLock = async (on: boolean) => {
    setLockMsg(undefined);
    if (!on) {
      setSettings({ appLock: false });
      return write({ wantsLock: false });
    }
    const r = await authenticate('Turn on app lock');
    if (r === 'ok') {
      setSettings({ appLock: true });
      write({ wantsLock: true });
    } else if (r === 'none') setLockMsg(`Set up ${unlockWays()} in your phone settings first. You can turn this on later.`);
  };

  const chip = (label: string, on: boolean, disabled: boolean, onPress: () => void) => (
    <Pressable key={label} onPress={onPress} disabled={disabled} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled }}
      style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, justifyContent: 'center', opacity: disabled ? 0.45 : 1 }}>
      <T size={15} w={600} color={on ? c.onink : c.ink}>{label}</T>
    </Pressable>
  );

  const step1 = TITLE[step];
  return (
    <Screen
      header={
        <View>
          <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingTop: 12 }}>
            {STEPS.map((k, i) => <View key={k} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: i <= idx ? HERO.pop : c.fill }} />)}
          </View>
          <Header title={step1.title} sub={`${idx + 1} of ${STEPS.length}. ${step1.sub}`} back={idx > 0 ? { label: 'Previous' } : undefined} onBack={back} />
        </View>
      }
      footer={<Footer><BigBtn label="Next" onPress={next} /><View style={{ alignItems: 'center' }}><TextBtn label="Skip" onPress={skip} /></View></Footer>}>
      <Rise key={step} i={0} style={{ gap: 14 }}>
      <View ref={title as never} accessible accessibilityRole="header" accessibilityLabel={step1.title} style={{ height: 1 }} />
      {step === USE ? (
        <Chips
          options={BUNDLES.map((b) => b.label)}
          values={BUNDLES.filter((b) => uses.includes(b.key)).map((b) => b.label)}
          onToggle={(label) => {
            const key = BUNDLES.find((b) => b.label === label)!.key;
            setUses((u) => (u.includes(key) ? u.filter((k) => k !== key) : [...u, key]));
          }} />
      ) : null}
      {step === 'wake' ? (
        <>
          <Card padH={16} padV={4}><TimeField label="Wake up" value={a.wakeMin ?? DEFAULT_WAKE} onChange={(m) => write({ wakeMin: m })} minuteStep={5} /></Card>
          {(a.wakeMin ?? DEFAULT_WAKE) < 240 ? <T size={14} lh={19} color="sub" accessibilityLiveRegion="polite">That is very early. Respect.</T> : null}
      <Card padH={16} padV={16} style={{ gap: 8 }}>
          <T size={15} lh={20} color="sub">Water a day</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => write({ waterGoalMl: Math.max(WATER_MIN, goal - WATER_STEP) })} accessibilityRole="button" accessibilityLabel="Less water"
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={24} w={600}>-</T></Pressable>
          <T size={32} lh={36} w={800} title accessibilityLiveRegion="polite">{litres(goal)}</T>
          <Pressable onPress={() => write({ waterGoalMl: Math.min(WATER_MAX, goal + WATER_STEP) })} accessibilityRole="button" accessibilityLabel="More water"
            style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={24} w={600}>+</T></Pressable>
        </View>
        </Card>
        </>
      ) : null}
      {step === 'habits' ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {ONBOARD_HABITS.map((k) => chip(STARTER_HABITS[k].name, a.habitKeys.includes(k), full && !a.habitKeys.includes(k), () => toggleKey(k)))}
            {a.customHabits.map((n) => chip(n, true, false, () => write({ customHabits: a.customHabits.filter((x) => x !== n) })))}
          </View>
          {full ? <T size={14} lh={19} color="sub" accessibilityLiveRegion="polite">Three is plenty for now.</T> : null}
          <Card padH={16} padV={12} style={{ gap: 8 }}>
            <T size={17} lh={22} w={600}>Not on the list? Add your own.</T>
            <Field value={custom} onChangeText={setCustom} placeholder="Meditate" accessibilityLabel="Add your own habit" editable={!full} returnKeyType="done" onSubmitEditing={addCustom} style={{ minHeight: 48, borderRadius: 14, paddingHorizontal: 14, backgroundColor: c.fill }} />
            <BigBtn kind="s" label="Add" onPress={addCustom} disabled={full || !custom.trim()} />
          </Card>
        </>
      ) : null}
      {step === 'birthdays' ? (
        <>
          <BigBtn kind="s" label="Add a birthday" onPress={() => go('PersonAdd', { from: 'Onboard' })} icon={<Icon name="people" size={22} />} />
          <T size={20} lh={25} w={700} title style={{ marginTop: 12 }}>Do you keep fasts?</T>
          <T size={15} lh={20} color="sub">Pick any to see them on your calendar. Skip if not.</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {FASTS.map((f) => chip(f, (a.fasts ?? []).includes(f), false, () => write({ fasts: (a.fasts ?? []).includes(f) ? (a.fasts ?? []).filter((x) => x !== f) : [...(a.fasts ?? []), f] })))}
          </View>
        </>
      ) : null}
      {step === 'lock' ? (
        <>
          <Toggles rows={[{ title: 'App lock', sub: `${Bio()} or phone ${pin()}`, on: a.wantsLock === true, onChange: (v) => void toggleLock(v) }]} />
          {lockMsg ? <T size={14} lh={19} color="sub" accessibilityLiveRegion="polite">{lockMsg}</T> : null}
        </>
      ) : null}
      </Rise>
    </Screen>
  );
}
