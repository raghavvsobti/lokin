import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { CALLING_CODES, firstName, fmtDM, looksLikePhone, normalizePhone } from '@/features/squad/logic';
import { AdjustPhoto } from '@/features/squad/AdjustPhoto';
import { EditRow, Face, NotFound } from '@/features/squad/parts';
import { findZones, zoneByName, zoneOf, type Zone } from '@/features/squad/zones';
import { cityOf, cityText, findCities, useCities, type City } from '@/features/places/cities';
import { livePeople, PRONOUNS, RELS, usePerson, useSquad, type Birthday, type DayMonth, type Pronoun, type Rel } from '@/features/squad/store';
import { pickPhotos, removeMedia, takePhoto, type MediaRef } from '@/lib/media';
import { back, go } from '@/lib/routes';
import { useLocalePrefs } from '@/lib/settings';
import { dayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { canPickContact, pickContact } from '@/features/squad/contacts';
import { instaHandle, numbersOf, splitNumbers } from '@/features/squad/links';
import { SaveBar } from '@/features/today/SaveBar';
import { Btn, Card, ConfirmSheet, DateField, Field, Header, Icon, Labeled, NameCard, NavBtn, Note, Pills, Screen, T, toast, Toggles, Nudge, refuse, type NudgeRef } from '@/ui';

/** Artboard: design/screens/PersonAdd.dc.html. Doubles as the edit screen with `?id=`. */

type Open = 'birthday' | 'city' | 'anniversary' | 'every' | 'gifts' | 'phone' | 'insta' | 'about' | 'callAs' | null;
const EVERY = ['Never', '3 days', '7 days', '14 days', '30 days', '90 days', 'Custom'] as const;
type Every = (typeof EVERY)[number];
const FEB29 = ['28 February', '1 March'] as const;
/** The year a birthday with no year is shown in, so 29 February can be picked. */
const LEAP = 2000;

const pad = (n: number) => String(n).padStart(2, '0');
const toDay = (dm: DayMonth & { y?: number }): string => `${dm.y ?? LEAP}-${pad(dm.m + 1)}-${pad(dm.d)}`;
const fromDay = (day: string): DayMonth & { y: number } => ({ y: Number(day.slice(0, 4)), m: Number(day.slice(5, 7)) - 1, d: Number(day.slice(8, 10)) });
const isFeb29 = (dm: DayMonth | undefined) => !!dm && dm.m === 1 && dm.d === 29;
const everyOf = (n: number | null): Every => (n == null ? 'Never' : (EVERY as readonly string[]).includes(`${n} days`) ? (`${n} days` as Every) : 'Custom');

function Sub({ label, value, onChange, placeholder, keyboard }: { label: string; value: string; onChange: (s: string) => void; placeholder?: string; keyboard?: 'phone-pad' | 'number-pad' }) {
  return (
    <View style={{ paddingBottom: 12, gap: 2 }}>
      <T size={13} lh={18} color="sub">{label}</T>
      <Field value={value} onChangeText={onChange} placeholder={placeholder} accessibilityLabel={label} keyboardType={keyboard} style={{ minHeight: 28 }} />
    </View>
  );
}

export default function PersonAdd() {
  const { c } = useTheme();
  const { region } = useLocalePrefs();
  const { id, open: openParam } = useLocalSearchParams<{ id?: string; open?: string }>();
  const existing = usePerson(id);
  const { addPerson, updatePerson, deletePerson, restorePerson } = useSquad.getState();

  const initial = useMemo(() => ({
    photo: existing?.photo,
    photoFocus: existing?.photoFocus,
    name: existing?.name ?? '',
    rel: existing?.rel ?? ('Friend' as Rel),
    pronoun: existing?.pronoun,
    birthday: existing?.birthday,
    city: existing?.city ?? '',
    tz: existing?.tz,
    anniversary: existing?.anniversary,
    everyDays: existing?.everyDays ?? null,
    phone: existing?.phone ?? '',
    phones: existing?.phones ?? [],
    insta: existing?.insta ?? '',
    note: existing?.note ?? '',
    callAs: existing?.callAs ?? '',
    ideas: existing?.ideas ?? '',
    lastGift: existing?.lastGift ?? '',
    sizes: existing?.sizes ?? '',
  }), [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [f, setF] = useState(initial);
  const set = <K extends keyof typeof initial>(k: K, v: (typeof initial)[K]) => setF((o) => ({ ...o, [k]: v }));
  const [every, setEvery] = useState<Every>(everyOf(initial.everyDays));
  const [custom, setCustom] = useState(every === 'Custom' && initial.everyDays ? String(initial.everyDays) : '');
  const [skipYear, setSkipYear] = useState(!!initial.birthday && !initial.birthday.y);
  const [spoke, setSpoke] = useState(false);
  const [open, setOpen] = useState<Open>((openParam as Open) ?? null);
  // Set when Save was tapped with something missing, so the missing part turns red.
  const [missing, setMissing] = useState(false);
  const [triedEvery, setTriedEvery] = useState(false);
  const nameBox = useRef<NudgeRef>(null);
  const everyBox = useRef<NudgeRef>(null);
  const [adjusting, setAdjusting] = useState(false);
  const [ask, setAsk] = useState<'discard' | 'delete' | 'duplicate' | null>(null);

  const code = CALLING_CODES[region];
  const customDays = Number(custom);
  const customOk = Number.isInteger(customDays) && customDays >= 1 && customDays <= 365;
  const gap = every === 'Never' ? null : every === 'Custom' ? (customOk ? customDays : null) : Number(every.split(' ')[0]);
  const dirty = JSON.stringify({ ...f, everyDays: gap }) !== JSON.stringify(initial) || spoke;
  // Any city or town can be typed. The list offers real ones as you type, until the text names one exactly.
  // On the web the city list arrives a moment after the form: look again when it does.
  const cities = useCities();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `cities` is not read: it re-runs the lookup once the list has landed.
  const cityHit = useMemo(() => cityOf(f.city), [f.city, cities]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- as above.
  const cityIdeas = useMemo(() => (f.city.trim() && !cityHit ? findCities(f.city, 5) : []), [f.city, cityHit, cities]);
  // A city typed before the list landed has no time zone yet. Only ever adds one.
  useEffect(() => {
    if (cityHit?.tz) setF((o) => (o.tz || o.city !== f.city ? o : { ...o, tz: cityHit.tz }));
  }, [cityHit, f.city]);
  const matches = f.city.trim() && !f.tz && !cityIdeas.length ? findZones(f.city, 5) : [];

  const toggle = (k: Exclude<Open, null>) => setOpen((o) => (o === k ? null : k));

  /** A new photo starts with no framing. One the system crop left square needs none, any other goes to Adjust photo. */
  const gotPhoto = (m: MediaRef) => {
    setF((o) => ({ ...o, photo: m, photoFocus: undefined }));
    if (!m.w || !m.h || Math.abs(m.w / m.h - 1) > 0.02) setAdjusting(true);
  };
  const pick = async () => {
    const r = await pickPhotos({ feature: 'squad', max: 1, crop: 'square' });
    if (r.ok && r.value[0]) gotPhoto(r.value[0] as MediaRef);
    else if (!r.ok && r.reason !== 'cancelled') toast(r.reason === 'denied' ? 'Allow photos in settings to add one.' : 'That photo could not be added.');
  };
  const shoot = async () => {
    const r = await takePhoto({ feature: 'squad', crop: 'square' });
    if (r.ok) gotPhoto(r.value);
    else if (r.reason !== 'cancelled') toast(r.reason === 'denied' || r.reason === 'blocked' ? 'Allow the camera in settings to take one.' : 'That photo could not be added.');
  };

  const pickBirthday = (day: string) => {
    const v = fromDay(day);
    const b: Birthday = { d: v.d, m: v.m, ...(skipYear ? {} : { y: v.y }), ...(isFeb29(v) ? { feb29: f.birthday?.feb29 ?? 'feb28' } : {}) };
    set('birthday', b);
  };
  /** Skip year drops the year. Turning it off keeps the day and asks for a pick: no year is invented. */
  const setSkip = (on: boolean) => {
    setSkipYear(on);
    if (on && f.birthday?.y) {
      const { y: _y, ...rest } = f.birthday;
      void _y;
      set('birthday', rest);
    }
  };

  const chooseZone = (z: Zone) => setF((o) => ({ ...o, city: z.city, tz: z.tz }));
  const chooseCity = (c: City) => setF((o) => ({ ...o, city: cityText(c), tz: c.tz || undefined }));
  const typeCity = (city: string) => setF((o) => ({ ...o, city, tz: cityOf(city)?.tz || zoneByName(city)?.tz }));

  const fromPhone = async () => {
    const got = await pickContact();
    if (got === 'denied') return toast('Allow contacts in your phone settings to pick someone.');
    if (!got) return;
    setF((o) => ({
      ...o,
      // Someone already in Squad keeps their name and numbers: this contact's numbers are added.
      name: (existing && o.name.trim()) || got.name || o.name,
      ...(() => { const n = splitNumbers([o.phone, ...o.phones, ...numbersOf(got)]); return { phone: n.phone ?? '', phones: n.phones ?? [] }; })(),
      birthday: got.birthday ?? o.birthday,
      insta: got.insta ?? o.insta,
    }));
    if (got.birthday) setSkipYear(!got.birthday.y);
    setMissing(false);
    toast(got.name ? `Filled from ${got.name}.` : 'Filled from your contacts.');
  };

  const write = () => {
    const data = {
      name: f.name.trim(), rel: f.rel, pronoun: f.pronoun, photo: f.photo, photoFocus: f.photo ? f.photoFocus : undefined, birthday: f.birthday, anniversary: f.anniversary, everyDays: gap,
      city: f.city.trim() || undefined, tz: f.city.trim() ? f.tz : undefined,
      ...splitNumbers([f.phone, ...f.phones].filter((n) => n.trim()).map((n) => normalizePhone(n, code))),
      insta: instaHandle(f.insta) ?? undefined,
      note: f.note.trim() || undefined, callAs: f.callAs.trim() || undefined, ideas: f.ideas.trim() || undefined, lastGift: f.lastGift.trim() || undefined, sizes: f.sizes.trim() || undefined,
    };
    if (existing) {
      updatePerson(existing.id, data);
      if (initial.photo && initial.photo.id !== f.photo?.id) void removeMedia(initial.photo);
      return back('People');
    }
    const pid = addPerson(data, { spokeRecently: spoke });
    router.replace({ pathname: '/Person', params: { id: pid } });
  };

  const save = () => {
    const noName = !f.name.trim();
    const noDays = every === 'Custom' && !customOk;
    if (noName || noDays) {
      if (noName) setMissing(true);
      if (noDays) { setTriedEvery(true); setOpen('every'); }
      refuse(noName && nameBox, noDays && everyBox);
      return;
    }
    const twin = livePeople(useSquad.getState()).some((p) => p.id !== existing?.id && p.name.trim().toLowerCase() === f.name.trim().toLowerCase());
    if (twin && (!existing || existing.name.trim().toLowerCase() !== f.name.trim().toLowerCase())) return setAsk('duplicate');
    write();
  };

  const cancel = () => (dirty ? setAsk('discard') : back('People'));

  const remove = () => {
    if (!existing) return;
    const pid = existing.id;
    setAsk(null);
    deletePerson(pid);
    go('People');
    toast(`${firstName(existing.name)} deleted.`, { ms: 6000, action: { label: 'Undo', onPress: () => restorePerson(pid) } });
  };

  if (id && !existing) return <NotFound body="This person isn't here." back={{ label: 'Squad', to: 'People' }} />;

  const gifts = [f.ideas, f.lastGift, f.sizes].filter(Boolean).join(', ');
  const bdayText = f.birthday ? `${fmtDM(f.birthday)}${f.birthday.y ? ` ${f.birthday.y}` : ''}` : 'Add';
  const zone = zoneOf(f.tz);

  return (
    <Screen gap={12} footer={existing ? undefined : <SaveBar label="Add person" onPress={save} />} header={<Header title={existing ? 'Edit person' : 'New person'} back={{ label: 'Cancel', to: 'People' }} onBack={cancel} right={<NavBtn label="Save" onPress={save} />} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel={f.photo ? 'Change photo' : 'Add photo'}
          style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: HERO.rose, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {f.photo ? <Face p={{ name: f.name, photo: f.photo, photoFocus: f.photoFocus }} size={96} /> : <Icon name="plus" size={32} sw={2} color="#17140f" />}
        </Pressable>
        <View style={{ flex: 1, gap: 8 }}>
          <Btn label={f.photo ? 'Change photo' : 'Add photo'} kind="s" onPress={pick} />
          {Platform.OS !== 'web' ? <Btn label="Take a photo" kind="s" onPress={() => void shoot()} /> : null}
          {f.photo ? <Btn label="Adjust photo" kind="s" onPress={() => setAdjusting(true)} /> : null}
          {f.photo ? <Btn label="Remove photo" kind="s" onPress={() => setF((o) => ({ ...o, photo: undefined, photoFocus: undefined }))} /> : null}
        </View>
      </View>
      {canPickContact ? <Btn label="Pick from contacts" kind="s" onPress={() => void fromPhone()} /> : null}
      <Nudge ref={nameBox} testID="name-box"><NameCard label="Name" value={f.name} onChangeText={(s) => { set('name', s); setMissing(false); }} placeholder="Their name" size={24} /></Nudge>
      {missing && !f.name.trim() ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>Add a name first.</T> : null}
      <Labeled label="Who">
        <Pills options={RELS} value={f.rel} onChange={(v) => set('rel', v)} />
      </Labeled>
      <Nudge ref={everyBox} testID="every-box"><Card padH={16} padV={2}>
        <EditRow first lead="cal" title="Birthday" trail={bdayText} label={f.birthday ? `Birthday, ${bdayText}. Double tap to change.` : 'Birthday, none. Double tap to add.'} open={open === 'birthday'} onToggle={() => toggle('birthday')}>
          <View style={{ gap: 10, paddingBottom: 12 }}>
            <DateField label="Birthday" value={f.birthday ? toDay(f.birthday) : null} onChange={pickBirthday} max={dayKey()} onClear={() => set('birthday', undefined)} />
            <Toggles minH={48} rows={[{ title: 'Skip year', sub: 'For when you don’t know it', on: skipYear, onChange: setSkip }]} />
            {isFeb29(f.birthday) ? (
              <View style={{ gap: 6 }}>
                <T size={14} lh={19} color="sub">In years with no 29 February, wish on</T>
                <Pills options={FEB29} value={f.birthday?.feb29 === 'mar1' ? '1 March' : '28 February'} onChange={(v) => set('birthday', { ...f.birthday!, feb29: v === '1 March' ? 'mar1' : 'feb28' })} />
              </View>
            ) : null}
          </View>
        </EditRow>
        <EditRow title="Their city" sub="For the 12 am wish" trail={f.city || 'Add'} open={open === 'city'} onToggle={() => toggle('city')}>
          <Sub label="City" value={f.city} onChange={typeCity} placeholder="Search a city" />
          {zone ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 12 }}>{`${cityHit ? `${cityHit.name}, ${cityHit.country}. ` : ''}Time zone ${zone.tz.replace(/_/g, ' ')}`}</T> : null}
          {cityIdeas.length ? (
            <View style={{ paddingBottom: 8 }}>
              {cityIdeas.map((c) => (
                <Pressable key={`${c.name}|${c.cc}|${c.lat}`} onPress={() => chooseCity(c)} accessibilityRole="button" accessibilityLabel={`${c.name}, ${c.country}`} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T lh={22}>{c.name}</T>
                  <T size={13} lh={18} color="sub">{c.country}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
          {matches.length ? (
            <View style={{ paddingBottom: 8 }}>
              {matches.map((z) => (
                <Pressable key={z.tz} onPress={() => chooseZone(z)} accessibilityRole="button" accessibilityLabel={`${z.city}, ${z.tz}`} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T lh={22}>{z.city}</T>
                  <T size={13} lh={18} color="sub">{z.tz.replace(/_/g, ' ')}</T>
                </Pressable>
              ))}
            </View>
          ) : null}
          {f.city.trim() && !f.tz && !cityIdeas.length ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 12 }}>We can’t find that zone. The wish will fire at your midnight.</T> : null}
        </EditRow>
        <EditRow lead="heart" title="Anniversary" trail={f.anniversary ? fmtDM(f.anniversary) : 'Add'} open={open === 'anniversary'} onToggle={() => toggle('anniversary')}>
          <View style={{ gap: 10, paddingBottom: 12 }}>
            <DateField label="Anniversary" value={f.anniversary ? toDay(f.anniversary) : null}
              onChange={(day) => { const v = fromDay(day); set('anniversary', { d: v.d, m: v.m, ...(isFeb29(v) ? { feb29: 'feb28' as const } : {}) }); }} />
            {isFeb29(f.anniversary) ? (
              <Pills options={FEB29} value={f.anniversary?.feb29 === 'mar1' ? '1 March' : '28 February'} onChange={(v) => set('anniversary', { ...f.anniversary!, feb29: v === '1 March' ? 'mar1' : 'feb28' })} />
            ) : null}
            {f.anniversary ? (
              <Pressable onPress={() => { set('anniversary', undefined); setOpen(null); }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                <T size={15} color={c.danger}>Remove anniversary</T>
              </Pressable>
            ) : null}
          </View>
        </EditRow>
        <EditRow lead="call" title="Call every" trail={gap ? (gap === 1 ? '1 day' : `${gap} days`) : every === 'Custom' ? 'Custom' : 'Never'} open={open === 'every'} onToggle={() => toggle('every')}>
          <View style={{ paddingBottom: 12, gap: 8 }}>
            <Pills options={EVERY} value={every} onChange={setEvery} wrap />
            {every === 'Custom' ? (
              <>
                <Sub label="Days, 1 to 365" value={custom} onChange={(s) => setCustom(s.replace(/[^\d]/g, ''))} placeholder="21" keyboard="number-pad" />
                {(custom || triedEvery) && !customOk ? <T size={14} lh={19} color={c.danger} accessibilityLiveRegion="polite">{custom ? 'Pick a number from 1 to 365.' : 'Add a number.'}</T> : null}
              </>
            ) : null}
          </View>
        </EditRow>
        <EditRow lead="gift" title="Sizes and gift ideas" trail={gifts || 'Add'} open={open === 'gifts'} onToggle={() => toggle('gifts')}>
          <Sub label="Ideas" value={f.ideas} onChange={(v) => set('ideas', v)} placeholder="Something they mentioned" />
          <Sub label="Last gift" value={f.lastGift} onChange={(v) => set('lastGift', v)} placeholder="What you gave last time" />
          <Sub label="Sizes" value={f.sizes} onChange={(v) => set('sizes', v)} placeholder="Clothes and shoe sizes" />
        </EditRow>
        <EditRow title="Phone" sub="For Call and WhatsApp" trail={f.phone ? `${f.phone}${f.phones.some((n) => n.trim()) ? ` +${f.phones.filter((n) => n.trim()).length}` : ''}` : 'Add'} open={open === 'phone'} onToggle={() => toggle('phone')}>
          <Sub label="Phone number" value={f.phone} onChange={(v) => set('phone', v)} placeholder={code ? `+${code}` : 'With country code'} keyboard="phone-pad" />
          {f.phone.trim() && !looksLikePhone(f.phone) ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 12 }}>That doesn’t look like a number.</T> : null}
          {f.phones.map((n, i) => (
            <View key={i} style={{ paddingBottom: 8 }}>
              <Sub label={`Number ${i + 2}`} value={n} onChange={(v) => set('phones', f.phones.map((x, k) => (k === i ? v : x)))} placeholder={code ? `+${code}` : 'With country code'} keyboard="phone-pad" />
              {n.trim() && !looksLikePhone(n) ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 12 }}>That doesn’t look like a number.</T> : null}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {n.trim() ? <Btn label="Make main" kind="s" onPress={() => setF((o) => ({ ...o, phone: n, phones: [o.phone, ...o.phones.filter((_x, k) => k !== i)].filter((x) => x.trim()) }))} style={{ flexGrow: 1 }} /> : null}
                <Btn label="Remove" kind="s" onPress={() => set('phones', f.phones.filter((_x, k) => k !== i))} style={{ flexGrow: 1 }} />
              </View>
            </View>
          ))}
          {f.phone.trim() ? <Btn label="Add another number" kind="s" onPress={() => set('phones', [...f.phones, ''])} style={{ marginBottom: 12 }} /> : null}
        </EditRow>
        <EditRow title="Instagram" sub="Opens their profile" trail={instaHandle(f.insta) ? `@${instaHandle(f.insta)}` : 'Add'} open={open === 'insta'} onToggle={() => toggle('insta')}>
          <Sub label="Handle or profile link" value={f.insta} onChange={(v) => set('insta', v)} placeholder="@handle" />
          {f.insta.trim() && !instaHandle(f.insta) ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 12 }}>That doesn’t look like a handle.</T> : null}
        </EditRow>
        <EditRow title="What you call them" sub="Used in birthday wishes" trail={f.callAs || 'Add'} open={open === 'callAs'} onToggle={() => toggle('callAs')}>
          <Sub label="What you call them" value={f.callAs} onChange={(v) => set('callAs', v)} placeholder="Kuber bhaiya, Mumma, Chachu" />
        </EditRow>
        <EditRow title="About" sub="One line under their name" trail={f.note || 'Add'} open={open === 'about'} onToggle={() => toggle('about')}>
          <Sub label="About" value={f.note} onChange={(v) => set('note', v)} placeholder="How you know them" />
          <View style={{ paddingBottom: 12, gap: 6 }}>
            <T size={13} lh={18} color="sub">Today’s brief calls them</T>
            <Pills options={PRONOUNS} value={f.pronoun ?? 'them'} onChange={(v: Pronoun) => set('pronoun', v === 'them' ? undefined : v)} />
          </View>
        </EditRow>
      </Card></Nudge>
      {!existing ? <Toggles rows={[{ title: 'Spoke to them recently', sub: 'Logs a call today', on: spoke, onChange: setSpoke }]} /> : null}
      {existing ? (
        <Pressable onPress={() => setAsk('delete')} accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center' }}>
          <T w={600} color={c.danger}>Delete person</T>
        </Pressable>
      ) : null}
      {f.photo ? <AdjustPhoto open={adjusting} photo={f.photo} focus={f.photoFocus} onClose={() => setAdjusting(false)} onUse={(focus) => { set('photoFocus', focus); setAdjusting(false); }} /> : null}
      <ConfirmSheet open={ask === 'discard'} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" danger
        onConfirm={() => { setAsk(null); back('People'); }} onCancel={() => setAsk(null)} />
      <ConfirmSheet open={ask === 'delete'} title={`Delete ${existing?.name ?? ''}?`} body="Their call history goes too." confirmLabel="Delete" danger
        onConfirm={remove} onCancel={() => setAsk(null)} />
      <ConfirmSheet open={ask === 'duplicate'} title={`You already have ${/^[aeiou]/i.test(firstName(f.name)) ? 'an' : 'a'} ${firstName(f.name)}. Add anyway?`} confirmLabel="Add anyway"
        onConfirm={() => { setAsk(null); write(); }} onCancel={() => setAsk(null)} />
    </Screen>
  );
}
