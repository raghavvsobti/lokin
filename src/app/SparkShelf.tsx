import '@/features';
import { View } from 'react-native';

import { BADGES } from '@/features/spark/hooks';
import { postcardXml } from '@/features/spark/postcards';
import { aheadTowns, LAP, reachedTowns, ROUTE_NAME, stopOf } from '@/features/spark/route';
import { useSparkStore } from '@/features/spark/store';
import { formatDay } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { Art, Card, Group, Header, Note, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/SparkShelf.dc.html */

const when = (at: number): string => formatDay(dayKey(at), 'short');

export default function SparkShelf() {
  const s = useStat('spark.summary');
  const badges = useSparkStore((x) => x.badges) ?? {};
  const level = s?.level.level ?? 0;
  const stop = stopOf(level);
  const reached = reachedTowns(level);
  const next = aheadTowns(level)[0];
  const earned = BADGES.filter((b) => badges[b.id]);

  return (
    <Screen tab="today" gap={12} header={<Header title="Your shelf" sub={`${ROUTE_NAME}. ${stop.town.name}${stop.lapLabel ? `, ${stop.lapLabel}` : ''}.`} back={{ label: 'Spark', to: 'Spark' }} />}>
      <Section title="Postcards" right={`${reached.length} of ${LAP}`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {reached.map((t) => (
          <Card key={t.id} pad={10} style={{ flexGrow: 1, flexBasis: 150, alignItems: 'center', gap: 6 }} accessibilityLabel={`${t.name} postcard. ${t.line}`}>
            <Art xml={postcardXml(t.id)} w={140} h={93} viewBox="0 0 120 80" />
            <T w={700} center>{t.name}</T>
          </Card>
        ))}
        {next ? (
          <Card pad={10} style={{ flexGrow: 1, flexBasis: 150, minHeight: 130, alignItems: 'center', justifyContent: 'center', gap: 4, borderStyle: 'dashed' }} accessibilityLabel={`Next stop ${next.name}. Not reached yet.`}>
            <T size={14} lh={19} color="sub" center>Next stop</T>
            <T w={700} center>{next.name}</T>
          </Card>
        ) : null}
      </View>
      <Note>Each level is a town. Level 24 brings you home and Lap 2 starts.</Note>

      <Section title="Badges" right={`${earned.length} of ${BADGES.length}`} />
      <Group rows={BADGES.map((b) => ({
        lead: badges[b.id] ? 'check' : 'lock',
        title: b.name,
        sub: badges[b.id] ? `Earned ${when(badges[b.id]!)}.` : b.line,
        trail: badges[b.id] ? undefined : 'Locked',
      }))} />
    </Screen>
  );
}
