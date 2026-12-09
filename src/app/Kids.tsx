import { View } from 'react-native';

import { useAccount } from '@/features/account/store';
import { Avatar, Btn, Card, Group, Header, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/Kids.dc.html. Kid profiles live inside the parent's account. */
export default function Kids() {
  const kid = useAccount((s) => s.kids[0]);
  const updateKid = useAccount((s) => s.updateKid);

  if (!kid) {
    return (
      <Screen tab="today" header={<Header title="Kids" sub="Lives inside your account" back={{ label: 'Settings', to: 'Settings' }} />}>
        <Card><T color="sub">No kid profile yet.</T></Card>
      </Screen>
    );
  }

  return (
    <Screen tab="today" header={<Header title="Kids" sub="Lives inside your account" back={{ label: 'Settings', to: 'Settings' }} />}>
      <Card>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Avatar initial={kid.name.slice(0, 1).toUpperCase()} size={48} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={25} w={600}>{kid.name}</T>
            <T size={15} lh={20} color="sub">No Google login</T>
          </View>
        </View>
      </Card>
      <Group rows={[
        { title: 'Flash cards', trail: kid.flashCards ? 'On' : 'Off', onPress: () => updateKid(kid.id, { flashCards: !kid.flashCards }) },
        { title: 'Daily routine', sub: 'Brush, homework, reading', trail: kid.routine ? 'On' : 'Off', onPress: () => updateKid(kid.id, { routine: !kid.routine }) },
        { title: 'Location sharing', sub: 'Always off for kids', trail: 'Off' },
        { title: 'Medicine tips', sub: 'Always off for kids', trail: 'Off' },
      ]} />
      {kid.decks.length ? <Section title="Card decks" /> : null}
      {kid.decks.length ? (
        <Group rows={kid.decks.map((d) => ({ key: d.id, title: d.name, sub: `${d.cards} cards`, trail: `${d.stars} stars`, to: 'Cards' }))} />
      ) : null}
      <Btn label="Make a card" to="CardAdd" />
    </Screen>
  );
}
