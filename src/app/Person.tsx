import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { call, daysSinceCall, fmtDM, lastSpokeLabel } from '@/features/squad/logic';
import { Face, NotFound } from '@/features/squad/parts';
import { usePerson, useSquad } from '@/features/squad/store';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO } from '@/theme';
import { Btn, Group, Header, Hero, Icon, NavBtn, Screen, Section, T, toast, type IconName } from '@/ui';

/** Artboard: design/screens/Person.dc.html */

const ic = (n: IconName) => <Icon name={n} size={22} />;

export default function Person() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const p = usePerson(id);
  const calls = useSquad((s) => s.calls);
  const today = useDayKey();

  if (!p) return <NotFound body="This person isn't here." back={{ label: 'Squad', to: 'People' }} />;

  const edit = (open?: string) => go('PersonAdd', open ? { id: p.id, open } : { id: p.id });
  const weSpoke = () => {
    const logId = useSquad.getState().logCall(p.id);
    haptic.success();
    toast('Logged.', { action: { label: 'Undo', onPress: () => useSquad.getState().removeCall(logId) } });
  };
  const add = (v: string | undefined, open: string) => (v ? { trail: v } : { trail: 'Add', onPress: () => edit(open) });

  return (
    <Screen tab="people" header={<Header title={p.name} sub={p.note ?? p.rel} back={{ label: 'Squad', to: 'People' }} right={<NavBtn label="Edit" onPress={() => edit()} />} />}>
      <Hero bg={HERO.pink}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <Face p={p} size={64} font={26} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={25} w={600}>{lastSpokeLabel(daysSinceCall(calls, p.id, today))}</T>
            <T size={15} lh={20} color="sub">{p.everyDays ? `You set every ${p.everyDays} days` : 'No call gap set'}</T>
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
        { lead: ic('pin'), title: 'Location', trail: 'Off', to: 'Map' },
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
