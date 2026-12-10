import { toast } from '@/ui/feedback';
import { haptic } from '@/lib/haptics';

import { addedText, waterStep } from './logic';
import { useWater, type WaterEntry, type WaterSource } from './store';

export { waterStep };

/**
 * The one way to log a drink (Glow, Water, the widget, QuickAdd, the Brief nudge). Writes one entry,
 * buzzes lightly and shows "Added 250 ml" with an Undo that removes exactly that entry.
 */
export function addWater(ml: number, source: WaterSource = 'app', opts: { silent?: boolean } = {}): WaterEntry {
  const entry = useWater.getState().add(ml, source);
  if (!opts.silent) {
    haptic.tap();
    toast(addedText(entry.ml), { action: { label: 'Undo', onPress: () => useWater.getState().remove(entry.id) }, ms: 6000 });
  }
  return entry;
}

/** Sets today's goal in ml (onboarding and Water). Past days keep their goal. */
export const setWaterGoal = (ml: number): void => useWater.getState().setGoal(ml);
