import { Platform } from 'react-native';

import { live } from '@/lib/record';
import { availability, useScreenTime } from '@/features/screentime/store';
import { Card, Header, Note, Screen, T } from '@/ui';

/**
 * Artboard: design/screens/ScreenTime.dc.html
 * Honest in P1: there is no Usage Access module yet, so no numbers and no limits are shown.
 */

export default function ScreenTime() {
  const state = availability(Platform.OS);
  const limits = useScreenTime((s) => live(s.limits).length);
  return (
    <Screen tab="learn" header={<Header title="Screen time" back={{ label: 'Brain', to: 'Cards' }} />}>
      <T size={1} lh={1} style={{ position: 'absolute', opacity: 0 }} accessibilityRole="header">Screen time today</T>
      <Card>
        <T size={17} lh={24} w={600}>{state === 'web' ? 'Screen time is Android only.' : 'Screen time arrives with Usage Access'}</T>
        <T size={15} lh={20} color="sub" style={{ marginTop: 6 }}>
          {state === 'web' ? 'Open lokin on an Android phone to see it.' : 'lokin shows no numbers until Usage Access is on. Nothing is made up.'}
        </T>
      </Card>
      {limits ? <Note>Your limits are saved and wait here.</Note> : null}
    </Screen>
  );
}
