import { Pressable, View } from 'react-native';

import { GLOW_ICONS, SoftBtn } from '@/features/glow/parts';
import { Icon, T } from '@/ui';
import { useTheme } from '@/theme';

import { expiresLine, progressOf, takenText } from './logic';
import { logDose } from './actions';
import { useMedicine, type Med } from './store';
import { toast } from '@/ui/feedback';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';

/** One medicine on Glow: a Take button with its dose count, or "Taken 9:02 am". A long press takes the last dose back. */
export function DoseRow({ med, first, today }: { med: Med; first?: boolean; today: string }) {
  const { c } = useTheme();
  const doses = useMedicine((s) => s.doses);
  const p = progressOf(med, doses, today);
  const many = p.planned > 1;
  const undo = () => {
    const last = [...doses].reverse().find((d) => d.deletedAt === null && d.medId === med.id && p.lastAt !== null && d.at === p.lastAt);
    if (!last) return;
    useMedicine.getState().undoDose(last.id);
    haptic.warning();
    toast(`Took back ${med.name}`, { action: { label: 'Undo', onPress: () => useMedicine.getState().restoreDose(last.id) } });
  };
  // An expired medicine still logs a dose (it is the user's tap), but the row says it is expired.
  const expired = expiresLine(med, today) === 'Expired';
  const sub = [expired ? 'Expired' : '', med.when, many ? `${p.taken} of ${p.planned}` : ''].filter(Boolean).join('. ') || 'Daily';
  return (
    <Pressable onPress={() => go('MedAdd', { id: med.id })} onLongPress={p.taken ? undo : undefined} accessibilityRole="button"
      accessibilityLabel={`${med.name}. ${sub}`} accessibilityHint={p.taken ? 'Long press to take the last dose back' : undefined}
      style={{ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Icon d={GLOW_ICONS.pill} size={22} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22} w={600}>{med.name}</T>
        <T size={14} lh={19} color="sub">{sub}</T>
      </View>
      {p.done && p.lastAt !== null
        ? <T size={15} lh={20} w={600} style={{ textAlign: 'right' }}>{takenText(p.lastAt)}</T>
        : <SoftBtn label="Take" a11y={many ? `Take ${med.name}, ${p.taken + 1} of ${p.planned}` : `Take ${med.name}`} onPress={() => logDose(med.id)} />}
    </Pressable>
  );
}

/** A medicine with an expiry in the next 30 days (or past). Opens MedAdd. */
export function ExpiryRow({ med, first, today }: { med: Med; first?: boolean; today: string }) {
  const { c } = useTheme();
  const line = expiresLine(med, today);
  return (
    <Pressable onPress={() => go('MedAdd', { id: med.id })} accessibilityRole="button" accessibilityLabel={`${med.name}. ${line}`}
      style={{ minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Icon d={GLOW_ICONS.pill} size={22} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22} w={600}>{med.name}</T>
        <T size={14} lh={19} color="sub">{med.stock !== null ? `${med.stock} ${med.unit} left` : med.purpose}</T>
      </View>
      <T size={15} lh={20} w={600} style={{ textAlign: 'right', maxWidth: '45%' }}>{line}</T>
    </Pressable>
  );
}
