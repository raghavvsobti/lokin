import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';

import { EditRow, RowsCard } from '@/features/glow/parts';
import { byId, TARGETS, videoLink } from '@/features/gym/library';
import { checkRest, checkWeightKg, dayTitle, fromKg, lastTime, lastTimeText, parseSetsReps, toKg, checkSets, checkReps } from '@/features/gym/logic';
import { cfgOf, planDay, useGym } from '@/features/gym/store';
import { back, go } from '@/lib/routes';
import { EmptyState, Btn, Card, Header, NavBtn, Note, Screen, Section, T, toast } from '@/ui';

/** Artboard: design/screens/Exercise.dc.html. Params: `id` (exercise), `day` (0..6). */

export default function Exercise() {
  const p = useLocalSearchParams<{ id?: string; day?: string }>();
  const g = useGym();
  const ex = p.id ? byId(p.id) : undefined;
  const day = p.day != null && /^[0-6]$/.test(p.day) ? +p.day : null;
  const id = ex?.id ?? '';
  const cfg = cfgOf(g.cfg, id);
  const last = lastTime(g.sessions, id);

  const sync = () => ({ sr: `${cfg.sets} × ${cfg.reps}`, kg: cfg.weightKg ? String(fromKg(cfg.weightKg, g.units)) : '', rest: String(cfg.restSec ?? g.defaultRestSec) });
  const [f, setF] = useState(sync);
  const [err, setErr] = useState<{ sr?: string; kg?: string; rest?: string }>({});
  useEffect(() => { setF(sync()); setErr({}); }, [id, cfg.sets, cfg.reps, cfg.weightKg, cfg.restSec, g.defaultRestSec, g.units]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ex) {
    return (
      <Screen tab="health" gap={16} header={<Header title="Exercise" back={{ label: 'Gym era', to: 'GymPlan' }} />}>
        <EmptyState title="This isn't here anymore." body="That exercise is not in the library." action={{ label: 'Back', onPress: () => back('GymPlan') }} />
      </Screen>
    );
  }

  const saveSr = () => {
    const m = parseSetsReps(f.sr);
    if (!m) return setErr((e) => ({ ...e, sr: 'Sets: pick 1 to 10.' }));
    const a = checkSets(m.sets);
    const b = checkReps(m.reps);
    if (!a.ok) return setErr((e) => ({ ...e, sr: a.error }));
    if (!b.ok) return setErr((e) => ({ ...e, sr: b.error }));
    setErr((e) => ({ ...e, sr: undefined }));
    g.setCfg(id, { sets: m.sets, reps: m.reps });
  };
  const saveKg = () => {
    const v = f.kg.trim() === '' ? 0 : parseFloat(f.kg.replace(',', '.'));
    const kg = toKg(v, g.units);
    const c = checkWeightKg(kg);
    if (!c.ok) return setErr((e) => ({ ...e, kg: c.error }));
    setErr((e) => ({ ...e, kg: undefined }));
    g.setCfg(id, { weightKg: kg });
  };
  const saveRest = () => {
    const v = Number(f.rest);
    const c = checkRest(v);
    if (!c.ok) return setErr((e) => ({ ...e, rest: c.error }));
    setErr((e) => ({ ...e, rest: undefined }));
    g.setCfg(id, { restSec: v });
  };

  const video = videoLink(ex);
  const open = () => Linking.openURL(video.url).catch(() => toast('Could not open YouTube.'));
  const inDay = day !== null && planDay(g.days, day).exercises.includes(id);
  const backTo = day != null ? { label: dayTitle(planDay(g.days, day).type), to: 'GymDay' } : { label: 'Gym era', to: 'GymPlan' };
  const danger = (t?: string) => (t ? <T size={14} lh={19} color="danger" style={{ marginHorizontal: 4 }}>{t}</T> : null);

  return (
    <Screen tab="health" gap={16}
      header={<Header title={ex.name} sub={TARGETS[ex.muscle]} back={backTo} right={inDay ? <NavBtn label="Swap" onPress={() => go('ExercisePick', { day: String(day), swap: id })} /> : undefined} />}>
      <Card padH={16} padV={10}><T size={14} lh={19} color="sub">{ex.gear}</T></Card>
      <Btn label={video.label} kind="s" onPress={open} />
      <RowsCard>
        <EditRow first title="Sets and reps" value={f.sr} onChangeText={(s) => setF({ ...f, sr: s })} onBlur={saveSr} placeholder="3 × 12" />
        <EditRow title="Weight" sub={lastTimeText(last, g.units)} value={f.kg} onChangeText={(s) => setF({ ...f, kg: s.replace(/[^0-9.,]/g, '') })} onBlur={saveKg} suffix={` ${g.units}`} placeholder="Body weight" keyboardType="decimal-pad" />
        <EditRow title="Rest" value={f.rest} onChangeText={(s) => setF({ ...f, rest: s.replace(/[^0-9]/g, '') })} onBlur={saveRest} suffix=" s" placeholder={String(g.defaultRestSec)} keyboardType="number-pad" />
      </RowsCard>
      {danger(err.sr)}{danger(err.kg)}{danger(err.rest)}
      {!err.sr && !err.kg && !err.rest ? <Note>Tap a number to change it. It saves when you leave the field.</Note> : null}
      {ex.tips.length ? <Section title="Form tips" /> : null}
      {ex.tips.length ? (
        <Card>
          {ex.tips.map((t, i) => (
            <View key={t} style={{ flexDirection: 'row', gap: 6 }}>
              <T lh={24} style={{ minWidth: 22 }}>{`${i + 1}.`}</T>
              <T lh={24} style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
          <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>Stop if something hurts.</T>
        </Card>
      ) : null}
    </Screen>
  );
}
