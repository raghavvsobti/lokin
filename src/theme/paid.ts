/**
 * Themes sold in the Spark shop, 500 to 1,500 Spark. The five free themes stay in `themes.ts` and do not
 * change. A bought theme is worn through the Spark look store (`theme`), not through Settings.
 */
import { dark as bodegaDark, light as bodegaLight, type Palette } from './palette';
import { skin, type ThemeDef } from './skin';

export const PAID_THEMES: Record<string, ThemeDef> = {
  monsoon: {
    label: 'Monsoon', blurb: 'Rain grey paper, deep teal ink',
    light: skin(bodegaLight, { paper: '#dfe8e8', card: '#f1f6f6', ink: '#0e2326', sub: '#46605f', line: '#c3d3d3', fill: '#d0dfdf', tint: '#0f6b73', onink: '#f1f6f6', pop: '#2fa3a8' }, false),
    dark: skin(bodegaDark, { paper: '#091415', card: '#112123', ink: '#e3f1f1', sub: '#96b2b4', line: '#213a3d', fill: '#19302f', tint: '#6fd0d4', onink: '#0e2326', pop: '#2fa3a8' }, true),
    hero: { pop: '#58c0c4', rose: '#f0b5b0', sky: '#9fd0e6', butter: '#e8dc78', sand: '#d5c9a8', mint: '#9fe0c6' },
  },
  chai: {
    label: 'Chai', blurb: 'Milk tea paper, cardamom brown',
    light: skin(bodegaLight, { paper: '#efe1cf', card: '#faf2e6', ink: '#2a160b', sub: '#684733', line: '#dcc7ab', fill: '#e6d2b6', tint: '#8a3b12', onink: '#faf2e6', pop: '#c8742a' }, false),
    dark: skin(bodegaDark, { paper: '#17100b', card: '#241810', ink: '#f6e9d8', sub: '#bfa58a', line: '#3a2a1d', fill: '#2f2217', tint: '#f0a867', onink: '#2a160b', pop: '#d98a3d' }, true),
    hero: { pop: '#e08a3c', rose: '#f0b8a0', sky: '#a8cfe0', butter: '#f2cf6a', sand: '#dcbd90', mint: '#b4dcae' },
  },
  neon: {
    label: 'Midnight neon', blurb: 'Ink blue paper, bright violet',
    light: skin(bodegaLight, { paper: '#e8e6f5', card: '#f6f5fd', ink: '#14112b', sub: '#4f4a76', line: '#d0cdea', fill: '#dcd9f0', tint: '#5a2fd6', onink: '#f6f5fd', pop: '#8b5cff' }, false),
    dark: skin(bodegaDark, { paper: '#0a0818', card: '#151230', ink: '#ece9ff', sub: '#a8a3d6', line: '#2b2656', fill: '#1f1b44', tint: '#b69cff', onink: '#14112b', pop: '#8b5cff' }, true),
    hero: { pop: '#a583ff', rose: '#ffa8d4', sky: '#8fd0ff', butter: '#f5e66a', sand: '#d8cce8', mint: '#8ff0cf' },
  },
  dusk: {
    label: 'Desert dusk', blurb: 'Warm sand paper, burnt orange',
    light: skin(bodegaLight, { paper: '#f2e0cf', card: '#fbf0e4', ink: '#2b150f', sub: '#6a4638', line: '#e3c9b0', fill: '#ecd3ba', tint: '#a83a14', onink: '#fbf0e4', pop: '#e8743b' }, false),
    dark: skin(bodegaDark, { paper: '#170d0a', card: '#251612', ink: '#f7e6d6', sub: '#c3a18c', line: '#3c261d', fill: '#2f1e17', tint: '#ff9a6b', onink: '#2b150f', pop: '#e8743b' }, true),
    hero: { pop: '#f08a55', rose: '#f4aab0', sky: '#b0cce0', butter: '#f5cd6a', sand: '#e6c49a', mint: '#b5d9a8' },
  },
  diwali: {
    label: 'Diwali gold', blurb: 'Deep maroon, lamp gold', belly: '#fcf3de',
    light: skin(bodegaLight, { paper: '#f3e3c4', card: '#fcf3de', ink: '#2a0d12', sub: '#683729', line: '#e1c999', fill: '#ebd5a6', tint: '#8a1c2b', onink: '#fcf3de', pop: '#e3a700' }, false),
    dark: skin(bodegaDark, { paper: '#1c0509', card: '#2c0b12', ink: '#fbe9c0', sub: '#d1a97a', line: '#4a1b22', fill: '#3a121a', tint: '#f7c948', onink: '#2a0d12', pop: '#e3a700' }, true),
    hero: { pop: '#f2b705', rose: '#f0a0a8', sky: '#a8c8e0', butter: '#f7d96a', sand: '#e6c88c', mint: '#b0d8a0' },
  },
};

export const PAID_THEME_IDS: readonly string[] = Object.keys(PAID_THEMES);

export type { Palette };
