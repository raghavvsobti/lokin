import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { dayTitle, mmss, nameOf, parseDayParam, plannedFor, setsText, spokenTime, checkReps, checkWeightKg, savedText, staleSession, fromKg, toKg, weight } from '@/features/gym/logic';
import { ChunkyArc } from '@/features/glow/ChunkyArc';
import { Rise, Spring } from '@/features/glow/fx';
import { FOCUS, activeOf, cfgOf, planDay, useGym } from '@/features/gym/store';
import { AskTick } from '@/features/links/AskTick';
import { hasPending } from '@/features/links/actions';
import { haptic } from '@/lib/haptics';
import { back, go } from '@/lib/routes';
import { dayKey, now, useNow } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, Field, Header, Icon, NavBtn, Screen, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/GymDay.dc.html. `day` is 0 (Monday) to 6; default today. */

const KEEP = 'gym-session';

export default function GymDay() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ day?: string }>();
  const at = useNow();
  const day = parseDayParam(params.day, dayKey(at));
  const g = useGym();
  const plan = planDay(g.days, day);
  const rest = plan.type === 'Rest';
  const session = activeOf(g.sessions, day) ?? activeOf(g.sessions);
  const mine = session && session.dayIndex === day ? session : undefined;
  const ticked = (id: string, i: number) => mine?.sets.some((x) => x.exerciseId === id && x.index === i) ?? false;
  const total = plan.exercises.reduce((a, id) => a + cfgOf(g.cfg, id).sets, 0);
  const count = mine?.sets.length ?? 0;
  const [empty, setEmpty] = useState(false);
  const [stale, setStale] = useState(false);
  const [editing, setEditing] = useState<{ id: string; i: number; reps: string; w: string; err: string } | null>(null);
  const [tick, setTick] = useState(0);
  const [askTick, setAskTick] = useState(false);

  // The timer reads the store's `restEndsAt`, so leaving the screen never resets it.
  const endsAt = mine?.restEndsAt ?? null;
  const secs = endsAt ? Math.max(0, Math.ceil((endsAt - now()) / 1000)) : g.defaultRestSec;
  void tick;
  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  useEffect(() => {
    if (endsAt && endsAt <= now()) { haptic.success(); useGym.getState().skipRest(mine!.id); }
  }, [tick]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = !!mine;
  useEffect(() => {
    if (!active) return;
    void activateKeepAwakeAsync(KEEP).catch(() => {});
    return () => { void deactivateKeepAwake(KEEP).catch(() => {}); };
  }, [active]);
  useEffect(() => { if (session && staleSession(session, at)) setStale(true); }, [session?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const nextText = (id: string, i: number) => `Next set: ${nameOf(id)}, set ${i + 2}`;
  const doTick = (id: string, i: number) => {
    const cfg = cfgOf(g.cfg, id);
    haptic.tap();
    useGym.getState().tickSet(day, id, i, plannedFor(g.sessions, id, cfg), cfg.restSec ?? g.defaultRestSec, nextText(id, i));
  };
  const openEdit = (id: string, i: number) => {
    const cfg = cfgOf(g.cfg, id);
    const row = mine?.sets.find((x) => x.exerciseId === id && x.index === i);
    setEditing({ id, i, reps: String(row?.reps ?? cfg.reps), w: String(fromKg(row?.weightKg ?? cfg.weightKg, g.units)), err: '' });
  };
  const saveEdit = () => {
    if (!editing) return;
    const reps = Number(editing.reps);
    const kg = toKg(Number(editing.w), g.units);
    const bad = checkReps(reps);
    if (!bad.ok) return setEditing({ ...editing, err: bad.error });
    const badW = checkWeightKg(kg);
    if (!badW.ok) return setEditing({ ...editing, err: badW.error });
    if (!ticked(editing.id, editing.i)) doTick(editing.id, editing.i);
    const sid = activeOf(useGym.getState().sessions, day)?.id;
    if (sid) useGym.getState().editSet(sid, editing.id, editing.i, { reps, weightKg: kg });
    setEditing(null);
  };

  const finish = (id: string) => {
    const done = useGym.getState().finish(id);
    if (done) toast(savedText(done), { ms: 10_000, action: { label: 'Undo', onPress: () => useGym.getState().reopen(id) } });
    // A habit linked to the gym gets its question here, before the screen closes.
    if (done && hasPending('gym')) { setAskTick(true); return; }
    back('GymPlan');
  };
  const onFinish = () => {
    if (!mine) return setEmpty(true);
    if (mine.sets.length === 0) return setEmpty(true);
    finish(mine.id);
  };
  const onTimer = () => {
    const s = mine ?? undefined;
    if (!s) { doTickFirst(); return; }
    if (s.restEndsAt) useGym.getState().skipRest(s.id);
    else useGym.getState().startRest(s.id, g.defaultRestSec, '');
  };
  const doTickFirst = () => {
    const first = plan.exercises[0];
    if (first) doTick(first, 0);
  };

  return (
    <Screen tab="health" gap={16}
      header={<Header title={dayTitle(plan.type)} sub={rest ? FOCUS.Rest : `${count} of ${total} sets done`} back={{ label: 'Gym era', to: 'GymPlan' }} right={rest ? undefined : <NavBtn label="Finish" onPress={onFinish} />} />}>
      {!rest && plan.exercises.length ? (
        <Card padH={16} padV={14} style={{ gap: 12, alignItems: 'stretch' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }} accessible accessibilityLabel={`Rest timer, ${spokenTime(secs)}`}>
              <T size={15} lh={20} color="sub">Rest timer</T>
              <T size={30} lh={36} w={800} accessibilityLiveRegion={secs === 10 || secs === 0 ? 'polite' : 'none'}>{mmss(secs)}</T>
            </View>
            <ChunkyArc size={56} stroke={9} pct={total ? count / total : 0} color={c.tint} label={`${count} of ${total} sets done`}>
              <T size={13} lh={18} w={700}>{total ? `${Math.round((count / total) * 100)}%` : '0%'}</T>
            </ChunkyArc>
          </View>
          {mine ? (
            <Btn label={endsAt ? 'Skip rest' : 'Start rest'} kind={endsAt ? 's' : 'p'} onPress={onTimer} />
          ) : (
            <T size={14} lh={19} color="sub">Tick your first set to start the workout. The rest timer starts itself after every set.</T>
          )}
        </Card>
      ) : null}
      {plan.exercises.map((id, n) => {
        const cfg = cfgOf(g.cfg, id);
        return (
          <Rise key={id} i={n + 1}>
          <Card padH={16} padV={12} style={{ gap: 10, alignItems: 'stretch' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable onPress={() => go('Exercise', { id, day: String(day) })} accessibilityRole="link" style={{ flex: 1, minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
                <T lh={22} w={600}>{nameOf(id)}</T>
                <T size={14} lh={19} color="sub">{setsText(cfg, g.units)}</T>
                {(() => { const n = mine?.sets.filter((x) => x.exerciseId === id).length ?? 0; return n ? <T size={14} lh={19} w={700} color={n >= cfg.sets ? 'tint' : undefined}>{`${n} of ${cfg.sets} done`}</T> : null; })()}
              </Pressable>
              <Pressable onPress={() => openEdit(id, 0)} accessibilityRole="button" accessibilityLabel={`Edit sets, ${nameOf(id)}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="pen" size={18} color="sub" />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {Array.from({ length: cfg.sets }, (_, k) => {
                const on = ticked(id, k);
                const row = mine?.sets.find((x) => x.exerciseId === id && x.index === k);
                const w = row?.weightKg ?? cfg.weightKg;
                const label = `${nameOf(id)}, set ${k + 1} of ${cfg.sets}, ${w ? weight(w, g.units) : 'body weight'}, ${row?.reps ?? cfg.reps} reps${on ? ', done' : ', not done'}`;
                return (
                  <Spring key={k} onPress={() => doTick(id, k)} onLongPress={() => openEdit(id, k)} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }}
                    style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: on ? c.tint : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                    <T size={16} w={600} color={on ? c.onink : c.ink}>{String(k + 1)}</T>
                  </Spring>
                );
              })}
            </View>
          </Card>
          </Rise>
        );
      })}
      {rest ? <Card><T color="sub">Nothing to tick. Rest days never break your streak, so lie down.</T></Card> : null}
      {!rest && plan.exercises.length === 0 ? (
        <Card style={{ gap: 12, alignItems: 'stretch' }}><T color="sub">Empty day. Add something to lift.</T><Btn label="Add exercises" onPress={() => go('ExercisePick', { day: String(day) })} /></Card>
      ) : null}

      <ConfirmSheet open={empty} title="You have not ticked a single set." confirmLabel="Discard" cancelLabel="Keep going" danger
        onCancel={() => setEmpty(false)} onConfirm={() => { if (mine) useGym.getState().discard(mine.id); setEmpty(false); back('GymPlan'); }} />
      <ConfirmSheet open={stale} title="Finish this workout?" body="It was left open for more than 12 hours." confirmLabel="Finish" cancelLabel="Keep it"
        onCancel={() => setStale(false)} onConfirm={() => { setStale(false); if (session) finish(session.id); }} />
      <AskTick kind="gym" open={askTick} onClose={() => { setAskTick(false); back('GymPlan'); }} />
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing ? `${nameOf(editing.id)}, set ${editing.i + 1}` : ''}>
        {editing ? (
          <>
            <Field value={editing.reps} onChangeText={(t) => setEditing({ ...editing, reps: t.replace(/\D/g, ''), err: '' })} keyboardType="number-pad" accessibilityLabel="Reps" placeholder="Reps" />
            <Field value={editing.w} onChangeText={(t) => setEditing({ ...editing, w: t.replace(/[^\d.]/g, ''), err: '' })} keyboardType="decimal-pad" accessibilityLabel={`Weight in ${g.units}`} placeholder={`Weight in ${g.units}`} />
            {editing.err ? <T size={14} lh={19} color="danger">{editing.err}</T> : null}
            <Btn label="Save" onPress={saveEdit} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}
