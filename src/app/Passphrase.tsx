import { BigBtn, Footer } from '@/features/auth/parts';
import { back } from '@/lib/routes';
import { Card, Header, Screen, T } from '@/ui';

/** Artboard: design/screens/Passphrase.dc.html. No phrase exists until sync does (P2), so this says so. */
export default function Passphrase() {
  return (
    <Screen header={<Header title="Not needed yet" sub="Nothing leaves this phone" back={{ label: 'Settings', to: 'Settings' }} />}
      footer={<Footer><BigBtn label="Back to Settings" onPress={() => back('Settings')} /></Footer>}>
      <Card pad={20} style={{ gap: 8 }}>
        <T w={600}>Your data lives on this phone only.</T>
        <T color="sub">There is no account to recover. Use Export everything in Settings to keep a backup.</T>
      </Card>
    </Screen>
  );
}
