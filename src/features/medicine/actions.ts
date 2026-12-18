import { haptic } from '@/lib/haptics';
import { toast } from '@/ui/feedback';

import { useMedicine } from './store';

/** Log a dose on another day (check-in for yesterday): at the med's first reminder time, else noon. */
export function logDoseOn(medId: string, at: number): boolean {
  const rec = useMedicine.getState().logDose(medId, at);
  if (!rec) return false;
  haptic.success();
  return true;
}

/** Take back the last dose of a med logged on one day. */
export function undoDoseOn(medId: string, from: number, to: number): void {
  const s = useMedicine.getState();
  const last = s.doses.filter((d) => d.deletedAt === null && d.medId === medId && d.at >= from && d.at < to).sort((a, b) => b.at - a.at)[0];
  if (last) { s.undoDose(last.id); haptic.warning(); }
}

/** Logs one dose now with a light buzz and an Undo toast. A dose is only ever the user's tap (HS-1). */
export function logDose(medId: string): boolean {
  const rec = useMedicine.getState().logDose(medId);
  if (!rec) return false;
  haptic.success();
  toast(`Logged ${rec.medName}`, { action: { label: 'Undo', onPress: () => useMedicine.getState().undoDose(rec.id) }, ms: 6000 });
  return true;
}
