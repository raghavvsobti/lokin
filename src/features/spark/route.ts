/**
 * Levels are a road trip: "Around the world", from home in Dubai. Each level is a town. Level 24 is
 * home again and the trip starts over as Lap 2, through the same towns.
 */

export type Town = { id: string; name: string; line: string };

export const TOWNS: readonly Town[] = [
  { id: 'dubai', name: 'Dubai', line: 'Home. Glass towers and a warm sea.' },
  { id: 'muscat', name: 'Muscat', line: 'White houses between rock and water.' },
  { id: 'mumbai', name: 'Mumbai', line: 'A big gate by a busy harbour.' },
  { id: 'goa', name: 'Goa', line: 'Palms, sand and a slow afternoon.' },
  { id: 'colombo', name: 'Colombo', line: 'A lighthouse over the ocean road.' },
  { id: 'bali', name: 'Bali', line: 'Rice steps and a stone gate.' },
  { id: 'singapore', name: 'Singapore', line: 'Tall gardens in a clean sky.' },
  { id: 'bangkok', name: 'Bangkok', line: 'Golden roofs and a long boat.' },
  { id: 'hanoi', name: 'Hanoi', line: 'A lake, a small bridge, a lantern.' },
  { id: 'tokyo', name: 'Tokyo', line: 'A red tower and a pink tree.' },
  { id: 'seoul', name: 'Seoul', line: 'Curved roofs under a green hill.' },
  { id: 'sydney', name: 'Sydney', line: 'Sails on the water at noon.' },
  { id: 'queenstown', name: 'Queenstown', line: 'A cold blue lake and white peaks.' },
  { id: 'honolulu', name: 'Honolulu', line: 'A crater, a palm and a surfboard.' },
  { id: 'sanfrancisco', name: 'San Francisco', line: 'A red bridge in the fog.' },
  { id: 'newyork', name: 'New York', line: 'Tall blocks and a lit window grid.' },
  { id: 'rio', name: 'Rio de Janeiro', line: 'A green peak over a bright beach.' },
  { id: 'capetown', name: 'Cape Town', line: 'A flat mountain with a cloth of cloud.' },
  { id: 'marrakech', name: 'Marrakech', line: 'Pink walls and a tall minaret.' },
  { id: 'lisbon', name: 'Lisbon', line: 'A yellow tram on a steep street.' },
  { id: 'paris', name: 'Paris', line: 'An iron tower and a grey roof line.' },
  { id: 'rome', name: 'Rome', line: 'Round arches in warm stone.' },
  { id: 'istanbul', name: 'Istanbul', line: 'Domes and thin towers on a strait.' },
  { id: 'kathmandu', name: 'Kathmandu', line: 'A white dome with painted eyes.' },
];

/** Towns in one lap. Level 24 is home again. */
export const LAP = TOWNS.length;

export const ROUTE_NAME = 'Around the world';

export type Stop = { level: number; town: Town; lap: number; /** "Lap 2" from the second lap, else empty. */ lapLabel: string };

/** The town a level has reached. Level 0 is home. */
export function stopOf(level: number): Stop {
  const l = Math.max(0, Math.floor(level));
  const lap = Math.floor(l / LAP) + 1;
  return { level: l, town: TOWNS[l % LAP]!, lap, lapLabel: lap > 1 ? `Lap ${lap}` : '' };
}

/** "Mumbai", or "Mumbai, Lap 2". */
export const stopLabel = (level: number): string => {
  const s = stopOf(level);
  return s.lapLabel ? `${s.town.name}, ${s.lapLabel}` : s.town.name;
};

/** Every third level gives a freeze shard. Five shards make a freeze. */
export const SHARD_EVERY = 3;
export const SHARDS_PER_FREEZE = 5;

export const giftAt = (level: number): 'shard' | null => (level > 0 && level % SHARD_EVERY === 0 ? 'shard' : null);

/** Shards the levels up to this one have given. */
export const shardsFromLevels = (level: number): number => Math.floor(Math.max(0, level) / SHARD_EVERY);

/** The towns reached by a level, in order: home first, each town once. Postcards are one per town. */
export const reachedTowns = (level: number): Town[] => TOWNS.slice(0, Math.min(LAP, Math.max(0, Math.floor(level)) + 1));

/** The towns not reached yet in this lap. */
export const aheadTowns = (level: number): Town[] => TOWNS.slice(Math.min(LAP, Math.max(0, Math.floor(level)) + 1));

/** The town the next level reaches. */
export const nextStop = (level: number): Stop => stopOf(level + 1);
