import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { EditRow, RowsCard, TileTag, useBackGuard } from '@/features/glow/parts';
import { RATINGS, SERVICES, blankVisit, useSalon, type PhotoSlot, type Rating, type VisitDraft } from '@/features/salon/store';
import { formatDay, localePrefs, parseMoney } from '@/lib/format';
import { discardDraft, commitDraft, pickPhotos, uriOf, type MediaRef } from '@/lib/media';
import { newId } from '@/lib/id';
import { back, go, path } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { rowMain, rowWrap } from '@/features/fx/rowfit';
import { AddTile, Btn, Card, Chips, ConfirmSheet, DateField, EmptyState, Field, Header, NavBtn, Nudge, refuse, Screen, T, TextBtn, type NudgeRef } from '@/ui';

/** Artboard: design/screens/SalonAdd.dc.html. Doubles as the edit screen (`id`). */

const TILES: [PhotoSlot, string][] = [['before', 'Before'], ['after', 'After'], ['ref', 'Reference']];

export default function SalonAdd() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const visits = useSalon((s) => s.visits);
  const existing = id ? visits.find((v) => v.id === id && v.deletedAt === null) : undefined;
  const today = dayKey();
  const currency = localePrefs().currency;
  const start = useMemo<VisitDraft>(() => (existing ? { ...existing } : { ...blankVisit(today), repeatWeeks: [...visits].filter((v) => v.deletedAt === null).sort((a, b) => b.date.localeCompare(a.date))[0]?.repeatWeeks ?? 4 }), [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new visit asks for the price in the field's hint: the newest visit's price, not a value (GLOW-SalonAdd-05).
  const lastPrice = existing ? null : [...visits].filter((x) => x.deletedAt === null && x.price).sort((a, b) => b.date.localeCompare(a.date))[0]?.price ?? null;
  const [v, setV] = useState<VisitDraft>(start);
  const [price, setPrice] = useState(start.price ? String(start.price.minor / 100) : '');
  // What Save is missing and which block it belongs to, so the red line sits under that block.
  const [fault, setFault] = useState<{ at: 'photos' | 'date' | 'services' | 'price'; text: string } | null>(null);
  const setError = (text: string) => setFault(text ? { at: 'photos', text } : null);
  const dateBox = useRef<NudgeRef>(null);
  const servicesBox = useRef<NudgeRef>(null);
  const priceBox = useRef<NudgeRef>(null);
  const boxes = { photos: null, date: dateBox, services: servicesBox, price: priceBox };
  const refuseAt = (at: 'date' | 'services' | 'price', text: string) => { setFault({ at, text }); refuse(boxes[at]); };
  const line = (at: 'photos' | 'date' | 'services' | 'price') => (fault?.at === at ? <T size={15} lh={20} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{fault.text}</T> : null);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [draftId] = useState(() => newId());
  const up = (p: Partial<VisitDraft>) => { setV((x) => ({ ...x, ...p })); setDirty(true); setError(''); };
  const ask = () => (dirty ? setDiscard(true) : back('Salon'));
  useBackGuard(dirty, () => setDiscard(true));

  if (id && !existing) return <Screen gap={16} header={<Header title="Edit visit" back={{ label: 'Cancel', to: 'Salon' }} />}><EmptyState title="This isn't here anymore." body="This visit is gone." action={{ label: 'Back', onPress: () => back('Salon') }} /></Screen>;

  const toggle = (s: string) => up({ services: v.services.includes(s) ? v.services.filter((x) => x !== s) : [...v.services, s] });
  const photo = async (k: PhotoSlot) => {
    const r = await pickPhotos({ feature: 'salon', draftId, max: 1 });
    if (!r.ok) { if (r.reason !== 'cancelled') setError('Could not add the photo.'); return; }
    up({ photos: { ...v.photos, [k]: r.value[0] ?? null } });
  };
  const stepWeeks = (d: number) => up({ repeatWeeks: Math.max(1, Math.min(26, v.repeatWeeks + d)) });

  const onSave = async () => {
    if (v.services.length === 0) return refuseAt('services', 'Pick at least one service.');
    let money = null;
    if (price.trim()) {
      money = parseMoney(price, currency);
      if (!money) return refuseAt('price', 'Enter the price as a number.');
    }
    if (v.date > today) return refuseAt('date', 'That day has not happened yet.');
    // Photos move out of the draft folder first, so the record keeps their final paths.
    const moved = await commitDraft(draftId).catch(() => ({} as Record<string, MediaRef>));
    const photos = { ...v.photos };
    for (const k of Object.keys(photos) as PhotoSlot[]) { const r = photos[k]; if (r) photos[k] = moved[r.id] ?? r; }
    const saved = useSalon.getState().save(existing ? { ...v, photos, price: money, id: existing.id } : { ...v, photos, price: money });
    setDirty(false);
    // Edit came from the visit: go back to it. A new visit takes the form's place, so back skips the form.
    if (existing) back('Salon');
    else router.replace({ pathname: path('SalonVisit'), params: { id: saved.id } } as never);
  };

  return (
    <Screen gap={16}
      header={<Header title={existing ? 'Edit visit' : 'Log a visit'} sub={`${v.date === today ? 'Today, ' : ''}${formatDay(v.date, 'short')}`} back={{ label: 'Cancel', to: 'Salon' }} onBack={ask} right={<NavBtn label="Save" onPress={onSave} />} />}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {TILES.map(([k, label]) => {
          const ref = v.photos[k];
          return ref ? (
            <Pressable key={k} onPress={() => photo(k)} accessibilityRole="button" accessibilityLabel={`${label} photo. Replace`}
              style={{ flex: 1, height: 96, borderRadius: 16, overflow: 'hidden' }}>
              <Image source={{ uri: uriOf(ref) }} style={{ flex: 1 }} contentFit="cover" />
              <TileTag label={label} inset={6} />
            </Pressable>
          ) : <AddTile key={k} label={`Add photo, ${label}`} onPress={() => photo(k)} />;
        })}
      </View>
      {TILES.map(([k, label]) => (v.photos[k] ? <TextBtn key={k} label={`Remove ${label.toLowerCase()} photo`} onPress={() => up({ photos: { ...v.photos, [k]: null } })} /> : null))}
      <Nudge ref={dateBox}><Card><DateField label="Date" value={v.date} onChange={(d) => up({ date: d })} max={today} /></Card></Nudge>
      {line('date')}
      <Nudge ref={servicesBox}><Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>What you got. {v.services.length} picked</T>
        <Chips options={SERVICES} values={v.services} onToggle={toggle} />
      </Card></Nudge>
      {line('services')}
      <Card padH={20} padV={16}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Exactly what was done</T>
        <Field value={v.exactText} onChangeText={(exactText) => up({ exactText })} multiline size={19} lh={32} placeholder="Write it as you would say it" accessibilityLabel="Exactly what was done" style={{ minHeight: 64 }} />
      </Card>
      <Nudge ref={priceBox}><RowsCard>
        <EditRow first title="Place" value={v.place} onChangeText={(place) => up({ place })} placeholder="Add" />
        <EditRow title="Barber" value={v.barber} onChangeText={(barber) => up({ barber })} placeholder="Add" />
        <EditRow title="Paid" value={price} prefix={currency} onChangeText={(s) => { setPrice(s.replace(/[^\d.,]/g, '')); setDirty(true); setError(''); }} placeholder={lastPrice ? String(lastPrice.minor / 100) : '0'} keyboardType="decimal-pad" />
        <Pressable onPress={() => up({ tipped: !v.tipped })} accessibilityRole="switch" accessibilityState={{ checked: v.tipped }} accessibilityLabel="Tipped"
          style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={{ flex: 1 }}>Tipped</T><T size={15} color="sub">{v.tipped ? 'On' : 'Off'}</T>
        </Pressable>
        <View style={{ ...rowWrap, minHeight: 56, paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={rowMain}>Next visit in</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={() => stepWeeks(-1)} accessibilityRole="button" accessibilityLabel="Fewer weeks" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>−</T></Pressable>
          <T w={600} center style={{ minWidth: 80 }}>{`${v.repeatWeeks} ${v.repeatWeeks === 1 ? 'week' : 'weeks'}`}</T>
          <Pressable onPress={() => stepWeeks(1)} accessibilityRole="button" accessibilityLabel="More weeks" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>+</T></Pressable>
          </View>
        </View>
        <View style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={{ marginBottom: 8 }}>Rating</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {RATINGS.map((r) => (
              <Pressable key={r} onPress={() => up({ rating: v.rating === r ? null : (r as Rating) })} accessibilityRole="button" accessibilityState={{ selected: v.rating === r }} accessibilityLabel={`Rating, ${r}`}
                style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: v.rating === r ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                <T w={600} color={v.rating === r ? c.onink : undefined}>{r}</T>
              </Pressable>
            ))}
          </View>
        </View>
        <EditRow title="Products used" value={v.products} onChangeText={(products) => up({ products })} placeholder="Add" />
      </RowsCard></Nudge>
      {line('price')}
      {line('photos')}
      <Btn label={existing ? 'Save changes' : 'Save visit'} onPress={onSave} />
      <ConfirmSheet open={discard} title="Discard this visit?" confirmLabel="Discard" cancelLabel="Keep editing" danger onCancel={() => setDiscard(false)}
        onConfirm={() => { setDiscard(false); void discardDraft(draftId); back('Salon'); }} />
    </Screen>
  );
}
