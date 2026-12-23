import type { ReactNode } from 'react';
import { View } from 'react-native';

import { HERO, useTheme } from '@/theme';
import { Art, T } from '@/ui';
import { WHATSAPP } from './brand-marks';
import { Springy } from './motion';

/**
 * The ways to reach a person, as a row of round marks you know at a glance: WhatsApp in its own
 * green with its own mark, a blue phone for a SIM call, Botim, and a ticked speech bubble for
 * "We spoke". One look, not four words to read.
 */
export type MarkKind = 'whatsapp' | 'call' | 'botim' | 'spoke';

const BOX = '0 0 24 24';
const INK = '#17140f';
/** The blue of a phone app. Far from WhatsApp's green, so the two never blur. */
const CALL_BLUE = '#2f7df6';
const HANDSET = 'M7 3.5l3 4.5-2 2.5c1.2 2.5 3 4.3 5.5 5.5l2.5-2 4.5 3c-.3 2.5-2 3.5-4 3.5C10 20 4 14 3.5 7.5c0-2 1-3.7 3.5-4z';
const BUBBLE = 'M20 11.5a8 8 0 01-11.8 7L4 20l1.5-4.2A8 8 0 1120 11.5z';
const TICK = 'M8.3 11.6l2.6 2.6 4.8-5.4';

/**
 * One round mark. `ink` and `on` colour the plain ones: pass the hero's ink on a hero, leave them
 * out elsewhere. Botim has no mark in the icon set we take marks from, so it shows its initial.
 */
export function AppMark({ kind, size = 48, ink, on }: { kind: MarkKind; size?: number; ink?: string; on?: string }) {
  const { c } = useTheme();
  const fg = ink ?? c.ink;
  const bg = on ?? c.onink;
  const g = Math.round(size * 0.56);
  const disc = (fill: string, child: ReactNode) => (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' }}>{child}</View>
  );
  if (kind === 'whatsapp') return disc(WHATSAPP.hex, <Art viewBox={BOX} size={Math.round(size * 0.6)} xml={`<path fill="#fff" d="${WHATSAPP.path}"/>`} />);
  if (kind === 'call') return disc(CALL_BLUE, <Art viewBox={BOX} size={g} xml={`<path fill="#fff" stroke="#fff" stroke-width="1.2" stroke-linejoin="round" d="${HANDSET}"/>`} />);
  if (kind === 'botim') return disc(fg, <T size={Math.round(size * 0.46)} lh={Math.round(size * 0.56)} w={800} title color={bg}>B</T>);
  return disc(HERO.butter, <Art viewBox={BOX} size={Math.round(size * 0.62)} xml={`<path fill="${INK}" d="${BUBBLE}"/><path fill="none" stroke="${HERO.butter}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="${TICK}"/>`} />);
}

export type ActionKeySpec = { kind: MarkKind; title: string; /** What a screen reader says. */ says: string; hint?: string; onPress: () => void };

/** One key: the mark, its name under it. The whole column is the button, so the target is well past 44. */
export function ActionKey({ kind, title, says, hint, onPress, ink, on }: ActionKeySpec & { ink?: string; on?: string }) {
  return (
    <Springy onPress={onPress} accessibilityRole="button" accessibilityLabel={says} accessibilityHint={hint}
      style={{ flexGrow: 1, flexBasis: 64, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 2 }}>
      <AppMark kind={kind} ink={ink} on={on} />
      <T size={12} lh={16} w={700} center>{title}</T>
    </Springy>
  );
}
