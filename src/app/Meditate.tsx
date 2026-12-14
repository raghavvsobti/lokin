import * as Router from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { useHydrated } from '@/features/manifest/hooks';
import { undoable } from '@/features/manifest/undo';
import { Glyph } from '@/features/zen/parts';
import { quietMem } from '@/features/zen/quiet';
import { QuietRestoreSheet } from '@/features/zen/QuietSheets';
import '@/features/zen/selectors';
import { counts, goalFor, GOAL_MAX, GOAL_MIN, GOAL_STEP, minutesLabel, reminderLine, zenStreak, type ZenSession } from '@/features/zen/logic';
import { useZen } from '@/features/zen/store';
import { formatDay, formatTime, plural } from '@/lib/format';
import { mediaExists, removeMedia } from '@/lib/media';
import { go } from '@/lib/routes';
import { useLocalePrefs } from '@/lib/settings';
import { addDays, startOfWeek, useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { ChunkyArc } from '@/features/glow/ChunkyArc';
import { FlameGlow } from '@/features/glow/FlameGlow';
import { Btn, Card, ConfirmSheet, EmptyState, Flame, Group, Header, Hero, Icon, IconBtn, Pills, Screen, Section, Sheet, T, TimeField } from '@/ui';

/** Artboard: design/screens/Meditate.dc.html ("Zen mode") */

const OFF = { outer: 'rgba(0,0,0,.15)', inner: 'rgba(0,0,0,.1)' };
const DOTS = '<path d="M5 12h.01M12 12h.01M19 12h.01"/>';
const GOALS = Array.from({ length: (GOAL_MAX - GOAL_MIN) / GOAL_STEP + 1 }, (_, i) => `${GOAL_MIN + i * GOAL_STEP} min`);

/** Runs each time the screen comes into view. Falls back to mount where there is no navigator (tests). */
const useWhileFocused: (cb: () => void | (() => void)) => void =
  (Router as unknown as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

export default function Meditate() {
  const { c } = useTheme();
  const ready = useHydrated(useZen);
  const today = useDayKey();
  const { weekStart } = useLocalePrefs();
  const sessions = useZen((s) => s.sessions).filter((s) => s.deletedAt === null);
  const log = useZen((s) => s.log);
  const base = useZen((s) => s.baseGoalMin);
  const history = useZen((s) => s.goalHistory);
  const reminder = useZen((s) => s.reminderMin);
  // Left a session without finishing it: give Do Not Disturb back here.
  const [giveBack, setGiveBack] = useState(false);
  useWhileFocused(useCallback(() => { if (quietMem.pending()) setGiveBack(true); }, []));
  const [goalOpen, setGoalOpen] = useState(false);
  const [remOpen, setRemOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [gone, setGone] = useState<Record<string, boolean>>({});

  // A file can disappear (the user cleared storage). Check what each row points at.
  const key = sessions.map((s) => s.media?.path ?? '').join('|');
  useEffect(() => {
    let live = true;
    sessions.forEach((s) => {
      if (!s.media) return;
      mediaExists(s.media).then((ok) => { if (live && !ok) setGone((g) => ({ ...g, [s.id]: true })); }).catch(() => undefined);
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const goal = goalFor(base, history, today);
  const secsOn = (d: string) => log.find((l) => l.day === d && l.deletedAt === null)?.secs ?? 0;
  const first = startOfWeek(today, weekStart as 0 | 1 | 2 | 3 | 4 | 5 | 6);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(first, i);
    const secs = secsOn(d);
    return { key: d, label: formatDay(d, 'weekday'), date: Number(d.slice(8)), lit: counts(secs, goalFor(base, history, d)), secs, isToday: d === today, future: d > today };
  });
  const streak = zenStreak(log, base, history, today);
  const todaySecs = secsOn(today);
  const minsToday = Math.floor(todaySecs / 60);

  const remove = (s: ZenSession) => {
    const st = useZen.getState();
    st.removeSession(s.id);
    setConfirm(null);
    undoable('Session deleted', {
      undo: () => useZen.getState().restoreSession(s.id),
      commit: () => {
        useZen.getState().finalizeSession(s.id);
        if (s.media) void removeMedia(s.media);
      },
    });
  };

  if (!ready) return <Screen tab="learn" gap={12} header={<Header title="Zen mode" sub="Your own guided audio" back={{ label: 'Brain', to: 'Cards' }} />}><View /></Screen>;

  const target = sessions.find((s) => s.id === confirm);

  return (
    <Screen tab="learn" gap={12} header={<Header title="Zen mode" sub="Your own guided audio" back={{ label: 'Brain', to: 'Cards' }} right={<IconBtn icon="plus" label="Add a session" to="MeditateAdd" />} />}>
      <Hero bg={HERO.sky} pad={0} style={{ paddingVertical: 18, paddingHorizontal: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
          {streak > 0 ? <FlameGlow size={60} /> : <Flame size={60} {...OFF} />}
          <View style={{ flex: 1 }}>
            <T size={32} lh={36} w={800} title>{plural(streak, 'day')}</T>
            <T>{`Zen streak. ${goal} min a day keeps it lit`}</T>
            <T size={15} lh={20} color="sub">{`${minsToday} of ${goal} min today`}</T>
          </View>
          <ChunkyArc size={64} stroke={12} pct={goal > 0 ? minsToday / goal : 0} color="#17140f" />
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {days.map((d) => (
            <View key={d.key} accessible accessibilityLabel={`${d.label} ${d.date}, ${plural(Math.floor(d.secs / 60), 'minute')}, ${d.lit ? 'lit' : 'not lit'}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <T size={13} lh={16} w={d.isToday ? 600 : 400} color={d.future ? '#3c3a44' : '#17140f'}>{d.label}</T>
              {d.lit ? <FlameGlow size={30} /> : <Flame size={30} {...OFF} />}
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: d.isToday ? '#17140f' : 'transparent' }}>
                <T size={13} lh={16} w={600} color={d.isToday ? '#ffffff' : d.future ? '#3c3a44' : '#17140f'}>{String(d.date)}</T>
              </View>
            </View>
          ))}
        </View>
      </Hero>

      <Section title="Your sessions" />
      {sessions.length ? (
        <Card padH={16} padV={2}>
          {sessions.map((s, i) => {
            const missing = s.missing || gone[s.id];
            return (
              <View key={s.id} style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <Pressable onPress={() => go('MeditatePlay', { id: s.id })} accessibilityRole="button" accessibilityLabel={missing ? `${s.name}, cannot play, file is missing` : `${s.name}, ${minutesLabel(s.secs)}, ${s.kind}`}
                  style={{ flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                    <Glyph kind="play" size={14} color={c.onink} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T>{s.name}</T>
                    <T size={14} lh={19} color={missing ? 'danger' : 'sub'}>{missing ? 'Cannot play, file is missing' : `${minutesLabel(s.secs)}. ${s.kind}`}</T>
                  </View>
                </Pressable>
                <Pressable onPress={() => setMenu(s.id)} accessibilityRole="button" accessibilityLabel={`Options for ${s.name}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon d={DOTS} size={22} sw={3} />
                </Pressable>
              </View>
            );
          })}
        </Card>
      ) : (
        <Card><EmptyState title="No sessions yet" body="Add audio from your phone. It stays on this phone." action={{ label: 'Add a session', to: 'MeditateAdd' }} /></Card>
      )}

      <Group rows={[
        { title: 'Daily goal', trail: `${goal} min`, onPress: () => setGoalOpen(true) },
        { lead: <Icon name="bell" size={22} />, title: 'Reminder', trail: reminderLine(reminder, (m) => formatTime(m)), onPress: () => setRemOpen(true) },
      ]} />
      <Sheet open={remOpen} title="Reminder" onClose={() => setRemOpen(false)}>
        <TimeField label="Reminder time" value={reminder} onChange={(m) => useZen.getState().setReminder(m)} placeholder="Pick a time" />
        {reminder !== null ? <Btn kind="s" label="Turn reminder off" onPress={() => { useZen.getState().setReminder(null); setRemOpen(false); }} /> : null}
        <Btn label="Done" onPress={() => setRemOpen(false)} />
      </Sheet>

      <Sheet open={goalOpen} title="Daily goal" onClose={() => setGoalOpen(false)}>
        <T size={15} lh={20} color="sub">A new goal starts tomorrow, so days you already lit stay lit.</T>
        <Pills options={GOALS} value={`${goal} min`} wrap onChange={(v) => { useZen.getState().setGoal(parseInt(v, 10)); setGoalOpen(false); }} />
      </Sheet>
      <Sheet open={!!menu} title={sessions.find((s) => s.id === menu)?.name ?? 'Session'} onClose={() => setMenu(null)}>
        <Btn kind="s" label="Edit" onPress={() => { const id = menu; setMenu(null); if (id) go('MeditateAdd', { id }); }} />
        <Btn kind="s" label="Delete" color={c.danger} onPress={() => { setConfirm(menu); setMenu(null); }} />
      </Sheet>
      <ConfirmSheet open={!!target} title="Delete this session?" body="The audio file lokin copied will be deleted. Your original stays where it is." confirmLabel="Delete" cancelLabel="Keep" danger
        onCancel={() => setConfirm(null)} onConfirm={() => target && remove(target)} />
      <QuietRestoreSheet open={giveBack} onClose={() => setGiveBack(false)} />
    </Screen>
  );
}
