import { View } from 'react-native';

import { go } from '@/lib/routes';
import { DAYS, daysUntil, dayMonth, relDay } from '@/features/stash/dates';
import { ClothPic } from '@/features/wardrobe/art';
import { OCCASIONS, fitLabel, inWash, useWardrobe, type Cloth } from '@/features/wardrobe/store';
import { Card, Group, H2, Header, IconBtn, Note, Screen, Section } from '@/ui';

/** Artboard: design/screens/Outfit.dc.html */

const placeText = (p: string) => ((OCCASIONS as readonly string[]).includes(p) ? p.toLowerCase() : p);

function backText(iso: string) {
  const n = daysUntil(iso);
  if (n <= 0) return 'Back today';
  return `Back on ${DAYS[new Date(iso).getDay()]}`;
}

export default function Outfit() {
  const items = useWardrobe((s) => s.items);
  const fits = useWardrobe((s) => s.fits);
  const [top, ...rest] = fits;
  const pieces = top ? top.items.map((id) => items.find((i) => i.id === id)).filter((x): x is Cloth => !!x).slice(0, 3) : [];
  const wash = items.filter((i) => inWash(i));

  return (
    <Screen tab="stuff" header={<Header title="Fit check" back={{ label: 'The drip', to: 'Wardrobe' }} right={<IconBtn icon="plus" label="Log outfit" to="FitAdd" />} />}>
      {top ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
            {pieces.map((p) => <ClothPic key={p.id} cat={p.cat} color={p.color} photo={p.photos[0]} box={100} art={100} bg="transparent" />)}
          </View>
          <H2 title={`${relDay(top.date)}, ${placeText(top.place)}`} right={top.times === 1 ? 'First time' : `Worn ${top.times} times`} />
        </Card>
      ) : (
        <Note>No fits yet. Tap + to log what you wore.</Note>
      )}
      {rest.length ? <Group rows={rest.map((f) => ({ key: f.id, title: fitLabel(f, items), sub: f.place, trail: dayMonth(f.date) }))} /> : null}
      {wash.length ? <Section title="In the laundry" /> : null}
      {wash.length ? <Group rows={wash.map((i) => ({ key: i.id, title: i.name, trail: backText(i.washUntil!), onPress: () => go('ClothItem', { id: i.id }) }))} /> : null}
    </Screen>
  );
}
