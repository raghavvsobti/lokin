import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { fmtDM, scheduleWish } from '@/features/squad/logic';
import { DayMonthPick, EditRow, Face } from '@/features/squad/parts';
import { RELS, usePerson, useSquad, type DayMonth, type Rel } from '@/features/squad/store';
import { back } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Field, Icon, Labeled, NameCard, NavBtn, Note, Pills, Screen, Header, T } from '@/ui';

/** Artboard: design/screens/PersonAdd.dc.html. Doubles as the edit screen with `?id=`. */

type Open = 'birthday' | 'city' | 'anniversary' | 'every' | 'gifts' | 'phone' | null;
const EVERY = ['3 days', '7 days', '14 days', '30 days', '90 days'] as const;
type Every = (typeof EVERY)[number];

const today = (): DayMonth => { const d = new Date(); return { d: d.getDate(), m: d.getMonth() }; };

function Sub({ label, value, onChange, placeholder, keyboard }: { label: string; value: string; onChange: (s: string) => void; placeholder?: string; keyboard?: 'phone-pad' }) {
  return (
    <View style={{ paddingBottom: 12, gap: 2 }}>
      <T size={13} lh={18} color="sub">{label}</T>
      <Field value={value} onChangeText={onChange} placeholder={placeholder} accessibilityLabel={label} keyboardType={keyboard} style={{ minHeight: 28 }} />
    </View>
  );
}

export default function PersonAdd() {
  const { c } = useTheme();
  const { id, open: openParam } = useLocalSearchParams<{ id?: string; open?: string }>();
  const existing = usePerson(id);
  const add = useSquad((s) => s.add);
  const update = useSquad((s) => s.update);

  const [photo, setPhoto] = useState(existing?.photo);
  const [name, setName] = useState(existing?.name ?? '');
  const [rel, setRel] = useState<Rel>(existing?.rel ?? 'Friend');
  const [birthday, setBirthday] = useState<DayMonth | undefined>(existing?.birthday);
  const [city, setCity] = useState(existing?.city ?? '');
  const [anniversary, setAnniversary] = useState<DayMonth | undefined>(existing?.anniversary);
  const [every, setEvery] = useState<Every>(`${existing?.every ?? 30} days` as Every);
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [ideas, setIdeas] = useState(existing?.ideas ?? '');
  const [lastGift, setLastGift] = useState(existing?.lastGift ?? '');
  const [sizes, setSizes] = useState(existing?.sizes ?? '');
  const [open, setOpen] = useState<Open>((openParam as Open) ?? null);
  const [missing, setMissing] = useState(false);

  const toggle = (k: Exclude<Open, null>) => {
    if (k === 'birthday' && !birthday) setBirthday(today());
    if (k === 'anniversary' && !anniversary) setAnniversary(today());
    setOpen((o) => (o === k ? null : k));
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!r.canceled && r.assets[0]) setPhoto(r.assets[0].uri);
  };

  const save = () => {
    if (!name.trim()) return setMissing(true);
    const gap = Number(every.split(' ')[0]);
    const data = {
      name: name.trim(), rel, photo, birthday, anniversary, every: gap,
      city: city.trim() || undefined, phone: phone.trim() || undefined,
      ideas: ideas.trim() || undefined, lastGift: lastGift.trim() || undefined, sizes: sizes.trim() || undefined,
    };
    let pid = existing?.id;
    if (pid) update(pid, data);
    else pid = add({ ...data, lastSpoke: new Date().toISOString() });
    const saved = useSquad.getState().people.find((p) => p.id === pid);
    if (saved) scheduleWish(saved);
    if (existing) back('People');
    else router.replace({ pathname: '/Person', params: { id: pid } });
  };

  const gifts = [ideas, lastGift, sizes].filter(Boolean).join(', ');

  return (
    <Screen gap={12} header={<Header title={existing ? 'Edit person' : 'New person'} back={{ label: 'Cancel', to: 'People' }} right={<NavBtn label="Save" onPress={save} />} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel="Add photo"
          style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: HERO.pink, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {photo ? <Face p={{ name, photo }} size={96} /> : <Icon name="plus" size={32} sw={2} color="#1d1d1f" />}
        </Pressable>
        <View style={{ flex: 1, gap: 8 }}>
          <Btn label="Add photo" kind="s" onPress={pick} />
          {/* expo-contacts is not in this build, so "From contacts" opens the phone number field to fill by hand. */}
          <Btn label="From contacts" kind="s" onPress={() => setOpen('phone')} />
        </View>
      </View>
      <NameCard label="Name" value={name} onChangeText={(s) => { setName(s); setMissing(false); }} placeholder="Rohan Mehta" size={24} />
      {missing ? <Note>Add a name first.</Note> : null}
      <Labeled label="Who">
        <Pills options={RELS} value={rel} onChange={setRel} />
      </Labeled>
      <Card padH={16} padV={2}>
        <EditRow first lead="cal" title="Birthday" trail={birthday ? fmtDM(birthday) : 'Add'} open={open === 'birthday'} onToggle={() => toggle('birthday')}>
          {birthday ? <DayMonthPick value={birthday} onChange={setBirthday} /> : null}
        </EditRow>
        <EditRow title="Their city" sub="For the 12 am wish" trail={city || 'Add'} open={open === 'city'} onToggle={() => toggle('city')}>
          <Sub label="City" value={city} onChange={setCity} placeholder="Dubai" />
        </EditRow>
        <EditRow lead="heart" title="Anniversary" trail={anniversary ? fmtDM(anniversary) : 'Add'} open={open === 'anniversary'} onToggle={() => toggle('anniversary')}>
          {anniversary ? (
            <View>
              <DayMonthPick value={anniversary} onChange={setAnniversary} />
              <Pressable onPress={() => { setAnniversary(undefined); setOpen(null); }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                <T size={15} color={c.danger}>Remove anniversary</T>
              </Pressable>
            </View>
          ) : null}
        </EditRow>
        <EditRow lead="call" title="Call every" trail={every} open={open === 'every'} onToggle={() => toggle('every')}>
          <View style={{ paddingBottom: 12 }}><Pills options={EVERY} value={every} onChange={setEvery} wrap /></View>
        </EditRow>
        <EditRow lead="gift" title="Sizes and gift ideas" trail={gifts || 'Add'} open={open === 'gifts'} onToggle={() => toggle('gifts')}>
          <Sub label="Ideas" value={ideas} onChange={setIdeas} placeholder="Pottery class" />
          <Sub label="Last gift" value={lastGift} onChange={setLastGift} placeholder="Blue scarf" />
          <Sub label="Sizes" value={sizes} onChange={setSizes} placeholder="M, shoe 38" />
        </EditRow>
        {open === 'phone' || phone ? (
          <EditRow title="Phone" sub="For Call and WhatsApp" trail={phone || 'Add'} open={open === 'phone'} onToggle={() => toggle('phone')}>
            <Sub label="Phone number" value={phone} onChange={setPhone} placeholder="+91 98765 43210" keyboard="phone-pad" />
          </EditRow>
        ) : null}
      </Card>
    </Screen>
  );
}
