import '@/features/squad/selectors';
import { View } from 'react-native';

import { statusLine } from '@/features/squad/logic';
import { SPANS, useSquad } from '@/features/squad/store';
import { useStat } from '@/lib/stats';
import { Btn, Card, Group, Header, Screen, Seg, Section, T } from '@/ui';

/**
 * Artboard: design/screens/Map.dc.html ("Where y’all at").
 * Honest in Phase 1: sharing needs squad accounts (Phase 2), so there is no map, no
 * location permission and no family dots. Ghost mode is the only state.
 */
export default function MapScreen() {
  const span = useSquad((s) => s.span);
  const sharingWithMe = useStat('squad.sharingWithMe') ?? 0;

  return (
    <Screen tab="people" header={<Header title="Where y’all at" back={{ label: 'Squad', to: 'People' }} />}>
      <Card>
        <T size={22} lh={28} w={700} title em={-0.01}>Share my location</T>
        {/* P1 has no grants, so nobody is ever listed. */}
        <T size={15} lh={20} color="sub">{statusLine([], span)}</T>
      </Card>
      <Seg options={SPANS} value={span} onChange={(v) => useSquad.getState().setSpan(v)} />
      <View style={{ opacity: 0.5 }}>
        <Btn label="Start sharing" onPress={() => {}} disabled />
      </View>
      <T size={14} lh={19} color="sub">Sharing arrives with squad accounts.</T>
      <Section title="Sharing with you" />
      <Group rows={[{ title: sharingWithMe ? `${sharingWithMe} sharing` : 'Nobody yet' }]} />
    </Screen>
  );
}
