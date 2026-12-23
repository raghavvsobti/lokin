import { Icon, Art, Flame } from '@/ui';

import type { DoneMark, Traveler } from './look';

/** The small blue flame that shows after three on-time ticks in a row. */
export const BLUE_FLAME = '<path d="M12 2c1 5 7 8 7 15a7 7 0 0 1-14 0c0-3 2-5 3-7 .5 2 1.500 3 2.500 3C10 9 10.500 5 12 2z" fill="#3d8bff" stroke="#17140f" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 13c.6 2.500 3 3.500 3 6.500a3 3 0 0 1-6 0c0-1.500 1-2.500 1.500-3.500.5.800 1 1.200 1.500 1.200 0-1.200 0-2.500 0-4.200z" fill="#bfe0ff"/>';
export const RUNNER = '<circle cx="36" cy="12" r="8" fill="#17140f"/><path d="M33 23 26 40l10 8-4 15" fill="none" stroke="#17140f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M26 40 14 46 8 60" fill="none" stroke="#17140f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 26l11 7 9-5" fill="none" stroke="#ff5c39" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M31 26 19 29l-4-9" fill="none" stroke="#ff5c39" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
// Seen from above, nose down, so it can turn with the road.
const CAR = '<rect x="3" y="9" width="6" height="12" rx="3" fill="#17140f"/><rect x="31" y="9" width="6" height="12" rx="3" fill="#17140f"/><rect x="3" y="39" width="6" height="12" rx="3" fill="#17140f"/><rect x="31" y="39" width="6" height="12" rx="3" fill="#17140f"/><rect x="6" y="3" width="28" height="54" rx="11" fill="#ff5c39" stroke="#17140f" stroke-width="3"/><path d="M11 36h18l-2 9H13z" fill="#fbf8f1" stroke="#17140f" stroke-width="2.4" stroke-linejoin="round"/><path d="M13 17h14l1 7H12z" fill="#fbf8f1" stroke="#17140f" stroke-width="2.4" stroke-linejoin="round"/><circle cx="13" cy="53" r="2" fill="#ffd447"/><circle cx="27" cy="53" r="2" fill="#ffd447"/>';
// The bought rides are drawn the same way: seen from above, nose down, so they turn with the road.
const BIKE = '<rect x="16" y="2" width="8" height="19" rx="4" fill="#17140f"/><rect x="16" y="39" width="8" height="19" rx="4" fill="#17140f"/><rect x="18.5" y="14" width="3" height="32" rx="1.5" fill="#ff5c39" stroke="#17140f" stroke-width="2"/><path d="M13 31 8 41M27 31l5 10" fill="none" stroke="#17140f" stroke-width="3.4" stroke-linecap="round"/><rect x="4" y="40" width="32" height="5" rx="2.5" fill="#17140f"/><ellipse cx="20" cy="26" rx="9" ry="7" fill="#ff5c39" stroke="#17140f" stroke-width="2.4"/><circle cx="20" cy="30" r="5.4" fill="#ffd447" stroke="#17140f" stroke-width="2.4"/>';
const AUTO = '<rect x="16" y="45" width="8" height="13" rx="3.5" fill="#17140f"/><rect x="2" y="8" width="6" height="14" rx="3" fill="#17140f"/><rect x="32" y="8" width="6" height="14" rx="3" fill="#17140f"/><path d="M8 3h24l3 31-6 14H11L5 34z" fill="#ffd447" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="7" width="20" height="23" rx="5" fill="#17140f"/><rect x="13" y="10" width="14" height="17" rx="3" fill="#ff5c39"/><path d="M12 33h16l-1.5 5h-13z" fill="#fbf8f1" stroke="#17140f" stroke-width="2.2" stroke-linejoin="round"/><circle cx="14" cy="44" r="2" fill="#fbf8f1"/><circle cx="26" cy="44" r="2" fill="#fbf8f1"/>';
const ROCKET = '<path d="M20 1c3.5 4 5 7 4 11h-8c-1-4 .5-7 4-11z" fill="#ffd447" stroke="#17140f" stroke-width="2" stroke-linejoin="round"/><path d="M10 21 2 36l8 2zM30 21l8 15-8 2z" fill="#ff5c39" stroke="#17140f" stroke-width="2.6" stroke-linejoin="round"/><path d="M10 14h20v30q0 6-10 14-10-8-10-14z" fill="#fbf8f1" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/><path d="M10 44q0 6 10 14 10-8 10-14z" fill="#ff5c39" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="28" r="5.2" fill="#92c7ff" stroke="#17140f" stroke-width="2.6"/>';
/** Rides drawn from above. The car is one of them. */
export const FROM_ABOVE: Partial<Record<Traveler, string>> = { car: CAR, bike: BIKE, auto: AUTO, rocket: ROCKET };
const STAR = '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="#ffd447" stroke="#17140f" stroke-width="1.8" stroke-linejoin="round"/>';
const HEART = '<path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z" fill="#ff5c39" stroke="#17140f" stroke-width="1.8" stroke-linejoin="round"/>';

/** The drawings of the bought marks, 24 by 24. The Spark shop shows them. */
export const MARK_ART = { star: STAR, heart: HEART } as const;

/** What a finished stop shows: the flame, a check, or a bought star or heart. */
export function MarkGlyph({ mark, size }: { mark: DoneMark; size: number }) {
  if (mark === 'flame') return <Flame size={size} lit />;
  if (mark === 'star') return <Art xml={STAR} size={size} viewBox="0 0 24 24" />;
  if (mark === 'heart') return <Art xml={HEART} size={size} viewBox="0 0 24 24" />;
  return <Icon name="check" size={size - 2} color="#17140f" sw={2.6} />;
}

/** The flag in two parts, so the cloth moves and the pole does not. Both 34 by 40. */
export const POLE = '<path d="M8 4v32" stroke="#fbf8f1" stroke-width="6.5" stroke-linecap="round"/><path d="M8 4v32" stroke="#17140f" stroke-width="3.5" stroke-linecap="round"/>';
export const CLOTH = '<path d="M8 5h22l-5 7 5 7H8z" fill="#ff5c39" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/>';
export const FLAG = '<path d="M8 4v32" stroke="#17140f" stroke-width="3.5" stroke-linecap="round"/><path d="M8 5h22l-5 7 5 7H8z" fill="#ff5c39" stroke="#17140f" stroke-width="3" stroke-linejoin="round"/>';
