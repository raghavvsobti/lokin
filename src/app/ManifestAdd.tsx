import { RecordingPresets, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { ART } from '@/features/manifest/art';
import {
  MAX_SLOTS, MAX_STATEMENT, MAX_TITLE, MODES, bodyOf, clockOf, countsFromFor, defaultTime, hasPassedSlot, partOfDay, statementOf, suggestTime, titleFrom,
  type Manifestation, type Mode, type Recording, type Slot,
} from '@/features/manifest/logic';
import { NotHere } from '@/features/manifest/parts';
import { useManifest } from '@/features/manifest/store';
import { audio, type RecordingResult } from '@/features/zen/audio';
import { Glyph } from '@/features/zen/parts';
import { usePlayback } from '@/features/zen/playback';
import { formatTime } from '@/lib/format';
import { newId } from '@/lib/id';
import { commitDraft, discardDraft, hasRoomToRecord, importUri, pickAudio, removeMedia, type MediaFail, type MediaRef } from '@/lib/media';
import { requestNotifyPermission, useNotifyStatus } from '@/lib/notify';
import { create, touch } from '@/lib/record';
import { back, go } from '@/lib/routes';
import { dayKey, minOf, now } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Art, Btn, Card, ConfirmSheet, Field, Header, Hero, NavBtn, Nudge, Pills, refuse, Screen, T, TimeField, Toggles, type NudgeRef } from '@/ui';

/** Artboard: design/screens/ManifestAdd.dc.html (also edits when opened with an id) */

const MAX_REC_MS = 10 * 60 * 1000;
const MAX_IMPORT_SECS = 60 * 60;

/** The recording the form holds: a file in the draft area, or the saved one. */
type Draft = { ref: MediaRef; secs: number; label: string; source: 'recorded' | 'imported'; fresh: boolean };

const pickFail = (r: MediaFail): string =>
  r === 'too-big' ? 'That file is too long for a manifestation. Pick one under 60 minutes'
    : r === 'no-space' ? 'Not enough space'
      : r === 'unsupported' ? 'Cannot play this file. Try an mp3, m4a or wav'
        : 'Could not read that file. Try again';

function SmallBtn({ label, onPress, disabled, hint }: { label: string; onPress: () => void; disabled?: boolean; hint?: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={hint ?? label}
      style={({ pressed }) => ({ flex: 1, minHeight: 44, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.7 : 1 })}>
      <T size={14} lh={18} w={600} center>{label}</T>
    </Pressable>
  );
}

