import '@/features/shell/selectors';
import '@/features/water/selectors';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { readBattery, request } from '@/features/auth/perms';
import { useNudges, TONES, type HabitLead, type Tone, type WordTimes } from '@/features/nudges/store';
import { SAMPLE } from '@/features/nudges/tone';
import { pingCheck, testPingLine } from '@/features/shell/pingcheck';
import { QuietHoursSheet, quietLine } from '@/features/shell/QuietHours';
import { formatDay, formatTime } from '@/lib/format';
import { PING_ROWS, openExactAlarmSettings, reconcile, sendTestPing, useNotifyStatus, usePings, openNotifySettings, type PingRowId } from '@/lib/notify';
import { useSettings } from '@/lib/settings';
import { dayKey, minOf } from '@/lib/time';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Btn, Card, Group, Header, Icon, Note, Pills, Screen, Section, Switch, T, TimeField, toast } from '@/ui';

/** Artboard: design/screens/Pings.dc.html. One switch per row of `PING_ROWS`. */

/** What each row does, in plain words. A row whose schedule the screen can read says so (water). */
const SUB: Record<PingRowId, string> = {
  manifest: 'At each time you set',
  wish: 'Birthdays at 12:00 am',
  medicine: 'On time, every time',
  water: 'Not set yet. Turn it on in Water.',
  checkin: 'Meals, drinks, haircuts. Every 3 hours till answered',
  boost: 'A random line to keep you going, a few times a day',
  habits: 'Before each habit starts, and when your streak needs you',
  journal: 'In the evening, if today has no page',
  coach: 'After lunch and in the evening, with what still needs doing',
  words: 'Word reminders, 3 a day',
  refill: 'When something runs low',
  sip: 'Before your last-cup time',
  recap: 'Weekly and monthly',
  squad: 'When it is time to call',
  cards: 'Due cards',
  headsUp: 'Warranties, car, home, documents, haircuts, packing',
};

/** The switches in three groups, so eleven rows read as a few decisions. Any row not listed lands in the last group. */
const LEAD_NAMES = ['Off', '5 min', '10 min'] as const;
const LEAD_OF: Record<(typeof LEAD_NAMES)[number], HabitLead> = { Off: 0, '5 min': 5, '10 min': 10 };
const leadName = (n: HabitLead) => LEAD_NAMES.find((k) => LEAD_OF[k] === n) ?? '10 min';

const TIMES_NAMES = ['1', '3', '4'] as const;
const timesLine = (n: WordTimes) => `Word reminders, ${n} a day`;

const GROUPS: { title: string; ids: PingRowId[] }[] = [
  { title: 'Your day', ids: ['habits', 'medicine', 'water', 'checkin', 'sip', 'manifest', 'journal', 'words', 'boost'] },
  { title: 'People', ids: ['wish', 'squad'] },
  { title: 'Housekeeping', ids: ['refill', 'headsUp', 'cards', 'recap'] },
];

