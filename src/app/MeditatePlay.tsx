import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { clock, dayKey } from '@/features/manifest/time';
import { Glyph } from '@/features/zen/parts';
import { usePlayback } from '@/features/zen/playback';
import { minutesLabel, useZen, type ZenSession } from '@/features/zen/store';
import { HERO, useTheme } from '@/theme';
import { Header, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/MeditatePlay.dc.html */

const HALF = 4000;
const ease = Easing.inOut(Easing.ease);

/** Two lavender circles that grow from 0.78 to 1 and back every 8 s. Still when reduce motion is on. */
function Breath() {
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 0.78);
  const [inhale, setInhale] = useState(true);

  useEffect(() => {
    if (reduce) { scale.value = 1; return; }
    scale.value = 0.78;
    scale.value = withRepeat(withSequence(withTiming(1, { duration: HALF, easing: ease }), withTiming(0.78, { duration: HALF, easing: ease })), -1);
    const id = setInterval(() => setInhale((v) => !v), HALF);
    return () => { clearInterval(id); cancelAnimation(scale); };
  }, [reduce, scale]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <View style={{ width: 300, height: 300, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 150, backgroundColor: HERO.lav, opacity: 0.45 }, grow]} />
      <Animated.View style={[{ position: 'absolute', top: 40, left: 40, right: 40, bottom: 40, borderRadius: 110, backgroundColor: HERO.lav }, grow]} />
      <View accessibilityLiveRegion="polite">
        <T size={26} lh={32} w={800} title color="#1d1d1f" center>{inhale ? 'Breathe in' : 'Breathe out'}</T>
        <T size={15} color="#1d1d1f" center>4 seconds</T>
      </View>
    </View>
  );
}

function SkipBtn({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ width: 56, height: 56, borderRadius: 23, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={15} w={600}>{label}</T>
    </Pressable>
  );
}

function Player({ s }: { s: ZenSession }) {
  const { c } = useTheme();
  const listen = useZen((st) => st.listen);
  const play = usePlayback({ uri: s.file.uri, secs: s.secs, title: s.name, autoPlay: true, background: true, fade: s.fade });

  // Count listening time toward the zen streak; flushed every 5 s and on leave.
  const pending = useRef(0);
  useEffect(() => {
    if (!play.playing) return;
    const id = setInterval(() => {
      pending.current += 1;
      if (pending.current >= 5) { listen(dayKey(), pending.current); pending.current = 0; }
    }, 1000);
    return () => clearInterval(id);
  }, [play.playing, listen]);
  useEffect(() => () => { if (pending.current) listen(dayKey(), pending.current); pending.current = 0; }, [listen]);

  const pct = play.duration ? (play.time / play.duration) * 100 : 0;
  return (
    <>
      <Breath />
      <View style={{ alignSelf: 'stretch' }}>
        <Track pct={pct} color={c.tint} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
          <T size={14} color="sub">{clock(play.time)}</T>
          <T size={14} color="sub">{clock(play.duration)}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
        <SkipBtn label="−15" a11y="Back 15 seconds" onPress={() => play.skip(-15)} />
        <Pressable onPress={play.toggle} accessibilityRole="button" accessibilityLabel={play.playing ? 'Pause' : 'Play'}
          style={({ pressed }) => ({ width: 84, height: 84, borderRadius: 42, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Glyph kind={play.playing ? 'pause' : 'play'} size={30} color={c.onink} />
        </Pressable>
        <SkipBtn label="+15" a11y="Forward 15 seconds" onPress={() => play.skip(15)} />
      </View>
      <T size={14} lh={19} color="sub" center>Counts toward your zen streak after 5 minutes. Plays with the screen off.</T>
    </>
  );
}

export default function MeditatePlay() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const sessions = useZen((s) => s.sessions);
  const s = sessions.find((x) => x.id === id) ?? sessions[0];

  return (
    <Screen scroll={false} gap={18} style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 36, alignItems: 'center' }}
      header={<Header title={s ? s.name : 'Zen mode'} sub={s ? `From your phone. ${minutesLabel(s.secs)}` : 'Add a session first'} back={{ label: 'Close', to: 'Meditate' }} />}>
      {s ? <Player key={s.id} s={s} /> : <T color="sub" center>Add audio from your phone on Zen mode.</T>}
    </Screen>
  );
}
