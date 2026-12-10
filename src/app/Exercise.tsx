import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { weekday } from '@/features/glow/dates';
import { EditRow, RowsCard, TileTag } from '@/features/glow/parts';
import { byName, TARGETS, videoUrl } from '@/features/gym/library';
import { cfgOf, dayTitle, fromKg, lastTime, toKg, useGym, weight, planDay } from '@/features/gym/store';
import { go } from '@/lib/routes';
import { Art, Btn, Card, Header, NavBtn, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/Exercise.dc.html. Params: `name` (exercise), `day` (0..6). */

const DEMO = '<g stroke="#ffffff" stroke-width="7" stroke-linecap="round" fill="none"><path d="M70 30h160" stroke="#c6ff3d" stroke-width="8"/><path d="M150 30v14"/><path d="M110 40l18 40M190 40l-18 40"/><path d="M128 80l22 6 22-6"/><path d="M150 86v50M150 136l-34 10v28M150 136l34 10v28"/><path d="M96 150h108" stroke="#8a8a90" stroke-width="10"/></g><circle cx="150" cy="64" r="14" fill="#ffffff"/>';

/** The demo figure moves gently up and down on a loop; still when reduce motion is on. */
function Demo({ gear }: { gear: string }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = reduce ? 0 : withRepeat(withTiming(10, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [reduce, y]);
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ height: 210, borderRadius: 24, backgroundColor: '#17161d', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }} accessibilityRole="image" accessibilityLabel="Looping demo">
      <Animated.View style={st}><Art xml={DEMO} w={300} h={190} viewBox="0 0 300 190" /></Animated.View>
      <TileTag label="Looping demo" inset={12} />
      <TileTag label={gear} side="right" inset={12} />
    </View>
  );
}

export default function Exercise() {
  const p = useLocalSearchParams<{ name?: string; day?: string }>();
  const g = useGym();
  const day = p.day != null && !Number.isNaN(+p.day) ? +p.day : null;
  const fallback = planDay(g.days, weekday()).ex[0] ?? 'Lat pulldown';
  const name = p.name && byName(p.name) ? p.name : fallback;
  const ex = byName(name)!;
  const cfg = cfgOf(g.cfg, name);
  const last = lastTime(g.log, name);

  const [sr, setSr] = useState(`${cfg.sets} × ${cfg.reps}`);
  const [kg, setKg] = useState(cfg.kg ? String(fromKg(cfg.kg, g.units)) : '');
  const [rest, setRest] = useState(String(cfg.rest ?? g.rest));
  useEffect(() => { setSr(`${cfg.sets} × ${cfg.reps}`); setKg(cfg.kg ? String(fromKg(cfg.kg, g.units)) : ''); setRest(String(cfg.rest ?? g.rest)); }, [name, cfg.sets, cfg.reps, cfg.kg, cfg.rest, g.rest, g.units]);

  const saveSr = () => {
    const m = sr.match(/(\d+)\s*[x×*]\s*(\d+)/i);
    if (m) g.setCfg(name, { sets: Math.max(1, Math.min(10, +m[1])), reps: Math.max(1, Math.min(100, +m[2])) });
    else setSr(`${cfg.sets} × ${cfg.reps}`);
  };
  const saveKg = () => { const v = parseFloat(kg.replace(',', '.')); g.setCfg(name, { kg: Number.isFinite(v) && v > 0 ? toKg(v, g.units) : 0 }); };
  const saveRest = () => { const v = parseInt(rest, 10); g.setCfg(name, { rest: Number.isFinite(v) && v > 0 ? Math.min(600, v) : undefined }); };

  const backTo = day != null ? { label: dayTitle(planDay(g.days, day).type), to: 'GymDay' } : { label: 'Gym era', to: 'GymPlan' };
  const swapDay = day ?? weekday();

  return (
    <Screen tab="health" gap={12}
      header={<Header title={name} sub={TARGETS[ex.muscle]} back={backTo} right={<NavBtn label="Swap" onPress={() => go('ExercisePick', { day: String(swapDay), swap: name })} />} />}>
      <Demo gear={ex.gear} />
      <Btn label="Watch full video on YouTube" kind="s" onPress={() => Linking.openURL(videoUrl(name)).catch(() => {})} />
      <RowsCard>
        <EditRow first title="Sets and reps" value={sr} onChangeText={setSr} onBlur={saveSr} placeholder="3 × 12" />
        <EditRow title="Weight" sub={last ? `Last time ${last.kg ? weight(last.kg, g.units) : 'body weight'}` : 'First time'} value={kg} onChangeText={(s) => setKg(s.replace(/[^0-9.,]/g, ''))} onBlur={saveKg} suffix={` ${g.units}`} placeholder="Body weight" keyboardType="decimal-pad" />
        <EditRow title="Rest" value={rest} onChangeText={(s) => setRest(s.replace(/[^0-9]/g, ''))} onBlur={saveRest} suffix=" s" placeholder={String(g.rest)} keyboardType="number-pad" />
      </RowsCard>
      <Section title="Form tips" />
      <Card>
        {ex.tips.map((t, i) => (
          <View key={t} style={{ flexDirection: 'row', gap: 6 }}>
            <T lh={24} style={{ width: 20 }}>{`${i + 1}.`}</T>
            <T lh={24} style={{ flex: 1 }}>{t}</T>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
