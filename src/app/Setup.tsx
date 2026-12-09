import { useState } from 'react';

import { Footer, BigBtn } from '@/features/auth/parts';
import { PERMS, request } from '@/features/auth/perms';
import { useAuth, type Perm } from '@/features/auth/store';
import { go } from '@/lib/routes';
import { Header, Note, Screen, Toggles } from '@/ui';

/** Artboard: design/screens/Setup.dc.html (also opened from Settings > Permissions). */
export default function Setup() {
  const perms = useAuth((s) => s.perms);
  const setPerm = useAuth((s) => s.setPerm);
  const [busy, setBusy] = useState(false);

  const flip = async (k: Perm, on: boolean) => {
    if (!on) return setPerm(k, false);
    setPerm(k, true);
    setPerm(k, await request(k));
  };

  const next = async () => {
    setBusy(true);
    // Notifications are on by default: ask once here so the first ping can ring.
    if (perms.notifications) setPerm('notifications', await request('notifications'));
    setBusy(false);
    go('Passphrase');
  };

  return (
    <Screen header={<Header title="Set up lokin" sub="Turn on what you need. Change it any time." back={{ label: 'Back', to: 'Login' }} />}
      footer={<Footer><BigBtn label="Continue" onPress={next} disabled={busy} /></Footer>}>
      <Toggles rows={PERMS.map((p) => ({ title: p.title, sub: p.sub, on: perms[p.key], onChange: (v) => flip(p.key, v) }))} />
      <Note>lokin works without the last three.</Note>
    </Screen>
  );
}
