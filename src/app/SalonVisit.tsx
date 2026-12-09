import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { dayMonth, fromKey, rupees } from '@/features/glow/dates';
import { doneHaptic, TileTag } from '@/features/glow/parts';
import { pickPhoto } from '@/features/glow/photo';
import { copyText, HEAD, useSalon, type Visit } from '@/features/salon/store';
import { go } from '@/lib/routes';
import { TINT } from '@/theme';
import { Art, Btn, Card, Chip, Group, Header, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/SalonVisit.dc.html */

function PhotoTile({ v, k, label, art, bg }: { v: Visit; k: 'before' | 'after'; label: string; art: string; bg: string }) {
  const setPhoto = useSalon((s) => s.setPhoto);
  const uri = v.photos[k];
  const pick = async () => {
    const u = await pickPhoto([3, 4]);
    if (u) setPhoto(v.id, k, u);
  };
  return (
    <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel={`${label} photo`} accessibilityHint={uri ? 'Replace photo' : 'Add a photo'}
      style={{ flex: 1, height: 170, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {uri ? <Image source={{ uri }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" /> : <Art xml={art} size={140} />}
      <TileTag label={label} />
    </Pressable>
  );
}

export default function SalonVisit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const v = useSalon((s) => s.visits.find((x) => x.id === id) ?? s.visits[0]);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  if (!v) {
    return (
      <Screen tab="health" header={<Header title="Fresh cuts" back={{ label: 'Fresh cuts', to: 'Salon' }} />}>
        <Card><T color="sub">This visit is gone.</T></Card>
      </Screen>
    );
  }

  const copy = async () => {
    await Clipboard.setStringAsync(copyText(v));
    doneHaptic();
    setCopied(true);
  };

  return (
    <Screen tab="health" gap={12}
      header={<Header title={dayMonth(fromKey(v.date))} sub={[v.place, v.barber].filter(Boolean).join('. ')} back={{ label: 'Fresh cuts', to: 'Salon' }} right={<NavBtn label="Edit" onPress={() => go('SalonAdd', { id: v.id })} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <PhotoTile v={v} k="before" label="Before" art={HEAD.long} bg={TINT[2]} />
        <PhotoTile v={v} k="after" label="After" art={HEAD[v.art]} bg={TINT[0]} />
      </View>
      {v.photos.ref ? (
        <View style={{ height: 170, borderRadius: 22, overflow: 'hidden' }}>
          <Image source={{ uri: v.photos.ref }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Reference photo" />
          <TileTag label="Reference" />
        </View>
      ) : null}
      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>What you got</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {v.services.map((s) => <Chip key={s} label={s} />)}
        </View>
      </Card>
      <Card>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>How to ask for it again</T>
        <T lh={24}>{v.exact || 'Nothing written yet.'}</T>
      </Card>
      <Group rows={[
        { title: 'Paid', sub: v.withTip ? 'With tip' : undefined, trail: v.price != null ? rupees(v.price) : 'Not noted' },
        { title: 'Rating', trail: v.rating || 'Not rated' },
        { title: 'Products used', trail: v.products || 'None' },
      ]} />
      <Btn label={copied ? 'Copied' : 'Copy for next visit'} kind="s" onPress={copy} />
    </Screen>
  );
}
