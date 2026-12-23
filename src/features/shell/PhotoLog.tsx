import { View } from 'react-native';

import { useCloud, type MediaLine } from '@/lib/cloud';
import { ago } from '@/lib/format';
import { now } from '@/lib/time';
import { Btn, Note, Sheet, T } from '@/ui';

const DID: Record<MediaLine['did'], string> = { up: 'Sent', down: 'Received', wait: 'Waiting', fail: 'Failed' };

/** One line for the Settings row: the newest failure if there is one, else how many photos are in sync. */
export function photoSyncLine(media: Record<string, true>, log: readonly MediaLine[]): string {
  const bad = log.find((l) => l.did === 'fail');
  if (bad) return `Failed: ${bad.why ?? 'unknown'}`;
  const waiting = log.filter((l) => l.did === 'wait').length;
  const n = Object.keys(media).length;
  return `${n} ${n === 1 ? 'photo' : 'photos'} in sync${waiting ? `, ${waiting} waiting` : ''}`;
}

/** What photo sync did last on this device, newest first, with the reason for anything that failed. */
export function PhotoLogSheet({ open, onClose, onSync }: { open: boolean; onClose: () => void; onSync: () => void }) {
  const log = useCloud((s) => s.mediaLog);
  const media = useCloud((s) => s.media);
  return (
    <Sheet open={open} onClose={onClose} title="Photo sync">
      <Note>{photoSyncLine(media, log)}. This list is what this device did since it was opened.</Note>
      {log.length === 0 ? <T size={15} lh={21} color="sub">Nothing yet. Tap Sync now.</T> : null}
      {log.map((l) => (
        <View key={`${l.path}:${l.did}`} style={{ gap: 2 }}>
          <T size={15} lh={20} w={700} color={l.did === 'fail' ? 'danger' : 'ink'}>{DID[l.did]} · {ago(l.at, now())}</T>
          <T size={13} lh={18} color="sub" selectable>{l.path.replace(/^media\//, '')}</T>
          {l.why ? <T size={15} lh={21} color="ink" selectable>{l.why}</T> : null}
        </View>
      ))}
      <Btn label="Sync now" kind="s" onPress={onSync} />
      <Btn label="Done" onPress={onClose} />
    </Sheet>
  );
}
