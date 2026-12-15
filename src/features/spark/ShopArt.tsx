import { View } from 'react-native';

import { FROM_ABOVE, MARK_ART } from '@/features/habits/Road';
import { HERO } from '@/theme';
import { Art } from '@/ui';

import type { ItemId } from './items';

const FREEZE = '<g fill="none" stroke="#17140f" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4v40M7 14l34 20M41 14 7 34"/><path d="M18 8l6 5 6-5M18 40l6-5 6 5M5 22l8 1-2 8M43 22l-8 1 2 8M5 26l8-1-2-8M43 26l-8-1 2-8" stroke-width="2.4"/></g><circle cx="24" cy="24" r="5" fill="#fbf8f1" stroke="#17140f" stroke-width="2.6"/>';
const BOOST = '<path d="M27 3 9 27h12l-4 18 22-26H26z" fill="#ff5c39" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/>';

/** Sticker colour behind each picture. */
const BG = (): Record<ItemId, string> => ({ freeze: HERO.sky, boost: HERO.butter, bike: HERO.mint, auto: HERO.sand, rocket: HERO.rose, star: HERO.butter, heart: HERO.rose });

/** The picture of one shop item on a round sticker. */
export function ShopArt({ id, size = 72 }: { id: ItemId; size?: number }) {
  const inner = Math.round(size * 0.62);
  const ride = id === 'bike' || id === 'auto' || id === 'rocket' ? FROM_ABOVE[id] : undefined;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: 22, backgroundColor: BG()[id], borderWidth: 2.5, borderColor: '#17140f', alignItems: 'center', justifyContent: 'center' }}>
      {ride ? <Art xml={ride} w={Math.round(inner * 0.67)} h={inner} viewBox="0 0 40 60" /> : null}
      {id === 'freeze' ? <Art xml={FREEZE} size={inner} viewBox="0 0 48 48" /> : null}
      {id === 'boost' ? <Art xml={BOOST} size={inner} viewBox="0 0 48 48" /> : null}
      {id === 'star' || id === 'heart' ? <Art xml={MARK_ART[id]} size={inner} viewBox="0 0 24 24" /> : null}
    </View>
  );
}
