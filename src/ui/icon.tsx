import { SvgXml } from 'react-native-svg';

import { useTheme, type Palette } from '@/theme';
import { ICONS, type IconName } from './icon-paths';

export type { IconName };

type Props = {
  name?: IconName;
  /** Inner SVG markup for a one-off 24x24 line icon not in the set. */
  d?: string;
  size?: number;
  color?: keyof Palette | (string & {});
  /** Stroke width. Canvas default 1.7. */
  sw?: number;
};

/** 24x24 line icon from the design canvas (stroke, round caps, no fill). */
export function Icon({ name, d, size = 24, color = 'ink', sw = 1.7 }: Props) {
  const { c } = useTheme();
  const col = (c as Record<string, string>)[color] ?? color;
  const inner = d ?? (name ? ICONS[name] : '');
  const xml = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/**
 * A full illustration taken from the canvas (clothes, gadgets, cups, heads, flames).
 * Pass the inner markup and its viewBox; colors stay as drawn.
 */
export function Art({ xml, size, w, h, viewBox = '0 0 120 120' }: { xml: string; size?: number; w?: number; h?: number; viewBox?: string }) {
  const W = w ?? size ?? 80;
  const H = h ?? size ?? 80;
  return <SvgXml xml={`<svg width="${W}" height="${H}" viewBox="${viewBox}">${xml}</svg>`} width={W} height={H} />;
}
