import { Screen, TabHeader, T } from '@/ui';

/** Placeholder until the Today stack lands. Artboard: design/screens/Main.dc.html */
export default function Main() {
  return (
    <Screen tab="today" header={<TabHeader title="Today" sub="Tuesday, 8 December" />}>
      <T>Today</T>
    </Screen>
  );
}
