import { useEffect, useState } from 'react';

import { haptic } from '@/lib/haptics';
import { canPickSound, listSounds, ownSounds, previewSound, stopPreview, type PhoneSound, openNotifySettings, pickSound, testRing } from '@/lib/notify';
import { Checks, Section, Sheet, T, toast, type RowSpec } from '@/ui';

async function open(what: 'alarm' | 'notification', vibrate: boolean): Promise<void> {
  const r = await pickSound(what, vibrate);
  if (r === 'ring-first') toast('Ring it once first. Then pick the sound.', { action: { label: 'Ring now', onPress: () => testRing('Alarm') } });
  else if (r === 'failed') void openNotifySettings();
}

/** The row that picks a sound. Empty where the phone does not offer one (web, iPhone). */
export function soundRow(what: 'alarm' | 'notification', vibrate = true): RowSpec[] {
  if (!canPickSound) return [];
  return [{
    title: what === 'alarm' ? 'Alarm sound' : 'Notification sound', sub: what === 'alarm' ? (ownSounds ? 'For alarms with no sound of their own' : 'One sound for all your alarms') : ownSounds ? 'For reminders with no sound of their own' : 'One sound for reminders',
    trail: 'Choose', chevron: true, onPress: () => { void open(what, vibrate); },
  }];
}

type Picked = { sound?: string; soundName?: string };

/** The sound row of one alarm or reminder. Builds without the sound list fall back to the shared sound. */
export function ownSoundRow(what: 'alarm' | 'notification', p: Picked, onOpen: () => void, vibrate = true): RowSpec[] {
  if (!ownSounds) return soundRow(what, vibrate);
  return [{ title: 'Sound', trail: (p.sound && p.sound !== 'default' && p.soundName) || 'Phone default', chevron: true, onPress: onOpen }];
}

const GROUPS: { kind: PhoneSound['kind']; title: string }[] = [{ kind: 'alarm', title: 'Alarms' }, { kind: 'ringtone', title: 'Ringtones' }, { kind: 'notification', title: 'Short sounds' }];

/** Pick a sound by ear: a tap plays it and picks it. Closing the sheet stops it. */
export function SoundSheet({ open: shown, what, value, onPick, onClose }: { open: boolean; what: 'alarm' | 'notification'; value: Picked; onPick: (p: { sound: string; soundName: string }) => void; onClose: () => void }) {
  const [list, setList] = useState<PhoneSound[] | null>(null);
  useEffect(() => {
    if (!shown) return undefined;
    let here = true;
    void listSounds().then((l) => { if (here) setList(l); });
    return () => { here = false; stopPreview(); };
  }, [shown]);
  const now = value.sound || 'default';
  const take = (sound: string, soundName: string) => { haptic.select(); previewSound(sound, what === 'alarm'); onPick({ sound, soundName }); };
  // A reminder makes one short sound, so its short ones come first.
  const groups = what === 'alarm' ? GROUPS : [...GROUPS].reverse();
  const gone = list !== null && now !== 'default' && !list.some((x) => x.uri === now);
  return (
    <Sheet open={shown} onClose={onClose} title="Sound">
      <T size={15} lh={21} color="sub">Tap one to hear it. The last one you tap stays.</T>
      <Checks rows={[
        { title: 'Phone default', on: now === 'default', onChange: () => take('default', '') },
        ...(gone && value.soundName ? [{ title: value.soundName, sub: 'Not on this phone. One with the same name rings, or the default.', on: true, onChange: () => undefined }] : []),
      ]} />
      {list === null ? <T color="sub">Reading your sounds…</T> : null}
      {list?.length === 0 ? <T color="sub">Your phone did not share its sounds. The default one rings.</T> : null}
      {groups.map((g) => {
        const rows = (list ?? []).filter((x) => x.kind === g.kind);
        return rows.length ? [<Section key={`${g.kind}-t`} title={g.title} />, <Checks key={g.kind} rows={rows.map((x) => ({ title: x.name, on: x.uri === now, onChange: () => take(x.uri, x.name) }))} />] : null;
      })}
    </Sheet>
  );
}
