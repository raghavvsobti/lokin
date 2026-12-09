import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { PictureFill } from '@/features/manifest/parts';
import { markOf, modeMet, nextPending, sessionKey, sessionsOf, streakOf, useManifest, type Mode } from '@/features/manifest/store';
import { clock, dayKey, shortTime, sortTimes } from '@/features/manifest/time';
import { Glyph } from '@/features/zen/parts';
import { usePlayback } from '@/features/zen/playback';
import { HERO, useTheme } from '@/theme';
import { Card, Header, Hero, Note, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/ManifestSession.dc.html */

const NEEDS: Record<Mode, string> = {
  Both: 'This one needs both: read the text and play the recording. You set that per manifestation.',
  Read: 'This one needs you to read the text. You set that per manifestation.',
  Listen: 'This one needs you to play the recording to the end. You set that per manifestation.',
};
const TO_FINISH: Record<Mode, string> = { Both: 'Read and listen to finish', Read: 'Read it to finish', Listen: 'Listen to finish' };

const buzz = (k: 'tap' | 'win') => {
  if (Platform.OS === 'web') return;
  (k === 'win' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)).catch(() => {});
};

export default function ManifestSession() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id?: string; time?: string }>();
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const lit = useManifest((s) => s.lit);
  const pictures = useManifest((s) => s.pictures);
  const setMark = useManifest((s) => s.setMark);
  const complete = useManifest((s) => s.complete);
  const today = dayKey();

  // Opened from a ping there are no params: take the next pending session.
  const pending = nextPending(items, marks, today);
  const m = items.find((x) => x.id === params.id) ?? pending?.m ?? items[0];
  const times = m ? sortTimes(m.times) : [];
  const own = m ? nextPending([m], marks, today) : undefined;
  const time = params.time && times.includes(params.time) ? params.time : own?.time ?? times[times.length - 1] ?? '';
  const key = m ? sessionKey(m.id, time) : '';
  const mk = markOf(marks, today, key);

  const strip = useMemo(() => {
    if (!m) return [];
    const mine = pictures.filter((p) => p.for.includes(m.id));
    return [...mine, ...pictures.filter((p) => !p.for.includes(m.id))].slice(0, 3);
  }, [m, pictures]);

  const rec = m?.recording ?? null;
  const play = usePlayback({
    uri: rec?.uri ?? null,
    secs: rec?.secs ?? 0,
    title: m?.title ?? '',
    onEnd: () => { if (key) setMark(today, key, { heard: true }); },
  });

  if (!m) {
    return (
      <Screen header={<Header title="Nothing to do" sub="Write a manifestation first" back={{ label: 'Close', to: 'Manifest' }} />}>
        <Note>Your sessions show up here at their reminder times.</Note>
      </Screen>
    );
  }

  const ok = modeMet(m.mode, mk);
  const needRead = m.mode !== 'Listen';
  const left = sessionsOf(items).filter((s) => !markOf(marks, today, s.key).done).length;
  const streak = streakOf(lit);

  const doneLabel = mk.done
    ? lit.includes(today) ? `Done. Flame lit. ${streak} ${streak === 1 ? 'day' : 'days'}` : `Done. ${left} more today for the flame`
    : ok ? `Mark ${shortTime(time)} done` : TO_FINISH[m.mode];
  const doneBg = mk.done ? '#ff6a13' : ok ? c.ink : c.fill;
  const doneCol = mk.done ? '#ffffff' : ok ? c.onink : c.sub;

  const heardShown = mk.heard && !play.playing;
  const recText = play.playing ? `${clock(play.time)} of ${clock(play.duration)}` : heardShown ? `Played. ${clock(play.duration)}` : `${rec?.name}. ${clock(play.duration)}`;
  const recPct = heardShown ? 100 : play.duration ? (play.time / play.duration) * 100 : 0;

  return (
    <Screen gap={12} header={<Header title={m.title} sub={time ? `${time} session. ${times.indexOf(time) + 1} of ${times.length} today` : 'No reminder times yet'} back={{ label: 'Close', to: 'Manifest' }} />}>
      {strip.length ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {strip.map((p) => (
            <View key={p.id} style={{ flex: 1, height: 92, borderRadius: 16, backgroundColor: p.bg, overflow: 'hidden' }}>
              <PictureFill p={p} art={84} />
            </View>
          ))}
          {Array.from({ length: 3 - strip.length }).map((_, i) => <View key={`e${i}`} style={{ flex: 1 }} />)}
        </View>
      ) : null}

      <Hero bg={HERO.lav} pad={20}>
        <T size={15} lh={20} style={{ marginBottom: 8 }}>Say it slowly. Feel it.</T>
        <T size={28} lh={34} w={800} title em={-0.02} style={{ marginBottom: needRead ? 14 : 0 }}>{m.text}</T>
        {needRead ? (
          <Pressable onPress={() => { if (mk.done) return; buzz('tap'); setMark(today, key, { read: !mk.read }); }} accessibilityRole="switch" accessibilityState={{ checked: mk.read }}
            style={{ minHeight: 48, borderRadius: 24, backgroundColor: mk.read ? '#1d1d1f' : 'rgba(255,255,255,.6)', alignItems: 'center', justifyContent: 'center' }}>
            <T w={600} color={mk.read ? '#ffffff' : '#1d1d1f'}>{mk.read ? 'Read it' : 'I read it'}</T>
          </Pressable>
        ) : null}
      </Hero>

      {rec ? (
        <Card padH={16} padV={14}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={play.toggle} accessibilityRole="button" accessibilityLabel={play.playing ? 'Pause' : mk.heard ? 'Played' : 'Play'}
              style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Glyph kind={play.playing ? 'pause' : mk.heard ? 'done' : 'play'} size={20} color={c.onink} />
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T w={600}>Your recording</T>
              <T size={14} lh={19} color="sub" style={{ marginBottom: 8 }}>{recText}</T>
              <Track pct={recPct} color={c.tint} />
            </View>
          </View>
        </Card>
      ) : null}

      <Pressable disabled={!ok || mk.done || !time} accessibilityRole="button" accessibilityState={{ disabled: !ok || mk.done }}
        onPress={() => { const lights = complete(today, key); buzz(lights ? 'win' : 'tap'); }}
        style={{ minHeight: 56, borderRadius: 28, backgroundColor: doneBg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
        <T w={700} color={doneCol} center>{doneLabel}</T>
      </Pressable>
      <T size={13} lh={18} color="sub" style={{ marginTop: -4, marginHorizontal: 4 }}>{NEEDS[m.mode]}</T>
    </Screen>
  );
}
