import type { AccessibilityRole, StyleProp, TextStyle } from 'react-native';

import { T } from './text';

export type SandTextProps = {
  children: string;
  size: number;
  lh: number;
  w?: 700 | 800;
  color?: string;
  em?: number;
  accessibilityRole?: AccessibilityRole;
  style?: StyleProp<TextStyle>;
};

/** Web and tests: the title as plain text. Android draws it as sand with Skia (sand-text.native.tsx). */
export function SandText({ children, size, lh, w = 800, color, em, accessibilityRole, style }: SandTextProps) {
  return <T size={size} lh={lh} w={w} title color={color} em={em} accessibilityRole={accessibilityRole} style={style}>{children}</T>;
}
