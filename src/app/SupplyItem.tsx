import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { fmtDayMonth, rupees, span } from '@/features/home/dates';
import { cancel, tick } from '@/features/home/device';
import { cycle } from '@/features/home/form';
import { level, scheduleLow, useSupplies, useSupply } from '@/features/supplies/store';
import { go } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Group, Header, Hero, NavBtn, Screen, Section, T, Track } from '@/ui';

/** Artboard: design/screens/SupplyItem.dc.html */

const LEVELS = [10, 25, 50] as const;

export default function SupplyItem() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const s = useSupply(id);
  const remind = useSupplies((st) => st.remind);
  const update = useSupplies((st) => st.update);

  if (!s) return <Screen header={<Header title="Refill item" back={{ label: 'Refill radar', to: 'Supplies' }} />}><T color="sub">This item is gone.</T></Screen>;

  const { pct, daysLeft } = level(s);
  const changeLevel = async () => {
    const remindAt = cycle(LEVELS, s.remindAt as (typeof LEVELS)[number]);
    await cancel(s.autoId);
    const next = { ...s, remindAt };
    update(s.id, { remindAt, autoId: null });
    update(s.id, { autoId: await scheduleLow(next) });
  };

  return (
    <Screen tab="stuff" gap={12}
      header={<Header title={s.name} sub={s.seg} back={{ label: 'Refill radar', to: 'Supplies' }} right={<NavBtn label="Edit" onPress={() => go('SupplyAdd', { id: s.id })} />} />}>
      <Hero bg={HERO.yellow} pad={20}>
        <T size={15} lh={20}>Left</T>
        <T size={44} lh={48} w={800} title em={-0.03}>{pct}%</T>
        <T style={{ marginTop: 2, marginBottom: 12 }}>{daysLeft > 0 ? `About ${span(daysLeft)} at your pace` : 'Ran out. Time to restock'}</T>
        <Track pct={pct} h={10} color="#1d1d1f" />
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label={s.reminder ? 'Reminder set' : 'Remind me'} onPress={() => { tick(); remind(s.id); }} style={{ flex: 1, paddingHorizontal: 16 }} />
          <Btn label="Add to list" kind="s" to="Lists" style={{ flex: 1, paddingHorizontal: 16 }} />
        </View>
      </Hero>
      <Section title="Bought" />
      <Group rows={s.buys.map((b) => ({
        key: b.id,
        title: fmtDayMonth(b.date),
        sub: [b.store, b.size].filter(Boolean).join('. ') || undefined,
        trail: rupees(b.price),
      }))} />
      <Group rows={[
        { title: 'Lasts about', trail: span(s.lastsDays) },
        { lead: 'bell', title: 'Remind me when', trail: `${s.remindAt}% left`, onPress: changeLevel },
      ]} />
    </Screen>
  );
}
