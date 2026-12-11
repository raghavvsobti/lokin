import { FlatList, Pressable, View } from 'react-native';

import { GLOW_ICONS } from '@/features/glow/parts';
import { everyText, goTo, nextVisit, reminderState, rowLabel, servicesText, sortedVisits, whenText, whoText } from '@/features/salon/logic';
import { useSalon, type Visit } from '@/features/salon/store';
import { formatDay, formatMoney } from '@/lib/format';
import { openNotifySettings, requestNotifyPermission, useNotifyStatus } from '@/lib/notify/permissions';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO, TINT, useTheme } from '@/theme';
import { Btn, EmptyState, Group, Header, Hero, Icon, IconBtn, Screen, Section, T, TextBtn } from '@/ui';

/** Artboard: design/screens/Salon.dc.html */

/** One visit row. Rows of one list share a card: the first rounds the top, the last the bottom. */
function VisitRow({ v, index, count }: { v: Visit; index: number; count: number }) {
  const { c } = useTheme();
  const sub = [servicesText(v), whoText(v)].filter(Boolean).join('. ');
  return (
    <Pressable onPress={() => go('SalonVisit', { id: v.id })} accessibilityRole="button" accessibilityLabel={rowLabel(v, formatDay(v.date, 'long'))}
      style={({ pressed }) => [{
        minHeight: 64, paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.card,
        borderTopWidth: index === 0 ? 0 : 1, borderTopColor: c.line,
        borderTopLeftRadius: index === 0 ? 22 : 0, borderTopRightRadius: index === 0 ? 22 : 0,
        borderBottomLeftRadius: index === count - 1 ? 22 : 0, borderBottomRightRadius: index === count - 1 ? 22 : 0,
      }, pressed && { opacity: 0.6 }]}>
      <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: TINT[index % TINT.length], alignItems: 'center', justifyContent: 'center' }}><Icon d={GLOW_ICONS.scissors} size={26} /></View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{formatDay(v.date, 'short')}</T>
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      {v.price ? (
        <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}>
          <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{formatMoney(v.price)}</T>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function Salon() {
  const today = useDayKey();
  const s = useSalon();
  const perm = useNotifyStatus().permission;
  const visits = sortedVisits(s.visits.filter((v) => v.deletedAt === null));
  const next = nextVisit(visits, today);
  const state = reminderState(s, next);
  const common = goTo(visits);

  const remind = async () => {
    if (state === 'overdue') return go('SalonAdd');
    const on = !s.reminderOn;
    s.setReminder(on);
    if (on && perm !== 'granted') await requestNotifyPermission().catch(() => 'denied');
  };
  const remindLabel = state === 'overdue' ? 'Log a visit' : s.reminderOn ? 'Reminder on' : 'Remind me';

  const top = (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <Hero bg={HERO.rose} pad={20}>
        <T size={15} lh={20}>Next haircut</T>
        <T size={30} lh={36} w={800} title em={-0.02}>{next ? whenText(next.inDays) : 'Not yet'}</T>
        <T>{next ? everyText(next) : 'Log a visit to start the countdown'}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {next ? <Btn label={remindLabel} onPress={remind} style={{ flex: 1 }} /> : <Btn label="Log a visit" to="SalonAdd" style={{ flex: 1 }} />}
          <Btn label="Show last cut" kind="s" disabled={!next} onPress={next ? () => go('SalonVisit', { id: next.last.id }) : undefined} style={{ flex: 1 }} />
        </View>
        {s.reminderOn && (perm === 'denied' || perm === 'blocked') ? (
          <View style={{ marginTop: 8 }}>
            <T size={14} lh={19}>Notifications are off, so this will not ring.</T>
            <TextBtn label="Open settings" onPress={() => { void openNotifySettings(); }} />
          </View>
        ) : null}
      </Hero>
      <Section title="Visits" />
    </View>
  );
  const foot = (
    <View style={{ marginTop: 12 }}>
      <Group rows={[
        { title: 'Go-to place', trail: common.place || 'None yet' },
        { title: 'Go-to barber', trail: common.barber || 'None yet' },
      ]} />
    </View>
  );

  // A FlatList mounts a window of rows, so 500 visits open as fast as 5 (GLOW-Salon-06).
  return (
    <Screen tab="health" scroll={false} gap={0}
      header={<Header title="Fresh cuts" sub="Haircut and salon log" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Log a visit" to="SalonAdd" />} />}>
      <FlatList
        data={visits}
        keyExtractor={(v) => v.id}
        renderItem={({ item, index }) => <VisitRow v={item} index={index} count={visits.length} />}
        ListHeaderComponent={top}
        ListEmptyComponent={<EmptyState title="No visits yet." body="Log your first visit to start the countdown." action={{ label: 'Log a visit', to: 'SalonAdd' }} />}
        ListFooterComponent={foot}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
      />
    </Screen>
  );
}