export default function Pings() {
  const { c } = useTheme();
  const on = usePings((s) => s.on);
  const briefOn = usePings((s) => s.briefOn);
  const briefMin = usePings((s) => s.briefMin);
  const setRow = usePings((s) => s.setRow);
  const setPings = usePings((s) => s.set);
  const quietOn = useSettings((s) => s.quietOn);
  const quietFromMin = useSettings((s) => s.quietFromMin);
  const quietToMin = useSettings((s) => s.quietToMin);
  const habitLead = useNudges((s) => s.habitLead);
  const journalAt = useNudges((s) => s.journalAt);
  const wordTimes = useNudges((s) => s.wordTimes);
  const tone = useNudges((s) => s.tone);
  const angel = useNudges((s) => s.angel);
  const affirmPerDay = useNudges((s) => s.affirmPerDay);
  const { setHabitLead, setJournalAt, setWordTimes, setTone } = useNudges.getState();
  const status = useNotifyStatus();
  const [battery, setBattery] = useState(() => { const b = readBattery(); return b === 'blocked' ? 'denied' as const : b; });
  const waterLine = useStat('water.reminderLine');
  const [sheet, setSheet] = useState(false);
  const blocked = status.permission === 'denied' || status.permission === 'blocked';

  const toggle = async (id: PingRowId, next: boolean) => {
    setRow(id, next);
    try {
      await reconcile('pings');
    } catch {
      toast('Could not update pings. Try again.');
    }
  };

  const change = async (patch: { briefOn?: boolean; briefMin?: number }) => {
    setPings(patch);
    try {
      await reconcile('pings');
    } catch {
      toast('Could not update pings. Try again.');
    }
  };

  const retime = async (apply: () => void) => {
    apply();
    try {
      await reconcile('pings');
    } catch {
      toast('Could not update pings. Try again.');
    }
  };

  const whenText = (at: number) => `${dayKey(at) === dayKey() ? 'Today' : formatDay(dayKey(at), 'short')}, ${formatTime(minOf(at))}`;
  const checks = pingCheck(status, whenText, battery);
  const testPing = async () => toast(testPingLine(await sendTestPing()));

  const rowOn = (id: PingRowId) => PING_ROWS.find((r) => r.id === id)!.kinds.some((k) => on[k]);
  const sub = (id: PingRowId) => (blocked ? 'Allow notifications first' : id === 'water' ? (waterLine ?? SUB.water) : id === 'words' ? timesLine(wordTimes) : SUB[id]);

  const fix = checks.some((r) => !r.ok);
  const groups = [...GROUPS.map((g) => ({ title: g.title, rows: g.ids.flatMap((id) => PING_ROWS.filter((r) => r.id === id)) }))];
  const seen = new Set(GROUPS.flatMap((g) => g.ids));
  const rest = PING_ROWS.filter((r) => !seen.has(r.id));
  if (rest.length) groups[groups.length - 1]!.rows.push(...rest);
  const checkBlock = (
    <View style={{ gap: 12 }}>
      <Section title="Not getting pings?" />
        <Card padH={16} padV={2}>
          {checks.map((r, i) => (
            <Pressable key={r.id} disabled={!r.fix} onPress={() => void (r.fix === 'exact' ? openExactAlarmSettings() : r.fix === 'battery' ? request('battery').then((b) => setBattery(b === 'blocked' ? 'denied' : b)) : openNotifySettings())} accessibilityRole={r.fix ? 'button' : 'text'}
              accessibilityLabel={`${r.title}. ${r.sub}${r.fix ? ' Fix it.' : ''}`}
              style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
              <View testID={`check-${r.id}-${r.ok ? 'ok' : 'bad'}`} style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: r.ok ? '#2e9e5b' : c.danger }} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T lh={22}>{r.title}</T>
                <T size={14} lh={19} color="sub">{r.sub}</T>
              </View>
              {r.fix ? <T w={600}>Fix</T> : null}
            </Pressable>
          ))}
        </Card>
    </View>
  );

  return (
    <Screen gap={12} header={<Header title="Pings" sub="You pick what buzzes" back={{ label: 'Settings', to: 'Settings' }} />}>
      {blocked ? (
        <Card padH={16} padV={12} style={{ gap: 4 }}>
          <T w={600} accessibilityLiveRegion="polite">Notifications are off. Pings cannot reach you.</T>
          <Pressable onPress={() => void openNotifySettings()} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><T w={600}>Open settings</T></Pressable>
        </Card>
      ) : null}
      {fix ? checkBlock : null}
      {groups.map((g) => (
        <View key={g.title} style={{ gap: 12 }}>
          <Section title={g.title} />
          <Card padH={16} padV={2}>
            {g.rows.map((r, i) => {
              const v = rowOn(r.id);
              return (
                <Pressable key={r.id} disabled={blocked} onPress={() => void toggle(r.id, !v)} accessibilityRole="switch" accessibilityLabel={`${r.title}, ${v ? 'on' : 'off'}`} accessibilityState={{ checked: v, disabled: blocked }}
                  style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: blocked ? 0.5 : 1 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T lh={22}>{r.title}</T>
                    <T size={14} lh={19} color="sub">{sub(r.id)}</T>
                  </View>
                  <Switch on={v} />
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}
      <View style={{ gap: 12 }}>
        <Section title="Tone" />
        <Card padH={16} padV={12} style={{ gap: 10 }}>
          <View>
            <T lh={22}>How pings talk to you</T>
            <T size={14} lh={19} color="sub">Savage only speaks on days you have ticked nothing. Never about health.</T>
          </View>
          <Pills options={TONES} value={tone} onChange={(v) => void retime(() => setTone(v as Tone))} />
          <View accessible accessibilityLabel={`Sample ping. ${SAMPLE[tone].title}. ${SAMPLE[tone].body}`} style={{ gap: 2, borderRadius: 16, backgroundColor: c.fill, paddingHorizontal: 14, paddingVertical: 10 }}>
            <T w={600} lh={22}>{SAMPLE[tone].title}</T>
            <T size={14} lh={19} color="sub">{SAMPLE[tone].body}</T>
          </View>
        </Card>
      </View>
      <View style={{ gap: 12 }}>
        <Section title="Timing" />
        <Card padH={16} padV={12} style={{ gap: 10 }}>
          <View>
            <T lh={22}>Heads-up before a habit</T>
            <T size={14} lh={19} color="sub">How long before it starts</T>
          </View>
          <Pills options={LEAD_NAMES} value={leadName(habitLead)} onChange={(v) => void retime(() => setHabitLead(LEAD_OF[v]))} />
        </Card>
        <Card padH={16} padV={12} style={{ gap: 10 }}>
          <View>
            <T lh={22}>Vocabulary reminders a day</T>
            <T size={14} lh={19} color="sub">New word, recall, sentence, check</T>
          </View>
          <Pills options={TIMES_NAMES} value={String(wordTimes) as (typeof TIMES_NAMES)[number]} onChange={(v) => void retime(() => setWordTimes(Number(v) as WordTimes))} />
        </Card>
        <Card padH={16} padV={2}>
          <Pressable onPress={() => void retime(() => useNudges.getState().setAngel(!angel))} accessibilityRole="switch" accessibilityLabel={`Angel numbers, ${angel ? 'on' : 'off'}`} accessibilityState={{ checked: angel }}
            style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>Angel numbers</T>
              <T size={14} lh={19} color="sub">An affirmation at 1:11, 4:44 and 11:11, day and night. Quiet hours skip the night ones.</T>
            </View>
            <Switch on={angel} />
          </Pressable>
        </Card>
        <Card padH={16} padV={12} style={{ gap: 10 }}>
          <View>
            <T lh={22}>Affirmations a day</T>
            <T size={14} lh={19} color="sub">I am blessed. I am lucky. I attract money. And over a hundred more.</T>
          </View>
          <Pills options={['Off', '3', '6'] as const} value={affirmPerDay ? (String(affirmPerDay) as '3' | '6') : 'Off'} onChange={(v) => void retime(() => useNudges.getState().setAffirmPerDay(v === 'Off' ? 0 : (Number(v) as 3 | 6)))} />
        </Card>
        <Card padH={16} padV={2}>
          <Pressable onPress={() => void retime(() => setJournalAt(journalAt === null ? 1260 : null))} accessibilityRole="switch" accessibilityLabel={`Journal reminder, ${journalAt === null ? 'off' : 'on'}`} accessibilityState={{ checked: journalAt !== null }}
            style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>Journal reminder</T>
              <T size={14} lh={19} color="sub">{journalAt === null ? 'Off' : 'Only if today has no page'}</T>
            </View>
            <Switch on={journalAt !== null} />
          </Pressable>
          {journalAt !== null ? <TimeField label="Journal time" value={journalAt} onChange={(m) => void retime(() => setJournalAt(m))} minuteStep={5} /> : null}
        </Card>
      </View>
      <Group rows={[
        { lead: <Icon name="moon" size={22} />, title: 'Quiet hours', sub: 'Medicine and wishes still ring', trail: quietLine({ quietOn, quietFromMin, quietToMin }), onPress: () => setSheet(true) },
      ]} />
      <Card padH={16} padV={2}>
        <Pressable onPress={() => void change({ briefOn: !briefOn })} accessibilityRole="switch" accessibilityLabel={`Daily brief, ${briefOn ? 'on' : 'off'}`} accessibilityState={{ checked: briefOn }}
          style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>Daily brief</T>
            <T size={14} lh={19} color="sub">{briefOn ? 'Batching low supplies, car, cards and more' : 'One summary instead of many'}</T>
          </View>
          <Switch on={briefOn} />
        </Pressable>
        {briefOn ? <TimeField label="Brief time" value={briefMin} onChange={(m) => void change({ briefMin: m })} minuteStep={5} /> : null}
      </Card>
      <Note>Missed one? Everything lands in Notifications too.</Note>
      {fix ? null : checkBlock}
      <Btn label="Send a test ping" onPress={() => void testPing()} />
      <Note>{Platform.OS === 'ios'
        ? 'Lock the phone after you tap, then wait 5 seconds. If the test never shows, open Settings, then Notifications, then Betterish, and check that Focus is not hiding it.'
        : 'Lock the phone after you tap, then wait 5 seconds. If the test never shows, open the phone settings for Betterish and set Battery to No restrictions. Some phones stop pings to save power.'}</Note>
      <QuietHoursSheet open={sheet} onClose={() => setSheet(false)} />
    </Screen>
  );
}
