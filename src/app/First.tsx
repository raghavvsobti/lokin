import { HERO } from '@/theme';
import { Btn, Group, Header, Hero, Icon, Screen, Section, T, type IconName } from '@/ui';

/** Artboard: design/screens/First.dc.html. The first-run Today, right after setup. */

const ic = (n: IconName) => <Icon name={n} size={22} />;

export default function First() {
  return (
    <Screen tab="today" header={<Header title="Today" sub="Your first day" />}>
      <Hero bg={HERO.lime} pad={24}>
        <T size={26} lh={32} w={700} title em={-0.02}>Start with one habit. Just one.</T>
        <T color="sub" style={{ marginTop: 8, marginBottom: 18 }}>Add another next week. No burnout era.</T>
        <Btn label="Add a habit" to="Routine" />
      </Hero>
      <Section title="Or use a starter" />
      <Group rows={[
        { lead: ic('today'), title: 'My morning', sub: 'Wake, paath pooja, gym', to: 'Main' },
        { lead: ic('moon'), title: 'My evening', sub: 'Read, journal, sleep', to: 'Main' },
      ]} />
      {/* The artboard links this row to Person; with no one saved yet it opens the add screen. */}
      <Group rows={[{ lead: ic('people'), title: 'Add your first birthday', to: 'PersonAdd' }]} />
    </Screen>
  );
}
