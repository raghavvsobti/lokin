import '@/features/squad/selectors';
import { Pressable, View } from 'react-native';

import { birthdayWhen, dueIn, dueLabel, firstName, heroPeople, openWhatsApp, rewrite, wishOf } from '@/features/squad/logic';
import { Face } from '@/features/squad/parts';
import { useSquad, type Person } from '@/features/squad/store';
import { plural } from '@/lib/format';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { useStat } from '@/lib/stats';
import { HERO } from '@/theme';
import { Btn, EmptyState, Field, Group, Hero, Icon, IconBtn, Screen, Section, T, TabHeader } from '@/ui';

/** Artboard: design/screens/People.dc.html (Squad tab root). */

function BirthdayHero({ people }: { people: Person[] }) {
  const { updatePerson, markWished } = useSquad.getState();
  const today = useDayKey();
  const p = people[0]!;
  const text = wishOf(p);
  const names = people.map((x) => firstName(x.name));
  const title = people.length > 1 ? `${names.join(' and ')}’s birthdays` : `${names[0]}’s birthday`;
  return (
    <Hero bg={HERO.pink}>
      <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="link" accessibilityLabel={title} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48 }}>
        <Face p={p} size={48} font={19} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={20} lh={25} w={600}>{title}</T>
          <T size={15} lh={20} color="sub">{birthdayWhen(p.birthday!, today)}</T>
        </View>
      </Pressable>
      {people.length === 1 ? (
        <>
          <T size={13} lh={18} color="sub" style={{ marginTop: 14, marginBottom: 4 }}>Message</T>
          <Field value={text} onChangeText={(wish) => updatePerson(p.id, { wish })} multiline size={17} lh={24} accessibilityLabel="Message" style={{ minHeight: 72 }} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            <Btn label="Open WhatsApp" onPress={async () => { await openWhatsApp(text, p.phone); markWished(p.id, Number(today.slice(0, 4))); }} style={{ flex: 1 }} />
            <Btn label="Rewrite" kind="s" onPress={() => updatePerson(p.id, { wish: rewrite(p) })} />
          </View>
        </>
      ) : null}
    </Hero>
  );
}

export default function People() {
  const store = useSquad((s) => s);
  const today = useDayKey();
  const people = live(store.people);
  const hero = heroPeople(people, today);
  const sharing = useStat('squad.sharingWithMe') ?? 0;
  const ghost = people
    .map((p) => ({ p, n: dueIn(p, store.calls, p.id, today) }))
    .filter((x): x is { p: Person; n: number } => x.n != null)
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name));

  return (
    <Screen tab="people" header={<TabHeader title="Squad" right={<IconBtn icon="plus" label="Add person" to="PersonAdd" />} />}>
      {hero ? <BirthdayHero people={hero.people} /> : null}
      <Group rows={[{ lead: <Icon name="pin" size={22} />, title: 'Where y’all at', trail: sharing ? `${sharing} sharing` : 'Off', to: 'Map' }]} />
      {people.length === 0 ? (
        <EmptyState icon="heart" title="Nobody in your squad yet." body="Add the people you want to keep in touch with." action={{ label: 'Add person', to: 'PersonAdd' }} />
      ) : null}
      {ghost.length ? <Section title="Don’t ghost them" /> : null}
      {ghost.length ? (
        <Group rows={ghost.map(({ p, n }) => ({
          key: p.id,
          lead: <Face p={p} />,
          title: p.name,
          sub: `Every ${plural(p.everyDays!, 'day')}`.replace('Every 1 day', 'Every day'),
          trail: dueLabel(n),
          onPress: () => go('Person', { id: p.id }),
          to: 'Person',
        }))} />
      ) : null}
    </Screen>
  );
}
