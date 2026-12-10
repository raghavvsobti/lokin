import { View } from 'react-native';

import { GLOW_ICONS } from '@/features/glow/parts';
import { everyText, goTo, nextVisit, reminderState, rowLabel, servicesText, sortedVisits, whenText, whoText } from '@/features/salon/logic';
import { useSalon } from '@/features/salon/store';
import { formatDay, formatMoney } from '@/lib/format';
import { requestNotifyPermission, useNotifyStatus } from '@/lib/notify/permissions';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { HERO, TINT } from '@/theme';
import { Btn, EmptyState, Group, Header, Hero, Icon, IconBtn, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Salon.dc.html */

export default function Salon() {
  const today = useDayKey();
  const s = useSalon();
  const perm = useNotifyStatus().permission;
  const visits = sortedVisits(s.visits.filter((v) => v.deletedAt === null));
  const next = nextVisit(visits, today);
  const state = reminderState(s, next);
  const common = goTo(visits);

  const rows: RowSpec[] = visits.map((v, i) => ({
    key: v.id, title: formatDay(v.date, 'short'), sub: [servicesText(v), whoText(v)].filter(Boolean).join('. '),
    trail: v.price ? formatMoney(v.price) : '', onPress: () => go('SalonVisit', { id: v.id }), label: rowLabel(v, formatDay(v.date, 'long')),
    lead: <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: TINT[i % TINT.length], alignItems: 'center', justifyContent: 'center' }}><Icon d={GLOW_ICONS.scissors} size={26} /></View>,
  }));

  const remind = async () => {
    if (state === 'overdue') return go('SalonAdd');
    const on = !s.reminderOn;
    s.setReminder(on);
    if (on && perm !== 'granted') await requestNotifyPermission().catch(() => 'denied');
  };
  const remindLabel = state === 'overdue' ? 'Log a visit' : s.reminderOn ? 'Reminder on' : 'Remind me';

  return (
    <Screen tab="health" gap={12}
      header={<Header title="Fresh cuts" sub="Haircut and salon log" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Log a visit" to="SalonAdd" />} />}>
      <Hero bg={HERO.pink} pad={20}>
        <T size={15} lh={20}>Next haircut</T>
        <T size={30} lh={36} w={800} title em={-0.02}>{next ? whenText(next.inDays) : 'Not yet'}</T>
        <T>{next ? everyText(next) : 'Log a visit to start the countdown'}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          {next ? <Btn label={remindLabel} onPress={remind} style={{ flex: 1 }} /> : <Btn label="Log a visit" to="SalonAdd" style={{ flex: 1 }} />}
          <Btn label="Show last cut" kind="s" disabled={!next} onPress={next ? () => go('SalonVisit', { id: next.last.id }) : undefined} style={{ flex: 1 }} />
        </View>
        {s.reminderOn && (perm === 'denied' || perm === 'blocked') ? <T size={14} lh={19} style={{ marginTop: 8 }}>Notifications are off, so this will not ring.</T> : null}
      </Hero>
      <Section title="Visits" />
      {rows.length ? <Group rows={rows} /> : <EmptyState title="No visits yet." body="Log your first visit to start the countdown." action={{ label: 'Log a visit', to: 'SalonAdd' }} />}
      <Group rows={[
        { title: 'Go-to place', trail: common.place || 'None yet' },
        { title: 'Go-to barber', trail: common.barber || 'None yet' },
      ]} />
    </Screen>
  );
}
