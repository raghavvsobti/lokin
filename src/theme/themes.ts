import { dark as bodegaDark, light as bodegaLight, type Palette } from './palette';
import { PAID_THEMES } from './paid';
import { skin, type ThemeDef } from './skin';

export type { HeroSet } from './skin';
export type { ThemeDef } from './skin';

export const THEMES = {
  bodega: {
    label: 'Bodega', blurb: 'Bone paper, tomato, corner shop energy',
    light: bodegaLight, dark: bodegaDark,
    hero: { pop: '#ff5c39', rose: '#f6a9bd', sky: '#92c7ff', butter: '#ffd447', sand: '#f0c892', mint: '#8fe0b0' },
  },
  matcha: {
    label: 'Matcha', blurb: 'Oat milk paper, deep green ink',
    light: skin(bodegaLight, { paper: '#e9ecdd', card: '#f7f8ee', ink: '#14200f', sub: '#56614a', line: '#d2d8bf', fill: '#dde3ca', tint: '#2f6b1f', onink: '#f7f8ee', pop: '#8fcf4a' }, false),
    dark: skin(bodegaDark, { paper: '#0c100a', card: '#171d13', ink: '#eef2e2', sub: '#a0aa90', line: '#2c3525', fill: '#222a1c', tint: '#b4e672', onink: '#14200f', pop: '#8fcf4a' }, true),
    hero: { pop: '#9bd45a', rose: '#f2b7a6', sky: '#a5d6c8', butter: '#e9de6b', sand: '#d9c9a0', mint: '#b9e3a1' },
  },
  blueprint: {
    label: 'Blueprint', blurb: 'Graph paper, ballpoint blue',
    light: skin(bodegaLight, { paper: '#e6ebf2', card: '#f6f8fb', ink: '#0f1626', sub: '#515c70', line: '#cdd6e3', fill: '#d9e1ec', tint: '#1f46c7', onink: '#f6f8fb', pop: '#5b8cff' }, false),
    dark: skin(bodegaDark, { paper: '#090c12', card: '#141925', ink: '#e9eef8', sub: '#9aa6ba', line: '#283044', fill: '#1d2434', tint: '#8fb1ff', onink: '#0f1626', pop: '#5b8cff' }, true),
    hero: { pop: '#6f9bff', rose: '#f3aeb6', sky: '#9fd8f2', butter: '#ffd866', sand: '#d6cdb8', mint: '#93e0c2' },
  },
  bubblegum: {
    label: 'Bubblegum', blurb: 'Loud pink, zero apologies',
    light: skin(bodegaLight, { paper: '#f6e4e9', card: '#fdf5f7', ink: '#22101a', sub: '#6e4f5c', line: '#ebccd6', fill: '#f0d6de', tint: '#c2185b', onink: '#fdf5f7', pop: '#ff5c9a' }, false),
    dark: skin(bodegaDark, { paper: '#12090d', card: '#20131a', ink: '#f9eaf0', sub: '#b99aa8', line: '#3a2631', fill: '#2c1b24', tint: '#ff8fba', onink: '#22101a', pop: '#ff5c9a' }, true),
    hero: { pop: '#ff7bab', rose: '#ffb3c7', sky: '#a9c8ff', butter: '#ffe066', sand: '#f3c9a8', mint: '#9be7c4' },
  },
  newsprint: {
    label: 'Newsprint', blurb: 'Black, white and one highlighter', belly: '#f8f8f6',
    light: skin(bodegaLight, { paper: '#e9e9e6', card: '#f8f8f6', ink: '#111111', sub: '#565654', line: '#d3d3cf', fill: '#dededa', tint: '#111111', onink: '#f8f8f6', pop: '#ffe100' }, false),
    dark: skin(bodegaDark, { paper: '#0a0a0a', card: '#171717', ink: '#f2f2ef', sub: '#a3a3a0', line: '#2e2e2e', fill: '#222222', tint: '#ffe100', onink: '#111111', pop: '#ffe100' }, true),
    hero: { pop: '#ffe100', rose: '#e8e8e4', sky: '#cfd8dc', butter: '#fff27a', sand: '#dcd8cf', mint: '#d7e4d2' },
  },
  slate: {
    label: 'Slate', blurb: 'Clean and quiet. Cool grey, blue accent', pro: true,
    light: skin(bodegaLight, { paper: '#f3f4f7', card: '#ffffff', ink: '#111827', sub: '#5b6474', line: '#e2e5eb', fill: '#eceef3', tint: '#2456c8', onink: '#ffffff', pop: '#2f66d8' }, false),
    dark: skin(bodegaDark, { paper: '#0b0d12', card: '#151821', ink: '#edf0f6', sub: '#9aa3b4', line: '#262b38', fill: '#1d212c', tint: '#8fb4ff', onink: '#111827', pop: '#6f9df0' }, true),
    hero: { pop: '#d6e2f8', rose: '#e6e9f0', sky: '#e0e5ee', butter: '#e9ecf2', sand: '#e3e7ee', mint: '#dce1ec' },
  },
  graphite: {
    label: 'Graphite', blurb: 'Neutral greys, one amber accent', pro: true,
    light: skin(bodegaLight, { paper: '#f2f2f1', card: '#ffffff', ink: '#18181b', sub: '#5f5f66', line: '#e3e3e1', fill: '#ebebe9', tint: '#8a5a00', onink: '#ffffff', pop: '#e0a030' }, false),
    dark: skin(bodegaDark, { paper: '#0c0c0d', card: '#18181a', ink: '#f1f1f0', sub: '#a1a1a8', line: '#2a2a2d', fill: '#202023', tint: '#f0bb5c', onink: '#18181b', pop: '#e0a030' }, true),
    hero: { pop: '#f1dfbd', rose: '#e6e6e4', sky: '#e0e0de', butter: '#e9e9e7', sand: '#e3e3e1', mint: '#dcdcda' },
  },
  linen: {
    label: 'Linen', blurb: 'Warm white, deep green. Boardroom calm', pro: true,
    light: skin(bodegaLight, { paper: '#f4f1ea', card: '#fdfcf9', ink: '#1c1b18', sub: '#625e55', line: '#e4dfd3', fill: '#ece8dd', tint: '#1f5a45', onink: '#fdfcf9', pop: '#2f7a5f' }, false),
    dark: skin(bodegaDark, { paper: '#0d0d0b', card: '#191916', ink: '#f2efe8', sub: '#a8a498', line: '#2c2b26', fill: '#22211d', tint: '#8fd0b4', onink: '#1c1b18', pop: '#5fae90' }, true),
    hero: { pop: '#cfe3d9', rose: '#eae5d9', sky: '#e4dfd2', butter: '#ece8dc', sand: '#e6e1d5', mint: '#dfdacd' },
  },
} as const satisfies Record<string, ThemeDef>;

export type ThemeName = keyof typeof THEMES;
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[];

/** The theme for a saved name: one of the eight free ones, or one bought in the Spark shop. Anything unknown is Bodega. */
export const themeOf = (name: string | null | undefined): ThemeDef => (name && name in THEMES ? THEMES[name as ThemeName] : name && name in PAID_THEMES ? PAID_THEMES[name]! : THEMES.bodega);
