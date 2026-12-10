import { useLocalSearchParams } from 'expo-router';
import { Pressable, View } from 'react-native';

import { weekday } from '@/features/glow/dates';
import { tapHaptic } from '@/features/glow/parts';
import { cfgOf, dayTitle, FOCUS, sessionKey, setsText, useGym, planDay } from '@/features/gym/store';
import { mmss, useRestTimer } from '@/features/gym/timer';
import { back, go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Card, Header, NavBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/GymDay.dc.html. `day` is 0 (Monday) to 6; default today. */

export default function GymDay() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ day?: string }>();
  const day = params.day != null && !Number.isNaN(+params.day) ? Math.max(0, Math.min(6, +params.day)) : weekday();
  const g = useGym();
  const plan = planDay(g.days, day);
  const done = g.session?.key === sessionKey(day) ? g.session.done : {};
  const timer = useRestTimer(g.rest);
  const total = plan.ex.reduce((a, n) => a + cfgOf(g.cfg, n).sets, 0);
  const count = Object.values(done).filter(Boolean).length;

  const tick = (i: number, k: number, rest: number) => {
    const key = `${i}-${k}`;
    tapHaptic();
    g.tick(day, key);
    if (!done[key]) timer.start(rest);
  };

  const finish = () => {
    g.finish(day);
    back('GymPlan');
  };

  const startLabel = timer.running ? 'Pause' : timer.left < g.rest && timer.left > 0 ? 'Resume' : 'Start';
  const onStart = () => (timer.running ? timer.pause() : startLabel === 'Resume' ? timer.resume() : timer.start());

  return (
    <Screen tab="health" gap={10}
      header={<Header title={dayTitle(plan.type)} sub={plan.type === 'Rest' ? FOCUS.Rest : `${count} of ${total} sets done`} back={{ label: 'Gym era', to: 'GymPlan' }} right={<NavBtn label="Finish" onPress={finish} />} />}>
      <Card padH={16} padV={12}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T size={15} lh={20} color="sub">Rest timer</T>
            <T size={30} lh={36} w={800} accessibilityLiveRegion="polite">{mmss(timer.left)}</T>
          </View>
          <Btn label="Skip" kind="s" onPress={timer.skip} />
          <Btn label={startLabel} onPress={onStart} />
        </View>
      </Card>
      {plan.ex.map((n, i) => {
        const cfg = cfgOf(g.cfg, n);
        return (
          <Card key={n} padH={16} padV={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => go('Exercise', { name: n, day: String(day) })} accessibilityRole="link" style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' }}>
              <T lh={22} w={600}>{n}</T>
              <T size={14} lh={19} color="sub">{setsText(cfg, g.units)}</T>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 150 }}>
              {Array.from({ length: cfg.sets }, (_, k) => {
                const on = !!done[`${i}-${k}`];
                return (
                  <Pressable key={k} onPress={() => tick(i, k, cfg.rest ?? g.rest)} accessibilityRole="checkbox" accessibilityLabel={`Set ${k + 1}`} accessibilityState={{ checked: on }}
                    style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: on ? c.tint : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={15} w={600} color={on ? c.onink : c.ink}>{String(k + 1)}</T>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        );
      })}
      {plan.type === 'Rest' ? <Card><T color="sub">Nothing to tick today. Rest days never break your streak.</T></Card> : null}
    </Screen>
  );
}
