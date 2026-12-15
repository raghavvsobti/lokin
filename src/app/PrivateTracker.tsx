import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cutRoom, daysSinceLast, entriesOf, freezeLine, GOAL_NAME, goalMessage, quitRun, sinceBig, sinceSub, weekCount } from '@/features/private/logic';
import { Bars, barsOf, EarlierSheet, GoalPicker, LimitStepper, logNow, PrivateFrame } from '@/features/private/ui';
import { usePrivate } from '@/features/private/store';
import { back, go } from '@/lib/routes';
import { useDayKey, useNow } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Card, EmptyState, Header, Hero, IconBtn, Screen, T, TextBtn } from '@/ui';

/** Artboard: design/screens/PrivateTracker.dc.html. One tracker: the week, the goal, an earlier time. */

export default function PrivateTracker() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const found = usePrivate((s) => s.trackers.find((t) => t.id === id && t.deletedAt === null));
  if (!found) {
    return (
      <Screen tab="health" header={<Header title="Private log" back={{ label: 'Private log', to: 'PrivateLog' }} />}>
        <EmptyState title="This isn't here anymore." action={{ label: 'Back', onPress: () => back('PrivateLog') }} />
      </Screen>
    );
  }
  return (
    <PrivateFrame title={found.name} sub={GOAL_NAME[found.goal]} back={{ label: 'Private log', to: 'PrivateLog' }} right={<IconBtn icon="pen" label="Edit tracker" onPress={() => go('PrivateAdd', { id: found.id })} />}>
      <Detail id={found.id} />
    </PrivateFrame>
  );
}

function Detail({ id }: { id: string }) {
  const { c } = useTheme();
  const t = usePrivate((s) => s.trackers.find((x) => x.id === id))!;
  const all = usePrivate((s) => s.entries);
  const at = useNow();
  const today = useDayKey();
  const [earlier, setEarlier] = useState(false);
  const mine = entriesOf(all, id);
  const since = daysSinceLast(mine, today, at);
  const run = quitRun(t, mine, today);
  const room = cutRoom(mine, t.weeklyLimit, today);
  return (
    <>
      <Hero bg={HERO.sky} pad={18}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
          <T size={15} lh={20}>Since your last log</T>
          <T size={15} lh={20}>{`This week ${weekCount(mine, today)}`}</T>
        </View>
        <T size={44} lh={50} w={800} title em={-0.03}>{sinceBig(since)}</T>
        <T size={15} lh={20} style={{ marginTop: 2 }}>{since === null || since === 0 ? sinceSub(since) : goalMessage(t.goal, run, room)}</T>
      </Hero>
      <View style={{ gap: 4 }}>
        <Pressable onPress={() => logNow(t)} onLongPress={() => setEarlier(true)} accessibilityRole="button" accessibilityLabel="Log" accessibilityHint="Hold to pick an earlier time"
          style={({ pressed }) => ({ minHeight: 64, borderRadius: 32, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <T w={700} size={19} color="onink">Log</T>
        </Pressable>
        <View style={{ alignItems: 'center' }}><TextBtn label="Earlier" onPress={() => setEarlier(true)} /></View>
        <T size={13} lh={18} color="sub" center>Hold Log to pick an earlier time.</T>
      </View>
      <Card padH={16} padV={14}>
        <T w={600} style={{ marginBottom: 8 }}>Last 4 weeks</T>
        <Bars bars={barsOf(t, all, today)} />
      </Card>
      <T size={20} lh={25} w={600} title em={-0.01} style={{ marginHorizontal: 4, marginBottom: -4 }}>Goal</T>
      <Card padH={16} padV={14} style={{ gap: 10 }}>
        <GoalPicker value={t.goal} onChange={(g) => usePrivate.getState().editTracker(id, { goal: g })} />
        <T size={15} lh={20}>{goalMessage(t.goal, run, room)}</T>
        {t.goal === 'quit' ? <T size={13} lh={18} color="sub">{freezeLine(run)}</T> : null}
        {t.goal === 'cut' ? <LimitStepper value={t.weeklyLimit} onChange={(n) => usePrivate.getState().editTracker(id, { weeklyLimit: n })} /> : null}
      </Card>
      <EarlierSheet open={earlier} tracker={t} onClose={() => setEarlier(false)} />
    </>
  );
}
