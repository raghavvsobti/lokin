import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { clock } from '@/features/manifest/time';
import { useAudioLength } from '@/features/zen/playback';
import { KINDS, sizeLabel, STREAK_SECS, useZen, type Kind, type ZenFile } from '@/features/zen/store';
import { back } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Card, Field, Group, Header, Icon, NavBtn, Pills, Screen, T } from '@/ui';

/** Artboard: design/screens/MeditateAdd.dc.html (also edits when opened with an id) */

function Note() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#1d1d1f" strokeWidth={2} strokeLinecap="round">
      <Path d="M9 18V5l11-2v13" />
      <Circle cx={6} cy={18} r={3} />
      <Circle cx={17} cy={16} r={3} />
    </Svg>
  );
}

/** 'morning-calm.mp3' -> 'Morning calm' */
const nameFromFile = (f: string) => {
  const s = f.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default function MeditateAdd() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useZen((s) => s.sessions.find((x) => x.id === id));
  const reminder = useZen((s) => s.reminder);
  const save = useZen((s) => s.save);

  const [file, setFile] = useState<ZenFile | null>(existing?.file ?? null);
  const [secs, setSecs] = useState(existing?.secs ?? 0);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<Kind>(existing?.kind ?? 'Morning');
  const [fade, setFade] = useState(existing?.fade ?? true);
  const [error, setError] = useState('');

  const len = useAudioLength(file?.uri ?? null);
  useEffect(() => { if (len > 0) setSecs(Math.round(len)); }, [len]);

  async function pick() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    setFile({ uri: a.uri, name: a.name, size: a.size ?? 0, place: 'On your phone' });
    setSecs(0);
    setError('');
    if (!name.trim()) setName(nameFromFile(a.name));
  }

  function onSave() {
    if (!file) { setError('Pick an audio file from your phone first.'); return; }
    if (!name.trim()) { setError('Give the session a name.'); return; }
    save({ id: existing?.id, name: name.trim(), kind, fade, secs: secs || existing?.secs || 60, file });
    back('Meditate');
  }

  const meta = file ? [secs ? clock(secs) : 'Reading length', sizeLabel(file.size), file.place].filter(Boolean).join('. ') : 'Audio stays on your phone';

  return (
    <Screen gap={12} header={<Header title={existing ? 'Edit session' : 'Add a session'} back={{ label: 'Cancel', to: 'Meditate' }} right={<NavBtn label="Save" onPress={onSave} />} />}>
      <Card padH={16} padV={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 52, height: 52, borderRadius: 14, backgroundColor: HERO.lav, alignItems: 'center', justifyContent: 'center' }}><Note /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T w={600}>{file ? file.name : 'No audio picked'}</T>
            <T size={14} lh={19} color="sub">{meta}</T>
          </View>
          <Btn kind="s" label={file ? 'Change' : 'Pick'} onPress={pick} />
        </View>
      </Card>

      <Card padH={20} padV={16}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Name</T>
        <Field value={name} onChangeText={(s) => { setName(s); setError(''); }} placeholder="Morning calm" size={22} lh={32} accessibilityLabel="Name" />
      </Card>

      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>Type</T>
        <Pills options={KINDS} value={kind} onChange={setKind} />
      </Card>

      <Group rows={[
        { title: 'Counts for streak after', trail: `${STREAK_SECS / 60} min` },
        { title: 'Fade in and out', trail: fade ? 'On' : 'Off', onPress: () => setFade((v) => !v) },
        { lead: <Icon name="bell" size={22} />, title: 'Remind me', trail: `Daily, ${reminder}`, to: 'AlarmEdit' },
      ]} />

      {error ? <T size={13} lh={18} color="danger" style={{ marginHorizontal: 4 }}>{error}</T> : null}
      <T size={13} lh={18} color="sub" style={{ marginTop: -4, marginHorizontal: 4 }}>The audio stays on your phone. lokin plays it from there and never uploads it.</T>
    </Screen>
  );
}
