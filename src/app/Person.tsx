import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { Platform, View } from 'react-native';

import { call, fmtDM, lastSpokeLabel } from '@/features/squad/logic';
import { Face } from '@/features/squad/parts';
import { usePerson, useSquad } from '@/features/squad/store';
import { go } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Card, Group, Header, Hero, Icon, NavBtn, Screen, Section, T, type IconName } from '@/ui';

/** Artboard: design/screens/Person.dc.html */

const ic = (n: IconName) => <Icon name={n} size={22} />;

export default function Person() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const fallback = useSquad((s) => s.people[0]?.id);
  const p = usePerson(id ?? fallback);
  const spoke = useSquad((s) => s.spoke);

  if (!p) {
    return (
      <Screen tab="people" header={<Header title="Not found" back={{ label: 'Squad', to: 'People' }} />}>
        <Card><T color="sub">This person was removed.</T></Card>
      </Screen>
    );
  }

  const edit = (open?: string) => go('PersonAdd', open ? { id: p.id, open } : { id: p.id });
  const weSpoke = () => {
    spoke(p.id);
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };
  const add = (v: string | undefined, open: string) => (v ? { trail: v } : { trail: 'Add', onPress: () => edit(open) });

  return (
    <Screen tab="people" header={<Header title={p.name} sub={p.note ?? p.rel} back={{ label: 'Squad', to: 'People' }} right={<NavBtn label="Edit" onPress={() => edit()} />} />}>
      <Hero bg={HERO.pink}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Face p={p} size={64} font={26} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={25} w={600}>{lastSpokeLabel(p)}</T>
            <T size={15} lh={20} color="sub">{p.every ? `You set every ${p.every} days` : 'No call gap set'}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Call" onPress={() => (p.phone ? call(p.phone) : edit('phone'))} style={{ flex: 1 }} />
          <Btn label="We spoke" kind="s" onPress={weSpoke} style={{ flex: 1 }} />
        </View>
      </Hero>
      <Group rows={[
        { lead: ic('cal'), title: 'Birthday', sub: p.city ? `Midnight in ${p.city}` : 'Their midnight, their city', ...add(p.birthday && fmtDM(p.birthday), 'birthday') },
        { lead: ic('heart'), title: 'Anniversary', ...add(p.anniversary && fmtDM(p.anniversary), 'anniversary') },
        { lead: ic('pin'), title: 'Location', trail: p.sharing ? 'Sharing' : 'Off', to: 'Map' },
      ]} />
      <Section title="Gifts" />
      <Group rows={[
        { lead: ic('gift'), title: 'Ideas', ...add(p.ideas, 'gifts') },
        { lead: ic('gift'), title: 'Last gift', ...add(p.lastGift, 'gifts') },
        { lead: ic('shirt'), title: 'Sizes', ...add(p.sizes, 'gifts') },
      ]} />
    </Screen>
  );
}
