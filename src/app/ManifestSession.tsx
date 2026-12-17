import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { clockOf, markOf, modeMet, nextPending, sessionsOf, statementOf, streakOf, type Mode, type Slot } from '@/features/manifest/logic';
import { Glow } from '@/features/fx/Glow';
import { NotHere, PictureFill } from '@/features/manifest/parts';
import { useManifest } from '@/features/manifest/store';
import { undoable } from '@/features/manifest/undo';
import { Glyph } from '@/features/zen/parts';
import { usePlayback } from '@/features/zen/playback';
import { formatTime, plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { Btn, Card, Header, Hero, Note, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/ManifestSession.dc.html */

const NEEDS: Record<Mode, string> = {
  Both: 'This one needs both: read the text and play the recording. You set that per manifestation.',
  Read: 'This one needs you to read the text. You set that per manifestation.',
  Listen: 'This one needs you to play the recording to the end. You set that per manifestation.',
};
const TO_FINISH: Record<Mode, string> = { Both: 'Read and listen to finish', Read: 'Read it to finish', Listen: 'Listen to finish' };

export default function ManifestSession() {
  const hi = useHeroInk();
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id?: string; slotId?: string; time?: string }>();
  const items = useManifest((s) => s.items);
  const marks = useManifest((s) => s.marks);
  const lit = useManifest((s) => s.lit);
  const pictures = useManifest((s) => s.pictures);
  const recordings = useManifest((s) => s.recordings);
  // The day the screen opened on. Finishing at 00:03 still counts for the session that began at 23:58.
  const [today] = useState(() => dayKey());

  const asked = params.id ? items.find((x) => x.id === params.id && x.deletedAt === null && x.cameTrueAt === null) : undefined;
  const pending = nextPending(items, marks, today);
  const m = params.id ? asked : pending?.m ?? sessionsOf(items, today)[0]?.m;

  let slot: Slot | undefined;
  let stale = false;
  if (m) {
    const slots = [...m.slots].sort((a, b) => a.minutes - b.minutes);
    const byId = params.slotId ? slots.find((s) => s.id === params.slotId) : undefined;
    const byTime = params.time ? slots.find((s) => String(s.minutes) === params.time) : undefined;
    slot = byId ?? byTime;
    if (!slot) {
      stale = !!(params.slotId || params.time);
      slot = (pending && pending.m.id === m.id ? pending.slot : undefined) ?? slots.find((s) => !markOf(marks, today, s.id).done) ?? slots[slots.length - 1];
    }
  }

  const mk = slot ? markOf(marks, today, slot.id) : markOf(marks, today, '');
  const rec = m?.recordingId ? recordings.find((r) => r.id === m.recordingId && r.deletedAt === null) : undefined;
  const needsAudio = m ? m.mode !== 'Read' : false;
  const heardRef = useRef(false);
  const doneRef = useRef(false);

  const play = usePlayback({ media: rec?.media ?? null, sample: rec?.source === 'sample', secs: rec?.secs ?? 0, title: m?.title ?? '' });
  const [sampleHeard, setSampleHeard] = useState(false);

  const itemId = m?.id;
  const slotId = slot?.id;
  useEffect(() => {
    if (!itemId || !slotId || !play.heard || heardRef.current || mk.heard) return;
    heardRef.current = true;
    useManifest.getState().setMark(today, itemId, slotId, { heard: true });
  }, [play.heard, itemId, slotId, today, mk.heard]);

  const strip = useMemo(() => {
    if (!m) return [];
    const all = pictures.filter((p) => p.deletedAt === null);
    return [...all.filter((p) => p.manifestationIds.includes(m.id)), ...all.filter((p) => !p.manifestationIds.includes(m.id))].slice(0, 3);
  }, [m, pictures]);

  if (!m || !slot) {
    if (params.id) return <Screen header={<Header title="That one is gone" back={{ label: 'Manifest it', to: 'Manifest' }} />}><NotHere to="Manifest" /></Screen>;
    return (
      <Screen header={<Header title="Nothing to do" sub="Write a manifestation first" back={{ label: 'Close', to: 'Manifest' }} />}>
        <Note>Your sessions show up here at their reminder times. Nothing to do till then.</Note>
      </Screen>
    );
  }

  const sample = rec?.source === 'sample';
  const recMissing = needsAudio && (!rec || (!sample && (rec.missing || !rec.media || play.phase === 'missing')));
  const heard = mk.heard || sampleHeard;
  const ok = !recMissing && modeMet(m.mode, { read: mk.read, heard });
  const slots = [...m.slots].sort((a, b) => a.minutes - b.minutes);
  const left = sessionsOf(items, today).filter((s) => !markOf(marks, today, s.slot.id).done).length;
  const streak = streakOf(lit, today);
  const time = formatTime(slot.minutes);

  const doneLabel = mk.done
    ? lit.includes(today) ? `Done. Flame lit. ${plural(streak, 'day')}` : `Done. ${left} more today for the flame`
    : ok ? `Mark ${time} done` : recMissing ? 'Recording missing' : TO_FINISH[m.mode];
  const doneBg = mk.done ? '#ff6a13' : ok ? c.ink : c.fill;
  const doneCol = mk.done ? '#ffffff' : ok ? c.onink : c.sub;
  const hint = mk.done ? 'Already done' : ok ? '' : recMissing ? 'Record again or change the mode to finish' : TO_FINISH[m.mode];

  const finish = () => {
    if (doneRef.current || mk.done || !ok) return;
    doneRef.current = true;
    const lights = useManifest.getState().complete(today, m.id, slot.id);
    if (lights) haptic.success(); else haptic.tap();
    const after = sessionsOf(useManifest.getState().items, today).filter((s) => !markOf(useManifest.getState().marks, today, s.slot.id).done).length;
    undoable(lights ? `Flame lit. ${plural(streakOf(useManifest.getState().lit, today), 'day')}` : `Done. ${after} more today for the flame`, {
      undo: () => { doneRef.current = false; useManifest.getState().undoComplete(today, slot.id); },
      commit: () => undefined,
    });
  };

  const recText = play.playing
    ? `${clockOf(play.time)} of ${clockOf(play.duration)}`
    : `${rec?.label ?? 'Your voice'}, ${clockOf(play.duration || rec?.secs || 0)}`;
  const recPct = heard ? 100 : play.duration ? (play.time / play.duration) * 100 : 0;

  return (
    <Screen gap={12}
      header={<Header title={m.title.length > 60 ? 'Manifest time' : m.title} sub={`${time} session. ${slots.findIndex((s) => s.id === slot.id) + 1} of ${slots.length} today`} back={{ label: 'Close', to: 'Manifest' }} />}
      footer={(
        <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
          <Pressable disabled={!ok || mk.done} accessibilityRole="button" accessibilityLabel={doneLabel} accessibilityHint={hint || undefined} accessibilityState={{ disabled: !ok || mk.done }}
            onPress={finish} style={{ minHeight: 56, borderRadius: 28, backgroundColor: doneBg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
            <T w={700} color={doneCol} center>{doneLabel}</T>
          </Pressable>
          {mk.done ? <Btn kind="s" label="Back to Manifest" onPress={() => go('Manifest')} /> : <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }}>{NEEDS[m.mode]}</T>}
        </View>
      )}>
      {stale ? <Card padH={16} padV={12}><T accessibilityRole="alert">That time was changed. Showing the next one</T></Card> : null}

      {strip.length ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {strip.map((p) => (
            <Pressable key={p.id} onPress={() => go('VisionBoard', { for: m.id })} accessibilityRole="button" accessibilityLabel={`${p.title}, open vision board`}
              style={{ flex: 1, minHeight: 92, borderRadius: 16, backgroundColor: p.bg, overflow: 'hidden' }}>
              <PictureFill p={p} art={84} />
            </Pressable>
          ))}
          {Array.from({ length: 3 - strip.length }).map((_, i) => <View key={`e${i}`} style={{ flex: 1 }} />)}
        </View>
      ) : null}

      <View>
      <Glow seed={m.id} lit={mk.done} style={{ position: 'absolute', left: -10, right: -10, top: -26, bottom: -26 }} />
      <Hero bg={HERO.sky} pad={20}>
        <T size={15} lh={20} style={{ marginBottom: 8 }}>Say it slowly. Feel it.</T>
        <T size={28} lh={34} w={800} title em={-0.02} accessibilityRole="header" style={{ marginBottom: m.mode !== 'Listen' ? 14 : 0 }}>{statementOf(m.text)}</T>
        {m.mode !== 'Listen' ? (
          <Pressable onPress={() => { if (mk.done) return; haptic.select(); useManifest.getState().setMark(today, m.id, slot.id, { read: !mk.read }); }}
            accessibilityRole="switch" accessibilityLabel="I read it" accessibilityState={{ checked: mk.read, disabled: mk.done }}
            style={{ minHeight: 48, borderRadius: 24, backgroundColor: mk.read ? hi.ink : hi.chip, alignItems: 'center', justifyContent: 'center' }}>
            <T w={600} color={mk.read ? hi.on : hi.ink}>{mk.read ? 'Read it' : 'I read it'}</T>
          </Pressable>
        ) : null}
      </Hero>
      </View>

      {needsAudio ? (
        recMissing ? (
          <Card padH={16} padV={14}>
            <T w={600}>Recording missing</T>
            <T size={14} lh={19} color="sub" style={{ marginBottom: 10 }}>Done stays off until you record again or change how you do this one.</T>
            <Btn kind="s" label="Record again" onPress={() => go('ManifestAdd', { id: m.id })} />
          </Card>
        ) : (
          <Card padH={16} padV={14}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {sample ? (
                <Pressable onPress={() => setSampleHeard(true)} accessibilityRole="button" accessibilityLabel="Mark sample recording as heard"
                  style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Glyph kind={heard ? 'done' : 'play'} size={20} color={c.onink} />
                </Pressable>
              ) : (
                <Pressable onPress={play.toggle} accessibilityRole="button" accessibilityLabel={play.playing ? 'Pause recording' : 'Play recording'} accessibilityState={{ busy: play.phase === 'loading' }}
                  style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                  <Glyph kind={play.playing ? 'pause' : 'play'} size={20} color={c.onink} />
                </Pressable>
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w={600}>Your recording</T>
                <T size={14} lh={19} color="sub" style={{ marginBottom: 8 }}>{sample ? 'Sample, no sound' : recText}</T>
                <Track pct={recPct} color={c.tint} />
                {heard ? <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>Heard</T> : null}
                {play.interrupted ? <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>Paused. Tap play when you are ready.</T> : null}
                {play.phase === 'error' ? <Btn kind="s" label="Try again" onPress={play.retry} style={{ marginTop: 8 }} /> : null}
              </View>
            </View>
          </Card>
        )
      ) : null}
    </Screen>
  );
}