export default function ManifestAdd() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const items = useManifest((s) => s.items);
  const pictures = useManifest((s) => s.pictures);
  const recordings = useManifest((s) => s.recordings);
  const existing = params.id ? items.find((x) => x.id === params.id && x.deletedAt === null) : undefined;
  const status = useNotifyStatus();

  const [id] = useState(() => existing?.id ?? newId());
  const draftId = `manifest-${id}`;
  const opened = useRef(now()).current;
  const savedRec = existing?.recordingId ? recordings.find((r) => r.id === existing.recordingId && r.media) : undefined;
  const initial = useRef({
    body: existing ? bodyOf(existing.text) : '',
    mode: (existing?.mode ?? 'Read') as Mode,
    slots: existing?.slots ?? ([{ id: newId(), minutes: defaultTime(minOf(now())) }] as Slot[]),
    title: existing?.titleLocked ? existing.title : '',
  }).current;

  const [body, setBody] = useState(initial.body);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [slots, setSlots] = useState<Slot[]>(initial.slots);
  const [title, setTitle] = useState(initial.title);
  const [more, setMore] = useState(!!initial.title);
  const [countToday, setCountToday] = useState(false);
  const [rec, setRec] = useState<Draft | null>(savedRec?.media ? { ref: savedRec.media, secs: savedRec.secs, label: savedRec.label, source: savedRec.source === 'imported' ? 'imported' : 'recorded', fresh: false } : null);
  // What Save is missing and which block it belongs to, so the red line sits under that block.
  const [fault, setFault] = useState<{ at: 'body' | 'rec' | 'times'; text: string } | null>(null);
  const setError = (text: string) => setFault(text ? { at: 'times', text } : null);
  const bodyBox = useRef<NudgeRef>(null);
  const recBox = useRef<NudgeRef>(null);
  const timesBox = useRef<NudgeRef>(null);
  const boxes = { body: bodyBox, rec: recBox, times: timesBox };
  const refuseAt = (at: 'body' | 'rec' | 'times', text: string) => { setFault({ at, text }); refuse(boxes[at]); };
  const line = (at: 'body' | 'rec' | 'times') => (fault?.at === at ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }} accessibilityLiveRegion="polite" accessibilityRole="alert">{fault.text}</T> : null);
  const [recNote, setRecNote] = useState('');
  const [mic, setMic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<'discard' | 'replace' | null>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rs = useAudioRecorderState(recorder);
  const recording = rs.isRecording;
  const preview = usePlayback({ media: rec?.ref ?? null, secs: rec?.secs ?? 0, title: 'Preview' });
  const recSecs = Math.floor(rs.durationMillis / 1000);

  const changed = body !== initial.body || mode !== initial.mode || title !== initial.title || slots.length !== initial.slots.length
    || slots.some((s, i) => s.minutes !== initial.slots[i]?.minutes) || (rec?.fresh ?? false) || (!!savedRec && !rec);
  const linked = pictures.filter((p) => p.deletedAt === null && p.manifestationIds.includes(id));
  const nowMin = minOf(now());
  const late = !existing && hasPassedSlot(slots, nowMin);

  const keepRecording = async (r: RecordingResult) => {
    if (!r.uri) { setRecNote('Could not save the recording'); return; }
    const res = await importUri(r.uri, { feature: 'manifest', kind: 'audio', draftId });
    if (res.ok) setRec({ ref: res.value, secs: Math.max(1, r.secs), label: 'Your voice', source: 'recorded', fresh: true });
    else setRecNote(res.reason === 'no-space' ? 'Not enough space to record' : 'Could not save the recording');
  };

  // A call or another app cutting the recording short keeps what was recorded.
  useEffect(() => audio().onRecordingInterrupted((r) => { setRecNote('Recording stopped. The part you recorded is kept.'); void keepRecording(r); }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []);
  useEffect(() => () => { void audio().stopRecording(); }, []);
  // A recording that was missing is no longer missing once one exists or the take has stopped.
  useEffect(() => { setFault((f) => (f?.at === 'rec' ? null : f)); }, [rec, recording]);

  const stopRecording = async (note = '') => {
    const r = await audio().stopRecording();
    if (note) setRecNote(note);
    if (r) await keepRecording(r);
  };

  useEffect(() => {
    if (recording && rs.durationMillis >= MAX_REC_MS) void stopRecording('Stopped at 10 minutes.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recording, rs.durationMillis]);

  const beginRecording = async () => {
    setRecNote('');
    setMic(false);
    setError('');
    if (!(await hasRoomToRecord())) { setRecNote('Not enough space to record'); return; }
    const res = await audio().startRecording(recorder);
    if (res.ok) return;
    if (res.reason === 'failed') setRecNote('Could not record. Try again, or pick a file instead.');
    else setMic(true);
  };

  const toggleRecord = () => {
    if (recording) { void stopRecording(); return; }
    if (rec) { setConfirm('replace'); return; }
    void beginRecording();
  };

  const pickFile = async () => {
    setRecNote('');
    setBusy(true);
    const res = await pickAudio({ feature: 'manifest', draftId });
    if (!res.ok) {
      setBusy(false);
      if (res.reason !== 'cancelled') setRecNote(pickFail(res.reason));
      return;
    }
    const secs = Math.round(await audio().getDuration(uriFor(res.value)));
    setBusy(false);
    if (secs <= 0) { await removeMedia(res.value); setRecNote(pickFail('unsupported')); return; }
    if (secs > MAX_IMPORT_SECS || res.value.bytes > 100 * 1024 * 1024) { await removeMedia(res.value); setRecNote(pickFail('too-big')); return; }
    setRec({ ref: res.value, secs, label: (res.value.name ?? 'Your recording').replace(/\.[^.]+$/, ''), source: 'imported', fresh: true });
  };

  const setTime = (i: number, minutes: number) => {
    if (slots.some((s, j) => j !== i && s.minutes === minutes)) { setError(`You already have ${formatTime(minutes)}`); return; }
    setError('');
    setSlots((l) => l.map((s, j) => (j === i ? { ...s, minutes } : s)));
  };

  const addTime = () => {
    if (slots.length >= MAX_SLOTS) return;
    setError('');
    setSlots((l) => [...l, { id: newId(), minutes: suggestTime(l.map((s) => s.minutes), nowMin) }]);
  };

  const discard = async () => {
    await audio().stopRecording();
    await discardDraft(draftId);
    // Pictures added on the vision board for this unsaved item go with it.
    const fresh = useManifest.getState().pictures.filter((p) => !existing && p.manifestationIds.includes(id) && p.createdAt >= opened);
    for (const p of fresh) {
      useManifest.getState().finalizePicture(p.id);
      if (p.media) await removeMedia(p.media);
    }
    back('Manifest');
  };

  const onSave = async () => {
    const text = body.replace(/\s+/g, ' ').trim();
    if (recording) { refuseAt('rec', 'Stop the recording first.'); return; }
    if (!text) { refuseAt('body', 'Write what you are manifesting.'); return; }
    if (slots.length === 0) { refuseAt('times', 'Add at least one time.'); return; }
    if (mode !== 'Read' && !rec) { refuseAt('rec', `${mode === 'Both' ? 'Both' : 'Listen'} needs a recording. Record one or pick a file.`); return; }
    setBusy(true);
    const store = useManifest.getState();
    const statement = statementOf(text);
    const sorted = [...slots].sort((a, b) => a.minutes - b.minutes);
    const manual = title.trim().slice(0, MAX_TITLE);

    let recordingId: string | null = existing?.recordingId ?? null;
    let oldRecording: Recording | undefined;
    if (rec?.fresh) {
      const moved = (await commitDraft(draftId))[rec.ref.id] ?? rec.ref;
      oldRecording = existing?.recordingId ? recordings.find((r) => r.id === existing.recordingId) : undefined;
      const row = create<Recording>({ manifestationId: id, media: moved, legacyUri: null, missing: false, secs: rec.secs, source: rec.source, label: rec.label });
      store.upsertRecording(row);
      recordingId = row.id;
    } else if (!rec && savedRec) {
      oldRecording = savedRec;
      recordingId = null;
    }

    const derived = titleFrom(bodyOf(statement));
    const fields = {
      title: manual || (existing && !existing.titleLocked && existing.text === statement ? existing.title : derived), titleLocked: !!manual, text: statement, mode, slots: sorted,
      recordingId, goalId: existing?.goalId ?? null,
    };
    const item: Manifestation = existing
      ? touch(existing, fields)
      : create<Manifestation>({ id, ...fields, since: dayKey(), countsFrom: countsFromFor(sorted, nowMin, dayKey(), countToday), pausedAt: null, cameTrueAt: null });
    store.upsertItem(item);

    if (oldRecording && oldRecording.id !== recordingId) {
      store.dropRecording(oldRecording.id);
      if (oldRecording.media) await removeMedia(oldRecording.media);
    }
    setBusy(false);
    back('Manifest');
    // Ask once, after the save, so the question has a reason. The engine schedules from the store.
    if (status.permission === 'undetermined') void requestNotifyPermission();
  };

  if (params.id && !existing) {
    return <Screen header={<Header title="Edit manifestation" back={{ label: 'Manifest it', to: 'Manifest' }} />}><NotHere to="Manifest" /></Screen>;
  }

  const placeholder = 'calm and ready for what I want';
  const recLine = recording
    ? `Recording ${clockOf(recSecs)}`
    : rec ? `${rec.label}, ${clockOf(rec.secs)}` : 'No recording yet';
  const cover = ART.shoe;
  const hasPic = linked.length > 0;

  return (
    <Screen gap={12}
      header={<Header title={existing ? 'Edit manifestation' : 'New manifestation'} sub="Write it as if it is already true" back={{ label: 'Cancel', to: 'Manifest' }}
        onBack={() => (changed || recording ? setConfirm('discard') : void discard())} right={<NavBtn label="Save" onPress={() => void onSave()} />} />}>
      <Nudge ref={bodyBox}><Hero bg={HERO.sky} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>I am</T>
        <Field value={body} onChangeText={(s) => { setBody(s.slice(0, MAX_STATEMENT)); setError(''); }} placeholder={placeholder} size={22} lh={32} multiline maxLength={MAX_STATEMENT}
          accessibilityLabel="I am" style={{ minHeight: 64 }} />
        <T size={14} lh={19} color="sub" style={{ marginTop: 6, textAlign: 'right' }}>{`${body.length}/${MAX_STATEMENT}`}</T>
      </Hero></Nudge>
      {line('body')}

      <Nudge ref={recBox}><View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => go('VisionBoard', { for: id })} accessibilityRole="link" accessibilityLabel={`Vision board, ${linked.length === 1 ? '1 picture' : `${linked.length} pictures`}`}
          style={{ flex: 1, minHeight: 92, borderRadius: 16, backgroundColor: '#e2f0e8', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 8 }}>
          {hasPic ? null : <Art xml={cover} size={44} />}
          <T size={14} lh={19} w={600} color="#17140f" style={{ flexShrink: 1 }}>{`Vision board\n${linked.length === 1 ? '1 picture' : `${linked.length} pictures`}`}</T>
        </Pressable>
        <View style={{ flex: 1, minHeight: 92, borderRadius: 16, backgroundColor: c.card, padding: 10, justifyContent: 'center', gap: 6 }}>
          <T size={14} lh={19} w={600} accessibilityLabel={recording ? `Recording, ${clockOf(recSecs)} so far` : recLine}>{recLine}</T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <SmallBtn label={recording ? 'Stop' : 'Record'} hint={recording ? `Stop recording, ${clockOf(recSecs)} so far` : 'Start recording'} onPress={toggleRecord} />
            <SmallBtn label="File" onPress={() => void pickFile()} disabled={recording || busy} hint="Pick an audio file" />
          </View>
        </View>
      </View></Nudge>
      {line('rec')}

      {rec && !recording ? (
        <Card padH={16} padV={10}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={preview.toggle} accessibilityRole="button" accessibilityLabel={preview.playing ? 'Pause preview' : 'Play preview'}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Glyph kind={preview.playing ? 'pause' : 'play'} size={16} color={c.onink} />
            </Pressable>
            <T size={14} lh={19} color="sub" style={{ flex: 1 }}>{rec.fresh ? 'Preview. It is kept when you save.' : 'Your saved recording.'}</T>
            <SmallBtn label="Remove" hint="Remove the recording" onPress={() => setRec(null)} />
          </View>
        </Card>
      ) : null}
      {mic ? (
        <Card padH={16} padV={12}>
          <T accessibilityRole="alert">Microphone is off. Turn it on in Settings</T>
          <Btn kind="s" label="Open settings" style={{ marginTop: 10 }} onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}
      {recNote ? <T size={14} lh={19} color="sub" style={{ marginHorizontal: 4 }} accessibilityRole="alert">{recNote}</T> : null}

      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>Each time, I will</T>
        <Pills options={MODES} value={mode} onChange={(v) => { setMode(v); setError(''); }} />
      </Card>

      <Nudge ref={timesBox}><View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, paddingHorizontal: 4 }}>
          <T size={15} lh={20} color="sub">Remind me at</T>
          <T size={14} lh={19} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{`${slots.length} a day. All needed for the flame`}</T>
        </View>
        {slots.map((s, i) => (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <TimeField label={`Time ${i + 1}, ${partOfDay(s.minutes).toLowerCase()}`} value={s.minutes} onChange={(m) => setTime(i, m)} />
            </View>
            <Pressable onPress={() => { setSlots((l) => l.filter((x) => x.id !== s.id)); setError(''); }} accessibilityRole="button" accessibilityLabel={`Remove ${formatTime(s.minutes)}`}
              style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
              <T size={15} color="sub">Remove</T>
            </Pressable>
          </View>
        ))}
        <Pressable onPress={addTime} disabled={slots.length >= MAX_SLOTS} accessibilityRole="button" accessibilityLabel="Add a time"
          style={{ minHeight: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: slots.length >= MAX_SLOTS ? 0.45 : 1 }}>
          <T w={600}>Add a time</T>
        </Pressable>
      </View></Nudge>
      {line('times')}

      {late ? (
        <Toggles rows={[{ title: 'Count today too', sub: 'Some of today’s times have passed. Off starts the flame tomorrow.', on: countToday, onChange: setCountToday }]} />
      ) : null}

      <Pressable onPress={() => setMore((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: more }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }}>
        <T color="sub">{more ? 'Hide short name' : 'More'}</T>
      </Pressable>
      {more ? (
        <Card padH={16} padV={14}>
          <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Short name</T>
          <Field value={title} onChangeText={(s) => setTitle(s.slice(0, MAX_TITLE))} placeholder={titleFrom(body) || 'Shown in lists'} maxLength={MAX_TITLE} accessibilityLabel="Short name" />
        </Card>
      ) : null}

      <ConfirmSheet open={confirm === 'discard'} title="Discard this manifestation?" confirmLabel="Discard" cancelLabel="Keep editing" danger
        onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); void discard(); }} />
      <ConfirmSheet open={confirm === 'replace'} title="Replace your recording?" body="The old one stays until you save." confirmLabel="Replace" cancelLabel="Keep it"
        onCancel={() => setConfirm(null)} onConfirm={() => { setConfirm(null); void beginRecording(); }} />
    </Screen>
  );
}

import { uriOf as uriFor } from '@/lib/media';
