import '@/features';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { opener, pick, silence, type Candidate } from '@/features/roulette/logic';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { now } from '@/lib/time';
import { HERO, ON_HERO } from '@/theme';
import { Btn, Card, EmptyState, Header, Hero, Note, Screen, T, TextBtn, toast } from '@/ui';

/** Artboard: design/screens/Roulette.dc.html */

export default function Roulette() {
  const pool = useStat('roulette.pool') ?? [];
  const reduce = useReducedMotion();
  const [shown, setShown] = useState<Candidate | null>(null);
  const [landed, setLanded] = useState(false);
  const [seed, setSeed] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const spin = () => {
    if (!pool.length) return;
    const s = now();
    const winner = pick(pool, s, shown?.id)!;
    setSeed(s);
    if (reduce || pool.length < 3) { setShown(winner); setLanded(true); haptic.success(); return; }
    // Flick through names, slowing down, then land.
    setLanded(false);
    let i = 0;
    const steps = 14;
    const tick = () => {
      if (i >= steps) { setShown(winner); setLanded(true); haptic.success(); return; }
      setShown(pool[(s + i) % pool.length]!);
      haptic.tap();
      i += 1;
      timer.current = setTimeout(tick, 60 + i * i * 2.2);
    };
    tick();
  };

  const header = <Header title="Squad roulette" sub="Can't decide who to call? Let fate do it." back={{ label: 'Squad', to: 'People' }} />;
  if (!pool.length) {
    return <Screen header={header} tab="people"><EmptyState icon="people" title="Nobody to spin for yet." body="Add a few people to your squad first." action={{ label: 'Add someone', to: 'PersonAdd' }} /></Screen>;
  }
  const line = shown && landed ? opener(shown, seed) : '';

  return (
    <Screen header={header} gap={16} tab="people">
      <Hero bg={landed ? HERO.mint : HERO.sky} pad={24}>
        <View style={{ minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 6 }} accessibilityLiveRegion="polite">
          {shown ? (
            <>
              <T size={14} lh={19} w={600} color={ON_HERO}>{landed ? 'Today it is' : 'Spinning'}</T>
              <T size={36} lh={42} w={800} title center color={ON_HERO}>{shown.name}</T>
              {landed ? <T size={15} lh={20} center color={ON_HERO}>{`${shown.rel}. ${silence(shown)}.`}</T> : null}
            </>
          ) : (
            <T size={24} lh={30} w={800} title center color={ON_HERO}>{`${pool.length} people. One spin.`}</T>
          )}
        </View>
      </Hero>
      {shown && landed ? (
        <>
          <Card padH={16} padV={14}>
            <T size={14} lh={19} color="sub">Not sure what to say?</T>
            <T style={{ marginTop: 4 }}>{line}</T>
            <TextBtn label="Copy this" onPress={() => { void Clipboard.setStringAsync(line).then(() => toast('Copied.'), () => undefined); }} />
          </Card>
          <Btn label={`Open ${shown.name.split(' ')[0]}`} onPress={() => go('Person', { id: shown.id })} />
          <Btn label="Spin again" kind="s" onPress={spin} />
        </>
      ) : (
        <Btn label={shown ? 'Spinning…' : 'Spin'} onPress={spin} disabled={!!shown && !landed} />
      )}
      <Note>People you have not spoken to in a while get more tickets in the draw.</Note>
    </Screen>
  );
}
