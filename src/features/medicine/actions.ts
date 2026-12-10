import { haptic } from '@/lib/haptics';
import { toast } from '@/ui/feedback';

import { useMedicine } from './store';

/** Logs one dose now with a light buzz and an Undo toast. A dose is only ever the user's tap (HS-1). */
export function logDose(medId: string): boolean {
  const rec = useMedicine.getState().logDose(medId);
  if (!rec) return false;
  haptic.success();
  toast(`Logged ${rec.medName}`, { action: { label: 'Undo', onPress: () => useMedicine.getState().undoDose(rec.id) }, ms: 6000 });
  return true;
}
