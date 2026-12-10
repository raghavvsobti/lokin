import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { EditRow, RowsCard, TileTag, useBackGuard } from '@/features/glow/parts';
import { RATINGS, SERVICES, blankVisit, useSalon, type PhotoSlot, type Rating, type VisitDraft } from '@/features/salon/store';
import { formatDay, localePrefs, parseMoney } from '@/lib/format';
import { discardDraft, commitDraft, pickPhotos, uriOf } from '@/lib/media';
import { newId } from '@/lib/id';
import { back, go } from '@/lib/routes';
import { dayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { AddTile, Card, Chips, ConfirmSheet, DateField, EmptyState, Field, Header, NavBtn, Screen, T, TextBtn } from '@/ui';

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
  const [v, setV] = useState<VisitDraft>(start);
  const [price, setPrice] = useState(start.price ? String(start.price.minor / 100) : '');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [draftId] = useState(() => newId());
  const up = (p: Partial<VisitDraft>) => { setV((x) => ({ ...x, ...p })); setDirty(true); setError(''); };
  const ask = () => (dirty ? setDiscard(true) : back('Salon'));
  useBackGuard(dirty, () => setDiscard(true));

  if (id && !existing) return <Screen gap={12} header={<Header title="Edit visit" back={{ label: 'Cancel', to: 'Salon' }} />}><EmptyState title="This isn't here anymore." body="This visit is gone." action={{ label: 'Back', onPress: () => back('Salon') }} /></Screen>;

  const toggle = (s: string) => up({ services: v.services.includes(s) ? v.services.filter((x) => x !== s) : [...v.services, s] });
  const photo = async (k: PhotoSlot) => {
    const r = await pickPhotos({ feature: 'salon', draftId, max: 1 });
    if (!r.ok) { if (r.reason !== 'cancelled') setError('Could not add the photo.'); return; }
    up({ photos: { ...v.photos, [k]: r.value[0] ?? null } });
  };
  const stepWeeks = (d: number) => up({ repeatWeeks: Math.max(1, Math.min(26, v.repeatWeeks + d)) });

  const onSave = async () => {
    let money = null;
    if (price.trim()) {
      money = parseMoney(price, currency);
      if (!money) return setError('Enter the price as a number.');
    }
    if (v.date > today) return setError('That day has not happened yet.');
    const saved = useSalon.getState().save(existing ? { ...v, price: money, id: existing.id } : { ...v, price: money });
    await commitDraft(draftId).catch(() => ({}));
    setDirty(false);
    go('SalonVisit', { id: saved.id });
  };

  return (
    <Screen gap={12}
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
      <Card><DateField label="Date" value={v.date} onChange={(d) => up({ date: d })} max={today} /></Card>
      <Card padH={16} padV={14}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>What you got. {v.services.length} picked</T>
        <Chips options={SERVICES} values={v.services} onToggle={toggle} />
      </Card>
      <Card padH={20} padV={16}>
        <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>Exactly what was done</T>
        <Field value={v.exactText} onChangeText={(exactText) => up({ exactText })} multiline size={19} lh={32} placeholder="Write it as you would say it" accessibilityLabel="Exactly what was done" style={{ minHeight: 64 }} />
      </Card>
      <RowsCard>
        <EditRow first title="Place" value={v.place} onChangeText={(place) => up({ place })} placeholder="Add" />
        <EditRow title="Barber" value={v.barber} onChangeText={(barber) => up({ barber })} placeholder="Add" />
        <EditRow title="Paid" value={price} prefix={currency} onChangeText={(s) => { setPrice(s.replace(/[^\d.,]/g, '')); setDirty(true); setError(''); }} placeholder="0" keyboardType="decimal-pad" />
        <Pressable onPress={() => up({ tipped: !v.tipped })} accessibilityRole="switch" accessibilityState={{ checked: v.tipped }} accessibilityLabel="Tipped"
          style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={{ flex: 1 }}>Tipped</T><T size={15} color="sub">{v.tipped ? 'On' : 'Off'}</T>
        </Pressable>
        <View style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: c.line }}>
          <T lh={22} style={{ flex: 1 }}>Next visit in</T>
          <Pressable onPress={() => stepWeeks(-1)} accessibilityRole="button" accessibilityLabel="Fewer weeks" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>−</T></Pressable>
          <T w={600} center style={{ minWidth: 80 }}>{`${v.repeatWeeks} ${v.repeatWeeks === 1 ? 'week' : 'weeks'}`}</T>
          <Pressable onPress={() => stepWeeks(1)} accessibilityRole="button" accessibilityLabel="More weeks" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}><T size={22}>+</T></Pressable>
        </View>
        <View style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line }}>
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
      </RowsCard>
      {error ? <T size={15} lh={20} color="danger" accessibilityLiveRegion="polite" style={{ marginHorizontal: 4 }}>{error}</T> : null}
      <ConfirmSheet open={discard} title="Discard changes?" confirmLabel="Discard" cancelLabel="Keep editing" danger onCancel={() => setDiscard(false)}
        onConfirm={() => { setDiscard(false); void discardDraft(draftId); back('Salon'); }} />
    </Screen>
  );
}
