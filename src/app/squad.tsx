import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { birthdayWhen, dueIn, dueLabel, firstName, nextBirthday, openWhatsApp, rewrite, scheduleWish, wishOf } from '@/features/squad/logic';
import { Face } from '@/features/squad/parts';
import { useSquad, type Person } from '@/features/squad/store';
import { go } from '@/lib/routes';
import { HERO } from '@/theme';
import { Btn, Field, Group, Hero, Icon, IconBtn, Screen, Section, T, TabHeader } from '@/ui';

/** Artboard: design/screens/People.dc.html (Squad tab root). */

function BirthdayHero({ p }: { p: Person & { birthday: NonNullable<Person['birthday']> } }) {
  const update = useSquad((s) => s.update);
  const text = wishOf(p);
  const name = firstName(p.name);
  return (
    <Hero bg={HERO.pink}>
      <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="link" style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Face p={p} size={48} font={19} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={20} lh={25} w={600}>{`${name}’s birthday`}</T>
          <T size={15} lh={20} color="sub">{birthdayWhen(p.birthday)}</T>
        </View>
      </Pressable>
      <T size={13} lh={18} color="sub" style={{ marginTop: 14, marginBottom: 4 }}>Message</T>
      <Field value={text} onChangeText={(wish) => update(p.id, { wish })} onEndEditing={() => scheduleWish(useSquad.getState().people.find((x) => x.id === p.id) ?? p)}
        multiline size={17} lh={24} accessibilityLabel="Message" style={{ minHeight: 72 }} />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        <Btn label="Open WhatsApp" onPress={() => openWhatsApp(text, p.phone)} style={{ flex: 1 }} />
        <Btn label="Rewrite" kind="s" onPress={() => { const wish = rewrite(p); update(p.id, { wish }); scheduleWish({ ...p, wish }); }} />
      </View>
    </Hero>
  );
}

export default function People() {
  const people = useSquad((s) => s.people);
  const bday = nextBirthday(people);
  const sharing = people.filter((p) => p.sharing).length;
  const ghost = people
    .map((p) => ({ p, n: dueIn(p) }))
    .filter((x): x is { p: Person; n: number } => x.n != null)
    .sort((a, b) => a.n - b.n);

  // Make sure every birthday has its 12:00 am ping on this phone.
  useEffect(() => {
    for (const p of useSquad.getState().people) if (p.birthday && !p.notifIds) scheduleWish(p);
  }, []);

  return (
    <Screen tab="people" header={<TabHeader title="Squad" right={<IconBtn icon="plus" label="Add person" to="PersonAdd" />} />}>
      {bday ? <BirthdayHero p={bday} /> : null}
      <Group rows={[{ lead: <Icon name="pin" size={22} />, title: 'Where y’all at', trail: `${sharing} sharing`, to: 'Map' }]} />
      {ghost.length ? <Section title="Don’t ghost them" /> : null}
      {ghost.length ? (
        <Group rows={ghost.map(({ p, n }) => ({
          key: p.id,
          lead: <Face p={p} />,
          title: p.name,
          sub: `Every ${p.every} days`,
          trail: n <= 0 ? <T size={15} lh={20} w={600} color="sub">Today</T> : dueLabel(n),
          onPress: () => go('Person', { id: p.id }),
          to: 'Person',
        }))} />
      ) : null}
    </Screen>
  );
}
