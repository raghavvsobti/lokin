import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { AskTick } from '@/features/links/AskTick';
import { zenEnded } from '@/features/links/actions';
import { useLinks } from '@/features/links/store';
import { useHydrated } from '@/features/manifest/hooks';
import { clockOf } from '@/features/manifest/logic';
import { NotHere } from '@/features/manifest/parts';
import { audio } from '@/features/zen/audio';
import { ChunkyArc } from '@/features/glow/ChunkyArc';
import { Spring } from '@/features/glow/fx';
import { Orb } from '@/features/zen/Orb';
import { Glyph } from '@/features/zen/parts';
import { usePlayback } from '@/features/zen/playback';
import { quietMem, quietPlan } from '@/features/zen/quiet';
import { GoQuietSheet, QuietRestoreSheet, readQuiet } from '@/features/zen/QuietSheets';
import { breath, fileError, goalFor, minutesLabel, spokenTime, zenStreak } from '@/features/zen/logic';
import { useZen } from '@/features/zen/store';
import { haptic } from '@/lib/haptics';
import { pickAudio, removeMedia, uriOf } from '@/lib/media';
import { back } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Header, Screen, T, toast } from '@/ui';

/** Artboard: design/screens/MeditatePlay.dc.html */

/** The circle and its label come from one clock, so they cannot disagree. Still when reduce motion is on. */
function Breath() {
  const reduce = useReducedMotion();
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (reduce) return undefined;
    const start = performance.now();
    const id = setInterval(() => setMs(performance.now() - start), 100);
    return () => clearInterval(id);
  }, [reduce]);
  const { scale, phase } = reduce ? { scale: 1, phase: 'in' as const } : breath(ms);
  return (
    <View style={{ width: 300, height: 300, alignItems: 'center', justifyContent: 'center' }}>
      <Orb scale={scale} />
      <View accessibilityLiveRegion="polite">
        <T size={26} lh={32} w={800} title color="#17140f" center>{reduce ? 'Breathe slowly' : phase === 'in' ? 'Breathe in' : 'Breathe out'}</T>
        {reduce ? null : <T size={15} color="#17140f" center>{phase === 'in' ? 'slow, 4 seconds' : 'let it go, 4 seconds'}</T>}
      </View>
    </View>
  );
}

function SkipBtn({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 28, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={15} w={600}>{label}</T>
    </Pressable>
  );
}

