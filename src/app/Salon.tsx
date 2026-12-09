import { View } from 'react-native';

import { dayMonth, fromKey, plural, rupees } from '@/features/glow/dates';
import { HEAD, mostOf, nextVisit, servicesText, useSalon, visitTint, whoText } from '@/features/salon/store';
import { go } from '@/lib/routes';
import { HERO } from '@/theme';
import { Art, Btn, Group, Header, Hero, IconBtn, Screen, Section, T, type RowSpec } from '@/ui';

/** Artboard: design/screens/Salon.dc.html */

export default function Salon() {
  const visits = useSalon((s) => s.visits);
  const next = nextVisit(visits);
  const when = !next ? 'Not yet' : next.inDays > 0 ? `In ${plural(next.inDays, 'day')}` : next.inDays === 0 ? 'Today' : `${plural(-next.inDays, 'day')} late`;

  const rows: RowSpec[] = visits.map((v, i) => ({
    key: v.id, title: dayMonth(fromKey(v.date)), sub: [servicesText(v), whoText(v)].filter(Boolean).join('. '),
    trail: v.price != null ? rupees(v.price) : '', to: 'SalonVisit', onPress: () => go('SalonVisit', { id: v.id }),
    lead: <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: visitTint(i), alignItems: 'center', justifyContent: 'center' }}><Art xml={HEAD[v.art]} size={44} /></View>,
  }));

  return (
    <Screen tab="health" gap={12}
      header={<Header title="Fresh cuts" sub="Haircut and salon log" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Log a visit" to="SalonAdd" />} />}>
      <Hero bg={HERO.pink} pad={20}>
        <T size={15} lh={20}>Next haircut</T>
        <T size={30} lh={36} w={800} title em={-0.02}>{when}</T>
        <T>{next ? `You go every ${plural(next.last.every, 'week')}. Last one ${next.since === 0 ? 'today' : `${plural(next.since, 'day')} ago`}` : 'Log a visit to start the countdown'}</T>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <Btn label="Remind me" to="RemindEdit" style={{ flex: 1 }} />
          <Btn label="Show last cut" kind="s" disabled={!next} onPress={next ? () => go('SalonVisit', { id: next.last.id }) : undefined} style={{ flex: 1 }} />
        </View>
      </Hero>
      <Section title="Visits" />
      {rows.length ? <Group rows={rows} /> : null}
      <Group rows={[
        { title: 'Go-to place', trail: mostOf(visits.map((v) => v.place)) || 'None yet' },
        { title: 'Go-to barber', trail: mostOf(visits.map((v) => v.barber)) || 'None yet' },
      ]} />
    </Screen>
  );
}
