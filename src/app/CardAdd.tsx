import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Image } from 'react-native';

import { back } from '@/lib/routes';
import { buzz } from '@/features/cards/srs';
import { TrailInput } from '@/features/cards/parts';
import { useCards } from '@/features/cards/store';
import { HERO } from '@/theme';
import { Btn, Field, Group, Header, Hero, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/CardAdd.dc.html */

function Side({ label, bg, value, onChange, placeholder, rows = 1 }: { label: string; bg: string; value: string; onChange: (s: string) => void; placeholder: string; rows?: number }) {
  return (
    <Hero bg={bg} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChange} placeholder={placeholder} size={22} lh={32} multiline numberOfLines={rows} accessibilityLabel={label} />
    </Hero>
  );
}

export default function CardAdd() {
  const add = useCards((s) => s.add);
  const [front, setFront] = useState('');
  const [backText, setBack] = useState('');
  const [deck, setDeck] = useState('Space');
  const [picture, setPicture] = useState<string | undefined>();
  const [aloud, setAloud] = useState(true);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] });
    if (!r.canceled && r.assets[0]) setPicture(r.assets[0].uri);
  };

  const save = () => {
    if (!front.trim() || !backText.trim()) {
      buzz('warn');
      return false;
    }
    add({ front: front.trim(), back: backText.trim(), deck: deck.trim() || 'Space', picture, readAloud: aloud });
    buzz('done');
    return true;
  };

  return (
    <Screen gap={12} header={
      <Header title="New card" sub={`Deck: ${deck.trim() || 'Space'}`} back={{ label: 'Cancel', to: 'Kids' }}
        right={<NavBtn label="Save" onPress={() => { if (save()) back('Kids'); }} />} />
    }>
      <Side label="Front" bg={HERO.lime} value={front} onChange={setFront} placeholder="Which planet has rings you can see?" rows={2} />
      <Side label="Back" bg={HERO.lav} value={backText} onChange={setBack} placeholder="Saturn" />
      <Group rows={[
        { title: 'Picture', trail: picture ? <Image source={{ uri: picture }} style={{ width: 34, height: 34, borderRadius: 8 }} accessibilityLabel="Picture added" /> : 'Add', onPress: pick },
        { title: 'Deck', trail: <TrailInput value={deck} onChangeText={setDeck} accessibilityLabel="Deck" /> },
        { title: 'Read it aloud', trail: aloud ? 'On' : 'Off', onPress: () => setAloud((a) => !a) },
      ]} />
      <Btn label="Save and add another" kind="s" onPress={() => {
        if (!save()) return;
        setFront(''); setBack(''); setPicture(undefined);
      }} />
    </Screen>
  );
}
