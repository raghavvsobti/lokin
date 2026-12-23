import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useTheme } from '@/theme';
import { flickInk, flickSvg, TILE_BOX, WORDMARK, wordmarkSvg, type FlickInk } from '@/theme/flick';
import { themeOf } from '@/theme/themes';

/** Flick's colours in the theme on screen. */
export function useFlickInk(): FlickInk {
  const { theme, dark } = useTheme();
  return useMemo(() => flickInk(themeOf(theme), dark), [theme, dark]);
}

const MARK = { x: 13, y: 1.6, w: 38, h: 52.6 } as const;

/** The mark: Flick, in the theme's colours. `tile` draws it on its square, like the home screen icon. */
export function BrandMark({ size, tile }: { size: number; tile?: boolean }) {
  const ink = useFlickInk();
  const xml = useMemo(() => {
    if (!tile) return `<svg viewBox="${MARK.x} ${MARK.y} ${MARK.w} ${MARK.h}" xmlns="http://www.w3.org/2000/svg">${flickSvg(ink)}</svg>`;
    const { x, y, side } = TILE_BOX;
    return `<svg viewBox="${x} ${y} ${side} ${side}" xmlns="http://www.w3.org/2000/svg"><rect x="${x}" y="${y}" width="${side}" height="${side}" rx="${side * 0.27}" fill="${ink.disc}"/>${flickSvg(ink)}</svg>`;
  }, [ink, tile]);
  return <SvgXml xml={xml} width={tile ? size : size * (MARK.w / MARK.h)} height={size} />;
}

/** The word "betterish". `size` is the letter size, as on a text. The word is about 3.8 times as wide. */
export function Wordmark({ size, color, header, style }: { size: number; color?: string; header?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { body } = useFlickInk();
  const ink = color ?? c.ink;
  const { box } = WORDMARK;
  const xml = useMemo(() => `<svg viewBox="${box.x} ${box.y} ${box.w} ${box.h}" xmlns="http://www.w3.org/2000/svg">${wordmarkSvg(ink, body)}</svg>`, [ink, body, box]);
  return (
    <View accessible accessibilityRole={header ? 'header' : 'image'} accessibilityLabel="Betterish" style={style}>
      <SvgXml xml={xml} width={(size * box.w) / 100} height={(size * box.h) / 100} />
    </View>
  );
}
