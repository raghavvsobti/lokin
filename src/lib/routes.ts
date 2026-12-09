import { router } from 'expo-router';

/**
 * Every screen is named after its artboard on the design canvas
 * (design/screens/<Name>.dc.html). Tab roots get short paths.
 */
export const TAB_ROOTS = {
  Main: '/',
  People: '/squad',
  Health: '/glow',
  Cards: '/brain',
  Things: '/stash',
} as const;

export type TabKey = 'today' | 'people' | 'health' | 'learn' | 'stuff';

export const TABS: { key: TabKey; label: string; icon: 'today' | 'people' | 'health' | 'learn' | 'stuff'; root: keyof typeof TAB_ROOTS }[] = [
  { key: 'today', label: 'Today', icon: 'today', root: 'Main' },
  { key: 'people', label: 'Squad', icon: 'people', root: 'People' },
  { key: 'health', label: 'Glow', icon: 'health', root: 'Health' },
  { key: 'learn', label: 'Brain', icon: 'learn', root: 'Cards' },
  { key: 'stuff', label: 'Stash', icon: 'stuff', root: 'Things' },
];

/** Path for a screen named like its artboard, e.g. path('ManifestSession') -> '/ManifestSession'. */
export function path(name: string): string {
  return (TAB_ROOTS as Record<string, string>)[name] ?? `/${name}`;
}

/** Open a screen by artboard name. Tab roots pop back to the existing root. */
export function go(name: string, params?: Record<string, string>) {
  const p = path(name);
  if (p in reverseRoots) router.navigate(p as never);
  else router.push({ pathname: p, params } as never);
}

const reverseRoots = Object.fromEntries(Object.values(TAB_ROOTS).map((v) => [v, true]));

/** Go back, or to a fallback screen when there is no history (deep link, cold start). */
export function back(fallback = 'Main') {
  if (router.canGoBack()) router.back();
  else router.replace(path(fallback) as never);
}
