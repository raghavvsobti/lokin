import { View } from 'react-native';

import { Btn, Sheet, T } from '@/ui';
import type { OneThing } from './oneThing';

/** The "one thing" sheet: one small thing to do now, with Another to move on. */
export function OneThingSheet({ open, pick, onClose, onDo, onAnother, more }: { open: boolean; pick: OneThing | null; onClose: () => void; onDo: (p: OneThing) => void; onAnother: () => void; more: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={pick ? 'One thing. Right now.' : 'You are clear.'}>
      {pick ? (
        <>
          <View style={{ gap: 4 }}>
            <T size={30} lh={34} w={800} title em={-0.02}>{pick.title}</T>
            <T size={15} lh={20} color="sub">{pick.why}</T>
          </View>
          <Btn label={pick.action} onPress={() => onDo(pick)} />
          {more ? <Btn label="Another" kind="s" onPress={onAnother} /> : null}
        </>
      ) : (
        <>
          <T size={15} lh={20} color="sub">Nothing is waiting on you. Go touch grass.</T>
          <Btn label="Nice" onPress={onClose} />
        </>
      )}
    </Sheet>
  );
}
