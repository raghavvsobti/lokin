import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image, View } from 'react-native';

import { go } from '@/lib/routes';
import { buzz, DAY, dayKey, longDate, startOfDay } from '@/features/cards/srs';
import { MOODS, promptFor, useJournal, type Mood } from '@/features/journal/store';
import { Btn, Card, Field, Group, Header, Icon, Screen, Section, Seg, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Journal.dc.html */

export default function Journal() {
  const key = dayKey();
  const entries = useJournal((s) => s.entries);
  const save = useJournal((s) => s.save);
  const today = entries[key];
  const prompt = today?.prompt ?? promptFor();
  const [text, setText] = useState(today?.text ?? '');
  const [mood, setMood] = useState<Mood>(today?.mood ?? 'Good');
  const [photo, setPhoto] = useState<string | undefined>(today?.photo);

  const yearAgo = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return entries[dayKey(d)]; })();
  const yesterday = entries[dayKey(startOfDay() - DAY)];

  const addPhoto = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  };

  const onSave = () => {
    save({ date: key, text: text.trim(), mood, prompt, photo });
    buzz('done');
    go('Mood');
  };

  const back: RowSpec[] = [];
  if (yearAgo) back.push({ key: 'y', title: 'One year ago', sub: yearAgo.text });
  if (yesterday) back.push({ key: 'd', title: 'Yesterday', sub: yesterday.text });
  back.push({ key: 'm', lead: <Icon name="face" size={22} />, title: 'Vibe check', to: 'Mood' });

  return (
    <Screen tab="learn" header={<Header title="Brain dump" sub={longDate()} back={{ label: 'Brain', to: 'Cards' }} />}>
      <Card>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 8 }}>{prompt}</T>
        <Field value={text} onChangeText={setText} multiline size={20} lh={29} placeholder="Write a few lines" accessibilityLabel={prompt} style={{ minHeight: 145 }} />
        {photo ? <Image source={{ uri: photo }} style={{ marginTop: 12, width: '100%', aspectRatio: 4 / 3, borderRadius: 16 }} accessibilityLabel="Photo for today" /> : null}
        <View style={{ marginTop: 14, marginBottom: 12 }}>
          <Seg options={MOODS} value={mood} onChange={setMood} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Save" onPress={onSave} style={{ flex: 1 }} />
          <Btn label={photo ? 'Change photo' : 'Add photo'} kind="s" onPress={addPhoto} />
        </View>
      </Card>
      <Section title="Throwback" />
      <Group rows={back} />
    </Screen>
  );
}
