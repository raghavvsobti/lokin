import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';

import { doneHaptic, GLOW_ICONS, TileTag } from '@/features/glow/parts';
import { copyText, servicesText } from '@/features/salon/logic';
import { useSalon, type PhotoSlot } from '@/features/salon/store';
import { formatDay, formatMoney } from '@/lib/format';
import { pickPhotos, removeMedia, uriOf } from '@/lib/media';
import { back, go } from '@/lib/routes';
import { TINT } from '@/theme';
import { Btn, Card, Chip, ConfirmSheet, EmptyState, Group, Header, Icon, NavBtn, Screen, T, TextBtn, toast } from '@/ui';

/** Artboard: design/screens/SalonVisit.dc.html */

const SLOTS: [PhotoSlot, string, string][] = [['before', 'Before', TINT[2]], ['after', 'After', TINT[0]]];

export default function SalonVisit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const v = useSalon((s) => s.visits.find((x) => x.id === id && x.deletedAt === null));
  const [copied, setCopied] = useState(false);
  const [del, setDel] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  if (!v) {
    return (
      <Screen tab="health" header={<Header title="Fresh cuts" back={{ label: 'Fresh cuts', to: 'Salon' }} />}>
        <EmptyState title="This isn't here anymore." body="This visit is gone." action={{ label: 'Back', onPress: () => back('Salon') }} />
      </Screen>
    );
  }

  const photo = async (k: PhotoSlot) => {
    const r = await pickPhotos({ feature: 'salon', max: 1 });
    if (!r.ok) { if (r.reason !== 'cancelled') setErr('Could not add the photo.'); return; }
    setErr('');
    const old = v.photos[k];
    useSalon.getState().setPhoto(v.id, k, r.value[0] ?? null);
    if (old) void removeMedia(old);
  };
  const clear = (k: PhotoSlot) => {
    const old = v.photos[k];
    useSalon.getState().setPhoto(v.id, k, null);
    if (old) void removeMedia(old);
  };
  const copy = async () => {
    await Clipboard.setStringAsync(copyText(v));
    doneHaptic();
    AccessibilityInfo.announceForAccessibility('Copied');
    setCopied(true);
  };
  const remove = () => {
    useSalon.getState().remove(v.id);
    setDel(false);
    toast('Deleted a visit', { action: { label: 'Undo', onPress: () => useSalon.getState().restore(v.id) } });
    back('Salon');
  };

  return (
    <Screen tab="health" gap={16}
      header={<Header title={formatDay(v.date, 'short')} sub={[v.place, v.barber].filter(Boolean).join('. ')} back={{ label: 'Fresh cuts', to: 'Salon' }} right={<NavBtn label="Edit" onPress={() => go('SalonAdd', { id: v.id })} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {SLOTS.map(([k, label, bg]) => {
          const ref = v.photos[k];
          return (
            <Pressable key={k} onPress={() => photo(k)} accessibilityRole="button" accessibilityLabel={ref ? `${label} photo. Replace` : `${label} photo, add`}
              style={{ flex: 1, height: 170, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {ref ? <Image source={{ uri: uriOf(ref) }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} contentFit="cover" /> : <><Icon d={GLOW_ICONS.scissors} size={40} color="#17140f" /><T size={14} lh={19} w={600} color="#17140f" style={{ marginTop: 6 }}>Add photo</T></>}
              <TileTag label={label} />
            </Pressable>
          );
        })}
      </View>
      {SLOTS.map(([k, label]) => (v.photos[k] ? <TextBtn key={k} label={`Remove ${label.toLowerCase()} photo`} onPress={() => clear(k)} /> : null))}
      {err ? <T size={14} lh={19} color="danger">{err}</T> : null}
      {v.photos.ref ? (
        <View style={{ height: 170, borderRadius: 22, overflow: 'hidden' }}>
          <Image source={{ uri: uriOf(v.photos.ref) }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel="Reference photo" />
          <TileTag label="Reference" />
        </View>
      ) : null}
      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>What you got</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {v.services.length ? v.services.map((s) => <Chip key={s} label={s} />) : <T color="sub">{servicesText(v) || 'Nothing picked.'}</T>}
        </View>
      </Card>
      <Card>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>How to ask for it again</T>
        <T lh={24}>{v.exactText || 'Nothing written yet.'}</T>
      </Card>
      <Group rows={[
        { title: 'Paid', sub: v.tipped ? 'With tip' : undefined, trail: v.price ? formatMoney(v.price) : 'Not noted' },
        { title: 'Rating', trail: v.rating ?? 'Not rated' },
        { title: 'Products used', trail: v.products || 'None' },
      ]} />
      <Btn label={copied ? 'Copied' : 'Copy for next visit'} kind="s" onPress={copy} />
      <Pressable onPress={() => setDel(true)} accessibilityRole="button" accessibilityLabel="Delete visit" style={{ minHeight: 44, paddingHorizontal: 4, justifyContent: 'center' }}><T color="danger">Delete visit</T></Pressable>
      <ConfirmSheet open={del} title="Delete this visit?" confirmLabel="Delete" cancelLabel="Keep it" danger onCancel={() => setDel(false)} onConfirm={remove} />
    </Screen>
  );
}
