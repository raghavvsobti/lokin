import { canPickSound, openNotifySettings, pickSound, testRing } from '@/lib/notify';
import { toast, type RowSpec } from '@/ui';

async function open(what: 'alarm' | 'notification', vibrate: boolean): Promise<void> {
  const r = await pickSound(what, vibrate);
  if (r === 'ring-first') toast('Ring it once first. Then pick the sound.', { action: { label: 'Ring now', onPress: () => testRing('Alarm') } });
  else if (r === 'failed') void openNotifySettings();
}

/** The row that picks a sound. Empty where the phone does not offer one (web, iPhone). */
export function soundRow(what: 'alarm' | 'notification', vibrate = true): RowSpec[] {
  if (!canPickSound) return [];
  return [{
    title: what === 'alarm' ? 'Alarm sound' : 'Notification sound', sub: what === 'alarm' ? 'One sound for all your alarms' : 'One sound for reminders',
    trail: 'Choose', chevron: true, onPress: () => { void open(what, vibrate); },
  }];
}
