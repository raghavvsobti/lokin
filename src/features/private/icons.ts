/** The 12 neutral icons a tracker can wear. Inner markup of a 24x24 line icon, for `Icon d`. */
export const TRACKER_ICONS = ['dot', 'lock', 'leaf', 'cup', 'glass', 'cigarette', 'phone', 'game', 'candy', 'pill', 'moon', 'star'] as const;
export type TrackerIcon = (typeof TRACKER_ICONS)[number];

export const ICON_PATH: Record<TrackerIcon, string> = {
  dot: '<circle cx="12" cy="12" r="4.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19c3-4 6-6 9-8"/>',
  cup: '<path d="M5 8h11v6a5 5 0 01-5 5h-1a5 5 0 01-5-5z"/><path d="M16 10h2a2 2 0 010 4h-2M9 3v2M12 3v2"/>',
  glass: '<path d="M7 4h10l-1.500 15a1 1 0 01-1 1h-5a1 1 0 01-1-1z"/><path d="M7.500 10h9"/>',
  cigarette: '<rect x="3" y="14" width="14" height="4" rx="1"/><path d="M13 14v4M20 14v4M18 4c-1.500 2 1.500 3 0 5"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M11 18h2"/>',
  game: '<rect x="3" y="8" width="18" height="10" rx="5"/><path d="M8 11v4M6 13h4M16 12h.01M18 14h.01"/>',
  candy: '<circle cx="12" cy="12" r="4"/><path d="M8.500 9.500L4 7v5M15.500 14.500L20 17v-5"/>',
  pill: '<rect x="3.500" y="8.500" width="17" height="7" rx="3.500" transform="rotate(-35 12 12)"/><path d="M9.500 9.500l5 5"/>',
  moon: '<path d="M20 14.500A8 8 0 019.500 4 8 8 0 1020 14.500z"/>',
  star: '<path d="M12 4l2.400 5 5.400.7-4 3.800 1 5.400L12 16.200 7.200 18.900l1-5.400-4-3.800 5.400-.7z"/>',
};

/** What a screen reader says for each icon. */
export const ICON_LABEL: Record<TrackerIcon, string> = {
  dot: 'Dot', lock: 'Lock', leaf: 'Leaf', cup: 'Cup', glass: 'Glass', cigarette: 'Cigarette', phone: 'Phone', game: 'Game', candy: 'Candy', pill: 'Pill', moon: 'Moon', star: 'Star',
};

export const iconPath = (k: string): string => ICON_PATH[k as TrackerIcon] ?? ICON_PATH.dot;

/** Ideas shown as chips when adding a tracker. */
export const SUGGESTIONS = ['Private log', 'Cigarettes', 'Vaping', 'Alcohol', 'Sugar', 'Junk food', 'Gaming', 'Doomscrolling'] as const;
export const SUGGESTION_ICON: Record<(typeof SUGGESTIONS)[number], TrackerIcon> = {
  'Private log': 'dot', Cigarettes: 'cigarette', Vaping: 'cigarette', Alcohol: 'glass', Sugar: 'candy', 'Junk food': 'candy', Gaming: 'game', Doomscrolling: 'phone',
};