function Player({ id }: { id: string }) {
  const { c } = useTheme();
  const today = useDayKey();
  const s = useZen((st) => st.sessions.find((x) => x.id === id));
  const log = useZen((st) => st.log);
  const base = useZen((st) => st.baseGoalMin);
  const history = useZen((st) => st.goalHistory);
  const [listened, setListened] = useState(0);
  const [note, setNote] = useState('');
  const goal = goalFor(base, history, today);
  const todaySecs = log.find((l) => l.day === today && l.deletedAt === null)?.secs ?? 0;
  const lit = todaySecs >= goal * 60;
  const wasLit = useRef(lit);

  const play = usePlayback({
    media: s?.media ?? null, sample: s?.sample, secs: s?.secs ?? 0, title: s?.name ?? 'Zen', profile: 'zen', autoPlay: true, fade: s?.fade,
    onCredit: (secs, endMs) => { if (secs > 0) { setListened((n) => n + secs); useZen.getState().credit(endMs, secs); } },
  });

  useEffect(() => { if (s) useZen.getState().played(s.id); }, [s?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the session ends: give Do Not Disturb back first, then ask about the linked habit. One after the other.
  const [stage, setStage] = useState<'none' | 'quiet' | 'tick'>('none');
  useEffect(() => {
    if (!play.ended) { setStage('none'); return; }
    zenEnded();
    setStage(quietMem.pending() ? 'quiet' : 'tick');
  }, [play.ended]);

  // The goal crossing happens once per visit, with one buzz.
  useEffect(() => {
    if (lit && !wasLit.current) haptic.success();
    wasLit.current = lit;
  }, [lit]);

  useEffect(() => {
    activateKeepAwakeAsync('zen-play').catch(() => undefined);
    return () => { deactivateKeepAwake('zen-play').catch(() => undefined); };
  }, []);

  if (!s) return null;
  const streak = zenStreak(log, base, history, today);
  const pct = play.duration ? (play.time / play.duration) * 100 : 0;

  const pickAgain = async () => {
    const res = await pickAudio({ feature: 'zen' });
    if (!res.ok) { if (res.reason !== 'cancelled') setNote('Could not read that file. Try again'); return; }
    const secs = Math.round(await audio().getDuration(uriOf(res.value)));
    const bad = fileError(secs, res.value.bytes);
    if (bad) { await removeMedia(res.value); setNote(bad); return; }
    useZen.getState().editSession(s.id, { media: res.value, secs, missing: false });
    setNote('');
  };
  const removeIt = () => {
    useZen.getState().removeSession(s.id);
    const old = s.media;
    useZen.getState().finalizeSession(s.id);
    if (old) void removeMedia(old);
    toast('Session removed');
    back('Meditate');
  };

  if (play.phase === 'missing') {
    return (
      <View style={{ alignSelf: 'stretch', gap: 12, alignItems: 'center' }}>
        <T size={20} lh={26} w={600} title center accessibilityRole="alert">Cannot play, the file is missing</T>
        {note ? <T size={14} lh={19} color="danger" center>{note}</T> : null}
        <Btn label="Pick the file again" onPress={() => void pickAgain()} />
        <Btn kind="s" label="Remove" onPress={removeIt} />
      </View>
    );
  }

  if (play.phase === 'error') {
    return (
      <View style={{ alignSelf: 'stretch', gap: 12, alignItems: 'center' }}>
        <T size={20} lh={26} w={600} title center accessibilityRole="alert">Cannot play this file</T>
        <T color="sub" center>It did not load. Check the file and try again.</T>
        <Btn label="Retry" onPress={play.retry} />
        <Btn kind="s" label="Pick the file again" onPress={() => void pickAgain()} />
      </View>
    );
  }

  if (play.ended) {
    return (
      <View style={{ alignSelf: 'stretch', gap: 12, alignItems: 'center' }}>
        <T size={26} lh={32} w={800} title center>{`Done. ${clockOf(listened)} listened`}</T>
        {lit ? <T color="sub" center accessibilityLiveRegion="polite">{`Goal done. Streak ${streak === 1 ? '1 day' : `${streak} days`}`}</T> : null}
        <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
          <Btn kind="s" label="Again" style={{ flex: 1 }} onPress={() => { play.seek(0); play.toggle(); }} />
          <Btn label="Close" style={{ flex: 1 }} onPress={() => back('Meditate')} />
        </View>
        <QuietRestoreSheet open={stage === 'quiet'} onClose={() => setStage('tick')} />
        <AskTick kind="zen" open={stage === 'tick'} onClose={() => setStage('none')} />
      </View>
    );
  }

  return (
    <>
      <Breath />
      {s.sample ? <T size={14} lh={19} color="sub" center>Sample, no sound</T> : null}
      {play.interrupted ? <T size={15} lh={20} color="sub" center accessibilityRole="alert">Paused. Another app took over</T> : null}
      <View style={{ alignSelf: 'stretch' }}>
        <View accessible accessibilityLabel={spokenTime(play.time, play.duration)} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <T size={14} color="sub">{clockOf(play.time)}</T>
          <T size={14} color="sub">{clockOf(play.duration)}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
        <SkipBtn label="−15" a11y="Back 15 seconds" onPress={() => play.skip(-15)} />
        <ChunkyArc size={104} stroke={10} pct={pct / 100} color={c.tint}>
          <Spring onPress={play.toggle} accessibilityRole="button" accessibilityLabel={play.playing ? 'Pause' : 'Play'}
            style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Glyph kind={play.playing ? 'pause' : 'play'} size={30} color={c.onink} />
          </Spring>
        </ChunkyArc>
        <SkipBtn label="+15" a11y="Forward 15 seconds" onPress={() => play.skip(15)} />
      </View>
      <T size={14} lh={19} color="sub" center accessibilityLiveRegion="polite">
        {lit ? `Goal done. Streak ${streak === 1 ? '1 day' : `${streak} days`}` : `Counts toward your zen streak after ${goal} minutes a day. Plays with the screen off.`}
      </T>
    </>
  );
}

export default function MeditatePlay() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const s = useZen((st) => st.sessions.find((x) => x.id === id && x.deletedAt === null));
  // Before the audio: offer quiet where the phone can do it. Nowhere else (iPhone, web) is anything asked.
  const linksReady = useHydrated(useLinks);
  const quietOff = useLinks((st) => st.quietOff);
  const [offer] = useState(() => quietPlan(readQuiet()).show);
  const [answered, setAnswered] = useState(false);
  const asking = offer && !answered && !quietOff;

  if (!id || !s) {
    return (
      <Screen header={<Header title="Zen mode" back={{ label: 'Close', to: 'Meditate' }} />}>
        <NotHere heading="That session is gone" to="Meditate" />
      </Screen>
    );
  }
  return (
    <Screen scroll={false} gap={18} style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 36, alignItems: 'center' }}
      header={<Header title={s.name} sub={`From your phone. ${minutesLabel(s.secs)}`} back={{ label: 'Close', to: 'Meditate' }} />}>
      {offer && !linksReady ? null : asking ? (
        <GoQuietSheet open onDone={() => setAnswered(true)} onNever={() => { useLinks.getState().setQuietOff(true); setAnswered(true); }} />
      ) : (
        <Player key={s.id} id={s.id} />
      )}
    </Screen>
  );
}
