import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { clockOf } from '@/features/manifest/logic';
import { NotHere } from '@/features/manifest/parts';
import { audio } from '@/features/zen/audio';
import { fileError, goalFor, GOAL_MAX, GOAL_MIN, GOAL_STEP, KINDS, MAX_NAME, nameFromFile, reminderLine, sizeLabel, type Kind } from '@/features/zen/logic';
import { useZen } from '@/features/zen/store';
import { formatTime } from '@/lib/format';
import { commitDraft, discardDraft, mediaExists, pickAudio, removeMedia, uriOf, type MediaFail, type MediaRef } from '@/lib/media';
import { newId } from '@/lib/id';
import { back } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, Field, Group, Header, Icon, NavBtn, Pills, Screen, Sheet, T, TimeField, Toggles, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/MeditateAdd.dc.html (also edits when opened with an id) */

const GOALS = Array.from({ length: (GOAL_MAX - GOAL_MIN) / GOAL_STEP + 1 }, (_, i) => `${GOAL_MIN + i * GOAL_STEP} min`);

function Note() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#17140f" strokeWidth={2} strokeLinecap="round">
      <Path d="M9 18V5l11-2v13" />
      <Circle cx={6} cy={18} r={3} />
      <Circle cx={17} cy={16} r={3} />
    </Svg>
  );
}

const pickFail = (r: MediaFail): string =>
  r === 'no-space' ? 'Not enough space'
    : r === 'too-big' ? 'That file is too big for lokin'
      : r === 'unsupported' ? 'Cannot play this file. Try an mp3, m4a or wav'
        : 'Could not read that file. Try again';

