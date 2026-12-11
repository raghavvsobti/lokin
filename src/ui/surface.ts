import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

// flexDirection and flexWrap lay out the children, so they stay on the body.
const OUTER = /^(margin|flex$|flexGrow|flexShrink|flexBasis|alignSelf|width$|height$|min|max|position|top$|left$|right$|bottom$|zIndex|transform|aspectRatio|opacity|start$|end$)/;

/**
 * Surfaces draw a hard offset shadow behind a clipped body, so a caller's style has two homes:
 * layout keys (margin, flex, size, position, transform) go on the outer wrapper, everything
 * else (padding, gap, alignment, colors) stays on the painted body.
 */
export function splitStyle(style: StyleProp<ViewStyle>): { outer: ViewStyle; inner: ViewStyle } {
  const flat = (StyleSheet.flatten(style) ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = {};
  for (const k of Object.keys(flat)) (OUTER.test(k) ? outer : inner)[k] = flat[k];
  return { outer: outer as ViewStyle, inner: inner as ViewStyle };
}
