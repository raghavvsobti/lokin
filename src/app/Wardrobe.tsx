import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import { uriOf } from '@/lib/media';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { plural } from '@/lib/format';
import { Rise, Springy } from '@/features/fx/motion';
import { BtnRow, shareText, tick } from '@/features/stash/parts';
import { ClothPic } from '@/features/wardrobe/art';
import { leastWorn, wardrobeText } from '@/features/wardrobe/logic';
import { CAT_PLURAL, TILE_ORDER, clothStats, colorName, inWash, liveItems, pieces, useWardrobe, type Cloth, type ClothCat } from '@/features/wardrobe/store';
import { ON_HERO, TINT, useTheme } from '@/theme';
import { Btn, EmptyState, Field, Grid, Group, Header, Icon, IconBtn, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Wardrobe.dc.html */

const SEARCH_AFTER = 8;

function Thumb({ item }: { item: Cloth }) {
  const photo = item.photos[0];
  if (!photo) return <Icon name="shirt" size={22} />;
  return <Image source={{ uri: uriOf(photo) }} style={{ width: 40, height: 40, borderRadius: 10 }} contentFit="cover" accessibilityLabel="" />;
}

export default function Wardrobe() {
  const { c, dark } = useTheme();
  const all = useWardrobe((s) => s.items);
  const wears = useWardrobe((s) => s.wears);
  const fits = useWardrobe((s) => s.fits);
  const today = useDayKey();
  const [cat, setCat] = useState<ClothCat | null>(null);
  const [copied, setCopied] = useState(false);
  const [q, setQ] = useState('');

  const items = liveItems(all);
  const total = pieces(items);

  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const tiles = TILE_ORDER.filter((k) => k !== 'Other' || items.some((i) => i.cat === 'Other'));
  const wash = items.filter((i) => inWash(i, today)).length;
  const inCat = cat ? items.filter((i) => i.cat === cat) : [];
  const shown = inCat
    .filter((i) => !q.trim() || i.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (clothStats(b, wears, fits).lastWorn ?? 0) - (clothStats(a, wears, fits).lastWorn ?? 0) || a.name.localeCompare(b.name));
  const least = cat ? [] : leastWorn(items, wears, fits, 3, today).map((x) => items.find((i) => i.id === x.id)!).filter(Boolean);

  const copy = async () => {
    await Clipboard.setStringAsync(wardrobeText(items, wears, fits, today));
    tick();
    setCopied(true);
    AccessibilityInfo.announceForAccessibility('Copied to clipboard');
  };

  const sub = (i: Cloth) => (inWash(i, today) ? 'In the wash' : [i.size, colorName(i.color).toLowerCase(), i.count > 1 ? `${i.count} of them` : ''].filter(Boolean).join(', '));
  const row = (i: Cloth, extra?: string): RowSpec => ({ key: i.id, lead: <Thumb item={i} />, title: i.name, sub: extra ?? sub(i), chevron: true, onPress: () => go('ClothItem', { id: i.id }) });

  const rows: RowSpec[] = cat ? shown.map((i) => row(i)) : least.map((i) => row(i, `Not worn lately. ${sub(i)}`));
  const fitRow: RowSpec = { key: 'fit', lead: <Icon name="shirt" size={22} />, title: 'Fit check', sub: wash ? `${wash} in the wash` : 'All clean', chevron: true, to: 'Outfit' };

  return (
    <Screen tab="stuff" header={<Header title="The drip" sub={plural(total, 'piece')} back={{ label: 'Stash', to: 'Things' }} right={<IconBtn icon="plus" label="Add item" to="ClothPhotos" />} />}>
      {!items.length ? (
        <EmptyState icon="shirt" title="Nothing in the drip yet" body="Add a piece. Photo, name, done." action={{ label: 'Add a piece', to: 'ClothPhotos' }} />
      ) : null}
      {items.length ? <Grid cols={2} gap={12}>
        {tiles.map((k, ti) => {
          const list = items.filter((i) => i.cat === k);
          const n = pieces(list);
          const on = cat === k;
          return (
            <Rise key={k} index={ti} step={45}>
              <Springy onPress={() => { setCat(on ? null : k); setQ(''); }} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${CAT_PLURAL[k]}, ${plural(n, 'piece')}`}
                tilt={ti % 2 ? '1.2deg' : '-1.2deg'} to={0.95}
                style={{ backgroundColor: dark ? c.card : TINT[ti % TINT.length], borderRadius: 24, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, borderWidth: 2, borderColor: on ? c.tint : 'transparent', minHeight: 44 }}>
                <View style={{ alignItems: 'center', marginBottom: 8 }}>
                  <ClothPic cat={k} photo={list.find((i) => i.photos.length)?.photos[0]} box={104} art={104} bg="transparent" />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T w={600} lh={22} color={dark ? 'ink' : ON_HERO}>{CAT_PLURAL[k]}</T>
                  <T lh={22} color={dark ? 'sub' : ON_HERO} accessibilityLabel={plural(n, 'piece')}>{n > 99 ? '99+' : String(n)}</T>
                </View>
              </Springy>
            </Rise>
          );
        })}
      </Grid> : null}
      {items.length ? <Group rows={[fitRow]} /> : null}
      {cat && inCat.length > SEARCH_AFTER ? (
        <View style={{ backgroundColor: c.card, borderRadius: 16, paddingHorizontal: 16, minHeight: 48, justifyContent: 'center' }}>
          <Field value={q} onChangeText={setQ} placeholder={`Search ${CAT_PLURAL[cat].toLowerCase()}`} accessibilityLabel="Search" />
        </View>
      ) : null}
      {!cat && least.length ? <Section title="Worn least" /> : null}
      {rows.length ? <Group rows={rows} /> : null}
      {items.length ? (
        <BtnRow>
          <Btn label={copied ? 'Copied' : 'Copy for AI'} kind="s" onPress={copy} style={{ flex: 1 }} />
          <Btn label="Share list" kind="s" onPress={() => shareText('The drip', wardrobeText(items, wears, fits, today))} style={{ flex: 1 }} />
        </BtnRow>
      ) : null}
    </Screen>
  );
}
