import { useState } from 'react';
import { Modal, Pressable } from 'react-native';

import { setSettings, useSettings, type LockLook } from '@/lib/settings';
import { LOCK_LOOKS, LOOK_NAMES } from '@/ui/lock/scenes';
import { LockScreen } from '@/ui/lock-screen';
import { Btn, Note, Pills, Sheet } from '@/ui';

const NAMES = LOCK_LOOKS.map((l) => LOOK_NAMES[l]);

/** Pick the scene on the App lock cover, and see it (and the way it opens) without locking the app. */
export function LockLookSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const look = useSettings((s) => s.lockLook);
  const name = useSettings((s) => s.name);
  const [show, setShow] = useState(false);
  const [opening, setOpening] = useState(false);
  const shut = () => { setShow(false); setOpening(false); };
  return (
    <>
      <Sheet open={open && !show} onClose={onClose} title="Lock screen look">
        <Pills options={NAMES} value={LOOK_NAMES[look]} onChange={(n) => setSettings({ lockLook: LOCK_LOOKS[NAMES.indexOf(n)] as LockLook })} />
        <Note>Awakening is the first cover, grown up. Time of day shows the statue at sunrise in the morning, in gold by day, at sunset in the evening and in the temple at night.</Note>
        <Btn label="See it" kind="s" onPress={() => setShow(true)} />
        <Btn label="Done" onPress={onClose} />
      </Sheet>
      <Modal visible={show} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={shut}>
        <Pressable style={{ flex: 1 }} onPress={() => setOpening(true)} accessibilityRole="button" accessibilityLabel="Play the unlock">
          <LockScreen name={name.trim().split(/\s+/)[0] ?? ''} bio={false} asking={false} onBio={() => setOpening(true)} onPin={() => setOpening(true)} opening={opening} onOpened={shut} look={look} />
        </Pressable>
      </Modal>
    </>
  );
}