export default function MeditateAdd() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const today = useDayKey();
  const sessions = useZen((s) => s.sessions);
  const existing = id ? sessions.find((x) => x.id === id && x.deletedAt === null) : undefined;
  const base = useZen((s) => s.baseGoalMin);
  const history = useZen((s) => s.goalHistory);
  const reminder = useZen((s) => s.reminderMin);
  const goal = goalFor(base, history, today);

  const [draftId] = useState(() => `zen-${newId()}`);
  const [fresh, setFresh] = useState<MediaRef | null>(null);
  const [origin, setOrigin] = useState(existing?.origin ?? '');
  const [secs, setSecs] = useState(existing?.secs ?? 0);
  const [reading, setReading] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<Kind>(existing?.kind ?? 'Morning');
  const [fade, setFade] = useState(existing?.fade ?? true);
  // The red line sits under the block at fault: `at` says which, `error` says what.
  const [error, setError] = useState('');
  const [at, setAt] = useState<'file' | 'name'>('file');
  const fileBox = useRef<NudgeRef>(null);
  const nameBox = useRef<NudgeRef>(null);
  const [missing, setMissing] = useState(!!existing?.missing);
  const [sheet, setSheet] = useState<null | 'goal' | 'reminder'>(null);
  const [confirm, setConfirm] = useState(false);
  const freshRef = useRef<MediaRef | null>(null);
  freshRef.current = fresh;

  const file = fresh ?? existing?.media ?? null;
  const changed = !!fresh || name !== (existing?.name ?? '') || kind !== (existing?.kind ?? 'Morning') || fade !== (existing?.fade ?? true);

  useEffect(() => {
    if (existing?.media) mediaExists(existing.media).then((ok) => { if (!ok) setMissing(true); }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => { if (freshRef.current) void discardDraft(draftId); }, [draftId]);

  const read = async (ref: MediaRef) => {
    setReading('busy');
    const len = Math.round(await audio().getDuration(uriOf(ref)));
    const bad = len > 0 ? fileError(len, ref.bytes) : null;
    if (len <= 0) { setReading('failed'); return; }
    if (bad) { await removeMedia(ref); setFresh(null); setReading('idle'); setAt('file'); setError(bad); return; }
    setSecs(len);
    setReading('idle');
  };

  const pick = async () => {
    setAt('file');
    setError('');
    const res = await pickAudio({ feature: 'zen', draftId });
    if (!res.ok) { if (res.reason !== 'cancelled') setError(pickFail(res.reason)); return; }
    if (fresh) await removeMedia(fresh);
    setFresh(res.value);
    setOrigin(res.value.name ?? '');
    setMissing(false);
    setSecs(0);
    if (!name.trim() && res.value.name) setName(nameFromFile(res.value.name));
    await read(res.value);
  };

  const duplicate = sessions.some((s) => s.deletedAt === null && s.id !== existing?.id && s.name.trim().toLowerCase() === name.trim().toLowerCase()) && name.trim() !== '';

  const onSave = async () => {
    // Save with something wrong: buzz, shake the block at fault and say what is wrong under it.
    const refuseWith = (where: typeof at, text: string) => { setAt(where); setError(text); refuse(where === 'file' ? fileBox : nameBox); };
    if (!file || missing) return refuseWith('file', missing ? 'File missing. Pick it again' : 'Pick an audio file from your phone first.');
    if (!name.trim()) return refuseWith('name', 'Give the session a name.');
    if (reading !== 'idle' || secs <= 0) return refuseWith('file', reading === 'failed' ? 'Cannot read the length. Retry or pick another file.' : 'Still reading the length.');
    const st = useZen.getState();
    let media = file;
    if (fresh) media = (await commitDraft(draftId))[fresh.id] ?? fresh;
    const fields = { name: name.trim().slice(0, MAX_NAME), kind, fade, secs, media, origin, bytes: media.bytes };
    if (existing) {
      const old = existing.media;
      st.editSession(existing.id, { ...fields, missing: false });
      if (fresh && old && old.id !== media.id) await removeMedia(old);
    } else {
      st.addSession(fields);
    }
    back('Meditate');
  };

  const cancel = () => {
    if (changed) { setConfirm(true); return; }
    back('Meditate');
  };

  if (id && !existing) {
    return <Screen header={<Header title="Edit session" back={{ label: 'Cancel', to: 'Meditate' }} />}><NotHere to="Meditate" /></Screen>;
  }

  const size = file ? sizeLabel(file.bytes) : '';
  const meta = missing ? 'File missing. Pick it again'
    : !file ? 'Audio stays on your phone'
      : reading === 'busy' ? 'Reading length'
        : reading === 'failed' ? 'Cannot read the length'
          : [secs ? clockOf(secs) : '', size].filter(Boolean).join('. ');

  const err = (k: typeof at) => (error && at === k ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</T> : null);

  return (
    <Screen gap={12} header={<Header title={existing ? 'Edit session' : 'Add a session'} back={{ label: 'Cancel', to: 'Meditate' }} onBack={cancel}
      right={<NavBtn label="Save" onPress={() => void onSave()} />} />}>
      <Nudge ref={fileBox} testID="file-box"><Card padH={16} padV={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: HERO.sky, alignItems: 'center', justifyContent: 'center' }}><Note /></View>
          <View accessible accessibilityLabel={`${file || existing ? (name.trim() || origin || 'Audio file') : 'No audio picked'}. ${meta}`} style={{ flex: 1, minWidth: 0 }}>
            <T w={600}>{file || existing ? (name.trim() || origin || 'Audio file') : 'No audio picked'}</T>
            <T size={14} lh={19} color={missing || reading === 'failed' ? 'danger' : 'sub'}>{meta}</T>
          </View>
          <Pressable onPress={() => void pick()} accessibilityRole="button" accessibilityLabel="Pick audio file"
            style={({ pressed }) => ({ minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
            <T w={600} lh={20} center>{file || existing ? 'Change' : 'Pick'}</T>
          </Pressable>
        </View>
        {reading === 'failed' && fresh ? <Btn kind="s" label="Retry" style={{ marginTop: 10 }} onPress={() => void read(fresh)} /> : null}
      </Card></Nudge>
      {err('file')}

      <Nudge ref={nameBox} testID="name-box"><Card padH={20} padV={16}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Name</T>
        <Field value={name} onChangeText={(s) => { setName(s.slice(0, MAX_NAME)); setError(''); }} placeholder="Morning calm" size={22} lh={32} accessibilityLabel="Name" maxLength={MAX_NAME} />
        {duplicate ? <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>You already have a session with this name</T> : null}
      </Card></Nudge>
      {err('name')}

      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>Type</T>
        <Pills wrap options={KINDS} value={kind} onChange={setKind} />
      </Card>

      <Toggles rows={[{ title: 'Fade in and out', on: fade, onChange: setFade }]} />

      <Group rows={[
        { title: 'Counts for streak after', trail: `${goal} min`, onPress: () => setSheet('goal') },
        { lead: <Icon name="bell" size={22} />, title: 'Remind me', trail: reminderLine(reminder, (m) => formatTime(m)), onPress: () => setSheet('reminder') },
      ]} />

      <T size={13} lh={18} color="sub" style={{ marginTop: -4, marginHorizontal: 4 }}>The audio is copied into lokin and stays on this phone. It is never uploaded.</T>

      <Sheet open={sheet === 'goal'} title="Daily goal" onClose={() => setSheet(null)}>
        <T size={15} lh={20} color="sub">A new goal starts tomorrow, so days you already lit stay lit.</T>
        <Pills options={GOALS} value={`${goal} min`} wrap onChange={(v) => { useZen.getState().setGoal(parseInt(v, 10)); setSheet(null); }} />
      </Sheet>
      <Sheet open={sheet === 'reminder'} title="Reminder" onClose={() => setSheet(null)}>
        <TimeField label="Reminder time" value={reminder} onChange={(m) => useZen.getState().setReminder(m)} placeholder="Pick a time" />
        {reminder !== null ? <Btn kind="s" label="Turn reminder off" onPress={() => { useZen.getState().setReminder(null); setSheet(null); }} /> : null}
        <Btn label="Done" onPress={() => setSheet(null)} />
      </Sheet>
      <ConfirmSheet open={confirm} title="Discard this session?" confirmLabel="Discard" cancelLabel="Keep editing" danger
        onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); void discardDraft(draftId); back('Meditate'); }} />
      <Btn label="Save session" onPress={() => void onSave()} />
    </Screen>
  );
}
