import { View } from 'react-native';

import { FROM_ABOVE, MARK_ART } from '@/features/habits/Road';
import { STYLES } from '@/features/today/confetti';
import { HERO } from '@/theme';
import { PAID_THEMES } from '@/theme/paid';
import { Art } from '@/ui';

import { itemOf, type ItemId } from './items';

const INK = '#17140f';
const FREEZE = `<g fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M24 4v40M7 14l34 20M41 14 7 34"/><path d="M18 8l6 5 6-5M18 40l6-5 6 5M5 22l8 1-2 8M43 22l-8 1 2 8M5 26l8-1-2-8M43 26l-8-1 2-8" stroke-width="2.4"/></g><circle cx="24" cy="24" r="5" fill="#fbf8f1" stroke="${INK}" stroke-width="2.6"/>`;
const BOOST = `<path d="M27 3 9 27h12l-4 18 22-26H26z" fill="#ff5c39" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
const REPAIR = `<path d="M10 24a14 14 0 0 1 26-7M38 8v10H28M38 24a14 14 0 0 1-26 7M10 40V30h10" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
const REST = `<path d="M32 6a18 18 0 1 0 10 28A14 14 0 0 1 32 6z" fill="#fbf8f1" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M36 10v6M33 13h6" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
const MYSTERY = `<rect x="8" y="16" width="32" height="26" rx="4" fill="#fbf8f1" stroke="${INK}" stroke-width="3"/><path d="M8 24h32M24 16v8" stroke="${INK}" stroke-width="3"/><path d="M19 8c0-3 2-4 5-4s5 1.500 5 4" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const NOTE = `<path d="M18 36V10l18-4v26" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13" cy="36" r="5" fill="${INK}"/><circle cx="31" cy="32" r="5" fill="${INK}"/>`;
const SKIES: Record<string, string> = {
  aurora: `<path d="M4 18C16 6 28 28 44 14M4 28C16 16 28 38 44 24" fill="none" stroke="#2fbf7f" stroke-width="5" stroke-linecap="round"/><path d="M4 36C16 26 28 44 44 34" fill="none" stroke="#8a6cff" stroke-width="4" stroke-linecap="round"/>`,
  rain: `<g stroke="#2f6fb5" stroke-width="3.5" stroke-linecap="round"><path d="M12 8l-4 12M24 14l-4 12M36 8l-4 12M18 28l-4 12M32 30l-4 12"/></g>`,
  city: `<rect x="5" y="22" width="12" height="22" fill="#1b2140"/><rect x="19" y="10" width="12" height="34" fill="#2c3466"/><rect x="33" y="26" width="11" height="18" fill="#1b2140"/><g fill="#ffd978"><rect x="8" y="27" width="3" height="3"/><rect x="8" y="34" width="3" height="3"/><rect x="23" y="16" width="3" height="3"/><rect x="23" y="24" width="3" height="3"/><rect x="23" y="32" width="3" height="3"/><rect x="36" y="31" width="3" height="3"/></g>`,
};

/** Sticker colour behind each picture. */
const BG = (id: string): string => {
  const item = itemOf(id);
  if (id === 'freeze' || item?.slot === 'sky') return HERO.sky;
  if (id === 'boost' || id === 'star') return HERO.butter;
  if (id === 'bike' || item?.kind === 'rest') return HERO.mint;
  if (id === 'auto' || item?.slot === 'sound') return HERO.sand;
  if (id === 'rocket' || id === 'heart' || item?.kind === 'repair') return HERO.rose;
  if (item?.kind === 'mystery') return HERO.butter;
  if (item?.slot === 'confetti') return HERO.mint;
  return HERO.sand;
};

function themeDots(key: string): string {
  const h = PAID_THEMES[key]?.hero;
  const cols = h ? [h.pop, h.butter, h.mint, h.sky] : ['#ddd', '#ccc', '#bbb', '#aaa'];
  return cols.map((c, i) => `<circle cx="${14 + (i % 2) * 20}" cy="${14 + Math.floor(i / 2) * 20}" r="8" fill="${c}" stroke="${INK}" stroke-width="2.4"/>`).join('');
}

function confettiBits(key: string): string {
  const colors = STYLES[key]?.colors ?? STYLES.classic!.colors;
  return colors.slice(0, 5).map((c, i) => `<rect x="${6 + (i * 9) % 34}" y="${8 + ((i * 13) % 30)}" width="8" height="8" rx="${key === 'stars' || key === 'hearts' ? 4 : 1.500}" fill="${c}" stroke="${INK}" stroke-width="1.8" transform="rotate(${i * 27} ${10 + (i * 9) % 34} ${12 + ((i * 13) % 30)})"/>`).join('');
}

/** The picture of one shop item on a round sticker. */
export function ShopArt({ id, size = 72 }: { id: ItemId; size?: number }) {
  const inner = Math.round(size * 0.62);
  const item = itemOf(id);
  const key = id.includes(':') ? id.slice(id.indexOf(':') + 1) : id;
  const ride = id === 'bike' || id === 'auto' || id === 'rocket' ? FROM_ABOVE[id] : undefined;
  const xml = id === 'freeze' ? FREEZE : id === 'boost' ? BOOST : item?.kind === 'repair' ? REPAIR : item?.kind === 'rest' ? REST : item?.kind === 'mystery' ? MYSTERY
    : item?.slot === 'sound' ? NOTE : item?.slot === 'sky' ? SKIES[key] : item?.slot === 'theme' ? themeDots(key) : item?.slot === 'confetti' ? confettiBits(key) : null;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: 22, backgroundColor: BG(id), borderWidth: 2.5, borderColor: INK, alignItems: 'center', justifyContent: 'center' }}>
      {ride ? <Art xml={ride} w={Math.round(inner * 0.67)} h={inner} viewBox="0 0 40 60" /> : null}
      {xml ? <Art xml={xml} size={inner} viewBox="0 0 48 48" /> : null}
      {id === 'star' || id === 'heart' ? <Art xml={MARK_ART[id]} size={inner} viewBox="0 0 24 24" /> : null}
    </View>
  );
}
