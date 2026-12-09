import * as DocumentPicker from 'expo-document-picker';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { ART } from '@/features/manifest/art';
import { scheduleManifestation } from '@/features/manifest/schedule';
import { MODES, titleFrom, useManifest, type Mode, type Recording } from '@/features/manifest/store';
import { clock, dayKey, fromMinutes, minutesOf, sortTimes } from '@/features/manifest/time';
import { useAudioLength } from '@/features/zen/playback';
import { askPermission } from '@/lib/notify';
import { back, go } from '@/lib/routes';
import { uid } from '@/lib/store';
import { HERO, useTheme } from '@/theme';
import { Art, Card, Field, Header, Hero, Icon, NavBtn, Pills, Screen, T } from '@/ui';

/** Artboard: design/screens/ManifestAdd.dc.html (also edits when opened with an id) */

const SUGGEST = ['4:00 pm', '8:00 am', '7:00 pm', '9:00 am', '12:00 pm', '6:00 pm'];

function SmallBtn({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={4}
      style={({ pressed }) => ({ flex: 1, minHeight: 36, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={14} lh={18} w={600} center>{label}</T>
    </Pressable>
  );
}

function Step({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: 1, minHeight: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={15} w={600}>{label}</T>
    </Pressable>
  );
}

export default function ManifestAdd() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const items = useManifest((s) => s.items);
  const pictures = useManifest((s) => s.pictures);
  const save = useManifest((s) => s.save);
  const setNotifs = useManifest((s) => s.setNotifs);
  const existing = items.find((x) => x.id === params.id);

  const [id] = useState(() => existing?.id ?? uid());
  const [body, setBody] = useState(() => (existing ? existing.text.replace(/^I am\s+/i, '') : ''));
  const [mode, setMode] = useState<Mode>(existing?.mode ?? 'Both');
  const [times, setTimes] = useState<string[]>(existing?.times ?? ['6:30 am', '1:00 pm', '10:00 pm']);
  const [rec, setRec] = useState<Recording | null>(existing?.recording ?? null);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState('');

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rs = useAudioRecorderState(recorder);
  const fileLen = useAudioLength(rec && !rec.secs ? rec.uri : null);
  useEffect(() => {
    if (fileLen > 0) setRec((r) => (r && !r.secs ? { ...r, secs: Math.round(fileLen) } : r));
  }, [fileLen]);

  const linked = pictures.filter((p) => p.for.includes(id));
  const cover = linked[0]?.art ?? 'shoe';

  async function toggleRecord() {
    try {
      if (rs.isRecording) {
        await recorder.stop();
        const secs = Math.round(rs.durationMillis / 1000);
        if (recorder.uri) setRec({ uri: recorder.uri, name: `my-voice-${dayKey()}.m4a`, secs });
        if (Platform.OS !== 'web') await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        return;
      }
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Microphone is off', 'Allow the microphone for lokin to record your voice.');
        return;
      }
      if (Platform.OS !== 'web') await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert('Could not record', 'Try again, or pick a file instead.');
    }
  }

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    setRec({ uri: a.uri, name: a.name, secs: 0 });
  }

  function addTime() {
    const used = new Set(times);
    const next = SUGGEST.find((t) => !used.has(t)) ?? fromMinutes((times.length ? minutesOf(sortTimes(times)[times.length - 1]) : 480) + 60);
    setTimes([...times, next]);
    setEditing(times.length);
  }

  function shift(i: number, by: number) {
    setTimes((ts) => ts.map((t, j) => (j === i ? fromMinutes(minutesOf(t) + by) : t)));
  }

  async function onSave() {
    const text = body.trim();
    if (!text) { setError('Write what you are manifesting.'); return; }
    if (mode !== 'Read' && !rec) { setError(`${mode === 'Both' ? 'Both' : 'Listen'} needs a recording. Record one or pick a file.`); return; }
    if (rs.isRecording) { setError('Stop the recording first.'); return; }
    const unique = sortTimes([...new Set(times)]);
    const statement = `I am ${text.replace(/^I am\s+/i, '')}`;
    const m = {
      id,
      title: existing && existing.text === statement ? existing.title : titleFrom(text.replace(/^I am\s+/i, '')),
      text: statement,
      mode,
      times: unique,
      recording: rec,
      since: existing?.since ?? dayKey(),
      notifs: existing?.notifs ?? [],
      scheduled: false,
    };
    save(m);
    back('Manifest');
    if (Platform.OS !== 'web') {
      try { await askPermission(); } catch { /* asked again on the next save */ }
    }
    const ids = await scheduleManifestation(m);
    setNotifs(id, ids);
  }

  return (
    <Screen gap={12} header={<Header title={existing ? 'Edit manifestation' : 'New manifestation'} sub="Write it as if it is already true" back={{ label: 'Cancel', to: 'Manifest' }} right={<NavBtn label="Save" onPress={onSave} />} />}>
      <Hero bg={HERO.lav} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>I am</T>
        <Field value={body} onChangeText={(s) => { setBody(s); setError(''); }} placeholder="strong, calm and ready for my 10 km run." size={22} lh={32} multiline accessibilityLabel="I am" style={{ minHeight: 64 }} />
      </Hero>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => go('VisionBoard', { for: id })} accessibilityRole="link" accessibilityLabel={`Vision board, ${linked.length} pictures`}
          style={{ flex: 1, height: 92, borderRadius: 16, backgroundColor: '#e2f0e8', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Art xml={ART[cover]} size={56} />
          <T size={14} lh={19} w={600} color="#1d1d1f">{`Vision board\n${linked.length} pictures`}</T>
        </Pressable>
        <View style={{ flex: 1, height: 92, borderRadius: 16, backgroundColor: c.card, padding: 10, justifyContent: 'center', gap: 6 }}>
          <T size={14} lh={19} w={600}>
            {rs.isRecording ? `Recording ${clock(rs.durationMillis / 1000)}` : rec ? `${rec.name}, ${clock(rec.secs)}` : 'No recording yet'}
          </T>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <SmallBtn label={rs.isRecording ? 'Stop' : 'Record'} onPress={toggleRecord} />
            <SmallBtn label="File" onPress={pickFile} />
          </View>
        </View>
      </View>

      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>Each time, I will</T>
        <Pills options={MODES} value={mode} onChange={(v) => { setMode(v); setError(''); }} />
      </Card>

      <Card padH={16} padV={12}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 4 }}>
          <T size={15} lh={20} color="sub">Remind me at</T>
          <T size={14} lh={19} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{`${times.length} a day. All needed for the flame`}</T>
        </View>
        {times.map((t, i) => (
          <View key={`${i}-${t}`} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Icon name="bell" size={22} />
              <Pressable onPress={() => setEditing(editing === i ? null : i)} accessibilityRole="button" accessibilityLabel={`Change ${t}`} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
                <T>{t}</T>
              </Pressable>
              <Pressable onPress={() => { setTimes(times.filter((_, j) => j !== i)); setEditing(null); }} accessibilityRole="button" accessibilityLabel="Remove time"
                style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
                <T size={15} color="sub">Remove</T>
              </Pressable>
            </View>
            {editing === i ? (
              <View style={{ flexDirection: 'row', gap: 6, paddingBottom: 10 }}>
                <Step label="−1 h" onPress={() => shift(i, -60)} />
                <Step label="−15" onPress={() => shift(i, -15)} />
                <Step label="+15" onPress={() => shift(i, 15)} />
                <Step label="+1 h" onPress={() => shift(i, 60)} />
              </View>
            ) : null}
          </View>
        ))}
        <Pressable onPress={addTime} accessibilityRole="button" style={{ minHeight: 44, marginTop: 6, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
          <T w={600}>Add a time</T>
        </Pressable>
      </Card>

      {error ? <T size={13} lh={18} color="danger" style={{ marginHorizontal: 4 }}>{error}</T> : null}
    </Screen>
  );
}
