/**
 * Looks that are worn: tick sounds and confetti styles. The choice lives in the grind look store (`sound`,
 * `confetti`). Nothing here touches scoring.
 */

/** The shop id of a tick sound without its prefix: pop, chime, marimba, sparkle. */
export const SOUNDS = ['pop', 'chime', 'marimba', 'sparkle'] as const;
export type SoundId = (typeof SOUNDS)[number];

/** The shop id of a confetti style without its prefix. `classic` is free and is what everyone starts with. */
export const CONFETTI_STYLES = ['classic', 'stars', 'hearts', 'rainbow', 'fireworks', 'colours', 'lanterns', 'crescents', 'diyas', 'snow'] as const;
export type ConfettiStyle = (typeof CONFETTI_STYLES)[number];

/** Part after the colon of a worn id, or null. */
export const keyOf = (id: string | null | undefined): string | null => (id ? id.slice(id.indexOf(':') + 1) : null);
