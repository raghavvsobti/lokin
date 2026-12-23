import { roadOf, useGrindLook, type DoneMark, type RoadKind, type Traveler } from '@/features/habits/look';
import { useStat } from '@/lib/stats';

import { isOpen, NO_LOOKS } from './items';

/** The road as it is worn now. A ride or a mark that is not bought (or not synced yet) falls back to the free one. */
export function useRoadLook(): { traveler: Traveler; mark: DoneMark; road: RoadKind; owned: readonly string[] } {
  const owned = useStat('spark.owned') ?? NO_LOOKS;
  const traveler = useGrindLook((s) => s.traveler);
  const mark = useGrindLook((s) => s.mark);
  const road = roadOf(useGrindLook((s) => s.road));
  return { traveler: isOpen(owned, traveler) ? traveler : 'car', mark: isOpen(owned, mark) ? mark : 'flame', road, owned };
}
