import { View } from 'react-native';

import { go } from '@/lib/routes';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { useBp } from '@/features/bento/Grid';
import { Icon, Press, T, toast } from '@/ui';

import type { Area, Feature } from './catalog';
import { useDiscover } from './store';

/** One colour per area, from the hero set, so each section reads at a glance. */
export const AREA_HERO: Record<Area, keyof typeof HERO> = { today: 'sky', people: 'rose', health: 'mint', learn: 'butter', stuff: 'sand', app: 'pop' };

/** Hold a tile: pin it or unpin it, and say so. */
export function pinToggle(f: Feature): void {
  const { pins, togglePin } = useDiscover.getState();
  const was = pins.includes(f.id);
  if (!togglePin(f.id)) { toast('Six pins is the limit. Unpin one first.'); return; }
  toast(was ? `Unpinned ${f.name}` : `Pinned ${f.name}`);
}

/** One place: icon and name on an area-coloured sticker. Tap opens it, hold pins it. */
function Tile({ f, pinned, w }: { f: Feature; pinned: boolean; w: string }) {
  const { c, dark, pro } = useTheme();
  return (
    <Press onPress={() => go(f.id)} onLongPress={() => pinToggle(f)} delayLongPress={350} to={0.95}
      accessibilityRole="button" accessibilityLabel={`${f.name}, ${f.line}`}
      accessibilityHint={pinned ? 'Hold to unpin it from Today.' : 'Hold to pin it to Today.'}
      style={{ width: w as `${number}%`, padding: 4 }}>
      <View style={{ flexGrow: 1, minHeight: 92, borderRadius: pro ? 14 : 22, padding: pro ? 10 : 8, gap: 8, backgroundColor: pro ? c.card : HERO[AREA_HERO[f.area]], ...(pro ? { borderWidth: 1, borderColor: c.line } : { borderWidth: 2.5, borderColor: dark ? c.line : '#ffffff', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2 }) }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ width: 36, height: 36, borderRadius: pro ? 10 : 18, backgroundColor: pro ? c.fill : 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={f.icon} size={20} color={pro ? c.ink : ON_HERO} />
          </View>
          {pinned ? <View testID={`pinmark-${f.id}`} style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: pro ? c.pop : ON_HERO, alignItems: 'center', justifyContent: 'center' }}><Icon name="pin" size={13} color="#ffffff" /></View> : null}
        </View>
        <T size={13} lh={17} w={600} color={pro ? 'ink' : ON_HERO} maxFontSizeMultiplier={1.15}>{f.name}</T>
      </View>
    </Press>
  );
}

/** Three columns of tiles. They wrap by width percentage, so 320 wide and big fonts both work. */
export function MoreGrid({ items, pins }: { items: readonly Feature[]; pins: readonly string[] }) {
  // Tablet 4 to a row, desktop 5, wide 6. A phone keeps 3.
  const bp = useBp();
  const w = bp === 'wide' ? '16.6667%' : bp === 'desktop' ? '20%' : bp === 'tablet' ? '25%' : '33.3333%';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
      {items.map((f) => <Tile key={f.id} f={f} pinned={pins.includes(f.id)} w={w} />)}
    </View>
  );
}
