import '@/features/recap/selectors';
import '@/features/reading/selectors';
import '@/features/journal/selectors';
import '@/features/gym/selectors';

import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { addDays, dayKey, now, weekday } from '@/lib/time';
import { addTodo, removeTodo } from '@/features/tasks/actions';
import { compute, type Computed, type Line, type Move } from '@/features/recap/compute';
import { copyText } from '@/features/recap/copy';
import { gather } from '@/features/recap/gather';
import { RecapTimes } from '@/features/recap/RecapTimes';
import { closePeriods } from '@/features/recap/snapshot';
import { latest, snapshotKey, useRecap, type RecapSnapshot } from '@/features/recap/store';
import { nextSunday, rangeText, titleOf, type Period, type Window } from '@/features/recap/windows';
import { FLAME, HERO, useTheme, useHeroInk } from '@/theme';
import { Btn, Card, ConfirmSheet, EmptyState, Group, Header, Hero, IconBtn, Note, Screen, Section, Seg, T, toast } from '@/ui';

/** Artboard: design/screens/Report.dc.html */

const PERIODS: readonly Period[] = ['Week', 'Month'];

/** First names a snapshot carries: lines keyed `person:<name>`. None yet, so Copy never warns about names it does not have. */
const snapNames = (s: RecapSnapshot): string[] => [...s.care, ...s.focus].filter((l) => l.key.startsWith('person:')).map((l) => l.key.slice(7));

/** Keeps "11 pm" on one line. */
const glue = (s: string) => s.replace(/(\d) (am|pm)\b/g, '$1\u00a0$2');

const clockOf = (min: number) => `${Math.floor(min / 60) % 12 || 12}:${String(min % 60).padStart(2, '0')} ${min % 1440 < 720 ? 'am' : 'pm'}`;

