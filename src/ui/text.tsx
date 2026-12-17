import { Text, type TextProps, type TextStyle } from 'react-native';

import { F, useTheme, type Palette } from '@/theme';

type W = 400 | 500 | 600 | 700 | 800;

export type TProps = TextProps & {
  /** Font size in px, as on the canvas. Default 17. */
  size?: number;
  /** Line height in px. Default size * 1.3. */
  lh?: number;
  w?: W;
  /** A palette token ('ink', 'sub', 'tint' ...) or a raw color. Default ink. */
  color?: keyof Palette | (string & {});
  /** Gabarito, for screen titles, big numbers and section titles. */
  title?: boolean;
  center?: boolean;
  /** Letter spacing in em, like the canvas (-0.02 for titles). */
  em?: number;
};

const body: Record<W, string> = { 400: F.regular, 500: F.medium, 600: F.semibold, 700: F.bold, 800: F.bold };

export function T({ size = 17, lh, w = 400, color = 'ink', title, center, em, style, ...rest }: TProps) {
  const { c, pro } = useTheme();
  const col = (c as Record<string, string>)[color] ?? color;
  const s: TextStyle = {
    fontSize: size,
    lineHeight: lh ?? Math.round(size * 1.3),
    color: col,
    // Professional themes set titles in Inter, not the rounder Gabarito.
    fontFamily: title ? (pro ? (w >= 700 ? F.bold : F.semibold) : w >= 800 ? F.heavy : w >= 700 ? F.title : F.titleSemi) : body[w],
    textAlign: center ? 'center' : undefined,
    letterSpacing: em ? em * size : undefined,
  };
  return <Text {...rest} style={[s, style]} />;
}
