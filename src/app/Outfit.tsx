import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { formatDay, plural, relDay } from '@/lib/format';
import { uriOf } from '@/lib/media';
import { go } from '@/lib/routes';
import { dayKey, useDayKey } from '@/lib/time';
import { ClothPic } from '@/features/wardrobe/art';
import { backText, fitLabel, pieceName } from '@/features/wardrobe/logic';
import { inWash, liveItems, sortedFits, timesWorn, useWardrobe, type Cloth, type Fit } from '@/features/wardrobe/store';
import { Btn, Card, EmptyState, Group, H2, Header, IconBtn, Note, Screen, Section, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Outfit.dc.html */

const timesLabel = (n: number) => (n <= 1 ? 'First time' : `Worn ${n} times`);

export default function Outfit() {
  const { width } = useWindowDimensions();
  const { piece } = useLocalSearchParams<{ piece?: string }>();
  const all = useWardrobe((s) => s.items);
  const allFits = useWardrobe((s) => s.fits);
  const { removeFit, restoreFit, setWash } = useWardrobe.getState();
  const today = useDayKey();
  const [open, setOpen] = useState<Fit | null>(null);

  const items = liveItems(all);
  const filterName = piece ? pieceName(piece, all) : null;
  const fits = sortedFits(allFits).filter((f) => !piece || f.clothIds.includes(piece));
  const [top, ...rest] = fits;
  const shown = (f: Fit): Cloth[] => f.clothIds.map((id) => all.find((i) => i.id === id)).filter((x): x is Cloth => !!x);
  const wash = items.filter((i) => inWash(i, today)).sort((a, b) => (a.washUntil! < b.washUntil! ? -1 : 1));
  const day = (f: Fit) => relDay(dayKey(f.at), today);
  const where = (f: Fit) => f.occasion || 'Fit';
  const headSub = filterName ? `Fits with ${filterName}` : undefined;

  const del = (f: Fit) => {
    removeFit(f.id);
    setOpen(null);
    toast('Fit deleted.', { action: { label: 'Undo', onPress: () => restoreFit(f.id) }, ms: 10_000 });
  };

  const topPieces = top ? shown(top) : [];
  const pic = Math.max(56, Math.min(100, Math.floor((width - 32 - 40 - 8) / 3)));
  return (
    <Screen tab="stuff" header={<Header title="Fit check" sub={headSub} back={{ label: 'The drip', to: 'Wardrobe' }} right={<IconBtn icon="plus" label="Log outfit" to="FitAdd" />} />}>
      {piece ? <Btn label="Show all fits" kind="s" onPress={() => go('Outfit')} /> : null}
      {top ? (
        <Card>
          <View accessible accessibilityLabel={`${day(top)}, ${where(top)}, ${plural(top.clothIds.length, 'piece')}, ${timesLabel(timesWorn(top, allFits))}`}>
            {top.photo ? (
              <Image source={{ uri: uriOf(top.photo) }} style={{ width: '100%', height: 220, borderRadius: 16 }} contentFit="cover" accessibilityLabel="" />
            ) : (
              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4 }}>
                {topPieces.slice(0, 3).map((p) => <ClothPic key={p.id} cat={p.cat} color={p.color || undefined} photo={p.photos[0]} box={pic} art={pic} bg="transparent" />)}
                {topPieces.length > 3 ? <T w={600} color="sub">{`+${topPieces.length - 3}`}</T> : null}
              </View>
            )}
            <H2 title={`${day(top)}, ${where(top).toLowerCase()}`} right={timesLabel(timesWorn(top, allFits))} />
            <T size={14} lh={19} color="sub">{topPieces.map((p) => p.name).join(', ')}</T>
          </View>
        </Card>
      ) : (
        <EmptyState icon="shirt" title="No fits yet" body="Log what you wore. Fire, solid or mid, no judgment." action={{ label: 'Log a fit', to: 'FitAdd' }} />
      )}
      {rest.length ? <Group rows={rest.map((f) => ({ key: f.id, title: fitLabel(f, all), sub: where(f), trail: formatDay(dayKey(f.at), 'short'), onPress: () => setOpen(f) }))} /> : null}
      {wash.length ? <Section title="In the laundry" /> : null}
      {wash.length ? (
        <Group rows={wash.map((i) => ({
          key: i.id, title: i.name, trail: backText(i.washUntil!, today),
          sub: (
            <Pressable onPress={() => setWash(i.id, null)} accessibilityRole="button" accessibilityLabel={`Mark ${i.name} clean`} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T size={15} w={600} color="tint">Mark clean</T>
            </Pressable>
          ),
          onPress: () => go('ClothItem', { id: i.id }),
        }))} />
      ) : null}
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `${day(open)}, ${where(open).toLowerCase()}` : 'Fit'}>
        {open ? (
          <View style={{ gap: 10 }}>
            {open.photo ? <Image source={{ uri: uriOf(open.photo) }} style={{ width: '100%', height: 200, borderRadius: 16 }} contentFit="cover" accessibilityLabel="" /> : null}
            <T color="sub">{formatDay(dayKey(open.at), 'long')}</T>
            <T>{open.clothIds.map((id) => pieceName(id, all)).join(', ')}</T>
            {open.rating ? <T color="sub">{`Rated ${open.rating}`}</T> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Edit" kind="s" onPress={() => { const id = open.id; setOpen(null); go('FitAdd', { fit: id }); }} style={{ flex: 1 }} />
              <Btn label="Delete" kind="s" onPress={() => del(open)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