function Lines({ rows, dot, plan }: { rows: Line[]; dot: string; plan?: { done: Record<string, string>; onPlan: (l: Line) => void } }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      {rows.map((r, i) => {
        const planned = !!plan?.done[r.key];
        return (
          <View key={r.key} style={{ minHeight: 54, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22} w={600}>{glue(r.t)}</T>
              <T size={14} lh={19} color="sub">{glue(r.s)}</T>
            </View>
            {plan ? (
              <Pressable onPress={() => plan.onPlan(r)} accessibilityRole="button" accessibilityLabel={`Plan it: ${r.t}`} hitSlop={4}
                style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 14, borderRadius: 20, backgroundColor: c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                <T size={15} lh={20} w={600}>{planned ? 'Planned' : 'Plan it'}</T>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

/** The numbers that matter and how each moved. The dot says good, bad or neither; the words say it too. */
function Moves({ rows }: { rows: Move[] }) {
  const { c } = useTheme();
  const dot = { good: HERO.mint, bad: FLAME.outer, flat: c.sub } as const;
  return (
    <Card padH={16} padV={2}>
      {rows.map((r, i) => (
        <View key={r.key} accessible accessibilityLabel={`${r.t}, ${r.n}. ${r.s}`} style={{ minHeight: 54, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot[r.tone] }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22} w={600}>{r.t}</T>
            <T size={14} lh={19} color="sub">{glue(r.s)}</T>
          </View>
          <T size={20} lh={25} w={800} title style={{ flexShrink: 1, maxWidth: '45%', textAlign: 'right' }}>{r.n}</T>
        </View>
      ))}
    </Card>
  );
}

export default function Report() {
  const hi = useHeroInk();
  const { c } = useTheme();
  const { key } = useLocalSearchParams<{ key?: string }>();
  const snaps = useRecap((s) => s.snapshots);
  const prefs = useRecap((s) => s.prefs);
  const st = useRecap.getState();
  const [period, setPeriod] = useState<Period>('Week');
  const [copied, setCopied] = useState(false);
  const [ask, setAsk] = useState(false);
  const [times, setTimes] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    try { closePeriods(now()); setFailed(false); } catch { setFailed(true); }
  }, [tick]);

  const picked = key ? snaps.find((x) => x.deletedAt === null && snapshotKey(x) === key) : undefined;
  const snap: RecapSnapshot | undefined = picked ?? latest(snaps, period);
  const shown: Period = picked ? (picked as RecapSnapshot).period : period;

  useEffect(() => { if (snap) useRecap.getState().markSeen(snap.id, now()); }, [snap?.id]);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  // Preview: computed on demand for the window so far, never stored.
  const [previewOn, setPreviewOn] = useState(false);
  const preview = useMemo<Computed | null>(() => {
    if (snap || !previewOn) return null;
    const today = dayKey();
    const w: Window = shown === 'Month'
      ? { period: 'Month', startDay: `${today.slice(0, 7)}-01`, endDay: today }
      : { period: 'Week', startDay: addDays(today, -weekday(today)), endDay: today };
    try { return { ...compute(gather(w, now())), title: shown === 'Month' ? 'This month so far' : 'This week so far', range: rangeText(w) }; } catch { return null; }
  }, [snap, previewOn, shown]);

  const doCopy = async (hide: boolean) => {
    if (!snap) return;
    await Clipboard.setStringAsync(copyText(snap, snapNames(snap), hide));
    haptic.success();
    setCopied(true);
  };
  const onCopy = () => {
    if (!snap) return;
    // The names sheet only when the recap carries people's names. Today's lines name habits, never people.
    if (snapNames(snap).length && prefs.hideNamesInCopy === null) { setAsk(true); return; }
    doCopy(prefs.hideNamesInCopy ?? false).catch(() => toast('Could not copy. Try again.'));
  };

  const onPlan = (l: Line) => {
    if (!snap || snap.plans[l.key]) return;
    const due = addDays(snap.endDay, snap.period === 'Week' ? 6 : 27);
    const id = addTodo({ title: l.t, project: 'Recap', due });
    st.setPlan(snap.id, l.key, id);
    haptic.tap();
    toast('Added to Tasks.', { action: { label: 'Undo', onPress: () => { removeTodo(id); st.setPlan(snap.id, l.key, null); } } });
  };

  const view = snap ?? preview;
  // Up to 8 recaps of this period that came before the one on screen, newest first.
  const earlier = snap
    ? snaps.filter((x) => x.deletedAt === null && x.period === snap.period && x.endDay < snap.endDay).sort((a, b) => b.endDay.localeCompare(a.endDay)).slice(0, 8)
    : [];
  const firstLands = shown === 'Month' ? `Your first one lands on the 1st at ${clockOf(prefs.monthlyMin)}` : `Your first one lands Sunday at ${clockOf(prefs.weeklyMin)}`;

  if (failed) return (
    <Screen header={<Header title="The recap" back={{ label: 'Close', to: 'Main' }} />}>
      <EmptyState title="Could not build your recap. Try again." action={{ label: 'Try again', onPress: () => setTick((n) => n + 1) }} />
    </Screen>
  );

  return (
    <Screen gap={12} header={
      <Header title={view?.title ?? titleOf({ period: shown, startDay: dayKey(), endDay: dayKey() })} sub={copied ? 'Copied for AI. Paste it into any agent.' : view?.range} back={{ label: 'Close', to: 'Main' }}
        right={snap ? <IconBtn icon={copied ? 'check' : 'send'} label="Copy for AI" onPress={onCopy} /> : undefined} />
    }>
      {picked ? null : <Seg options={PERIODS} value={period} onChange={(p) => { setPreviewOn(false); setPeriod(p); }} />}
      {!snap && !preview ? (
        <Hero bg={HERO.pop} pad={0} style={{ paddingVertical: 18, paddingHorizontal: 20 }}>
          <T size={26} lh={31} w={800} title em={-0.02}>No recap yet</T>
          <T lh={22} style={{ marginTop: 6, marginBottom: 14 }}>{firstLands}</T>
          <Btn label={shown === 'Month' ? 'Preview this month so far' : 'Preview this week so far'} kind="s" onPress={() => setPreviewOn(true)} />
        </Hero>
      ) : null}
      {!snap && !preview ? (
        <>
          <Section title="What lands here" />
          <Group rows={[
            { key: 'n', lead: 'chart', title: 'Your numbers', sub: 'Habits, sleep, steps, water and gym, against the last one.' },
            { key: 'w', lead: 'check', title: 'What went well', sub: 'Streaks, meals, steps, workouts. The wins, said out loud.' },
            { key: 'f', lead: 'flag', title: 'What to fix', sub: 'Up to 3 things slipping, each with a one tap task.' },
          ]} />
          <Note>It only uses what you log. Tick habits and answer the daily check-in and it gets sharper.</Note>
        </>
      ) : null}
      {view ? (
        <Hero bg={HERO.pop} pad={0} style={{ paddingVertical: 18, paddingHorizontal: 20 }}>
          <T size={26} lh={31} w={800} title em={-0.02}>{view.big}</T>
          <T lh={22} style={{ marginTop: 6, marginBottom: view.tiles.length ? 14 : 0 }}>{view.sub}</T>
          {view.tiles.length ? (
            <View style={{ flexDirection: 'row', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: hi.line }}>
              {view.tiles.map((x) => (
                <View key={x.t} accessible accessibilityLabel={`${x.n.replace('%', ' percent')}, ${x.t}`} style={{ flex: 1, minWidth: 0 }}>
                  <T size={22} lh={27} w={800}>{x.n}</T>
                  <T size={14} lh={19} color="sub">{x.t}</T>
                </View>
              ))}
            </View>
          ) : null}
        </Hero>
      ) : null}
      {view?.action ? (
        <>
          <Section title="Do this first" />
          <Card>
            <T lh={22} w={600}>{glue(view.focus[0]?.t ?? 'Start small')}</T>
            <T size={14} lh={19} color="sub" style={{ marginBottom: 12 }}>{glue(view.focus[0]?.s ?? 'One tick is enough to fill next week in.')}</T>
            <Btn label={view.action.label} to={view.action.to} />
          </Card>
        </>
      ) : null}
      {view?.moves?.length ? (
        <>
          <Section title={shown === 'Month' ? 'Versus last month' : 'Versus last week'} />
          <Moves rows={view.moves} />
        </>
      ) : null}
      {view ? (
        <>
          {view.wins?.length ? (
            <>
              <Section title="Went well" />
              <Lines rows={view.wins} dot={HERO.mint} />
            </>
          ) : null}
          {view.care.length ? (
            <>
              <Section title="Take care" />
              <Lines rows={view.care} dot={FLAME.outer} />
            </>
          ) : null}
          {view.focus.length ? (
            <>
              <Section title="Focus next" />
              <Lines rows={view.focus} dot={c.tint} plan={snap ? { done: snap.plans, onPlan } : undefined} />
            </>
          ) : null}
        </>
      ) : null}
      {earlier.length ? (
        <>
          <Section title="Earlier" />
          <Group rows={earlier.map((x) => ({ key: x.id, title: x.range, sub: x.big, onPress: () => go('Report', { key: snapshotKey(x) }) }))} />
        </>
      ) : null}
      <Btn label="Recap times" kind="s" onPress={() => setTimes(true)} />
      <RecapTimes open={times} onClose={() => setTimes(false)} />
      <ConfirmSheet open={ask} title="This copies your recap, including first names, to your clipboard. Nothing is sent." confirmLabel="Copy" cancelLabel="Copy without names"
        onConfirm={() => { setAsk(false); st.setHideNames(false); doCopy(false).catch(() => undefined); }}
        onCancel={() => { setAsk(false); st.setHideNames(true); doCopy(true).catch(() => undefined); }} />
    </Screen>
  );
}
