import '@/features/journal/selectors';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { formatDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { localePrefs, useLocalePrefs } from '@/lib/settings';
import { addMonths, parseDay, useDayKey, type Day } from '@/lib/time';
import { MoodBlob } from '@/features/fx/MoodBlob';
import { moodLook } from '@/features/fx/blob-shape';
import { Rise } from '@/features/fx/motion';
import { Stats } from '@/features/cards/parts';
import { lowDaysLast14, monthCells, moodCounts, pattern } from '@/features/journal/mood';
import { MoodSeg } from '@/features/journal/parts';
import { MOODS, useJournal, type Mood } from '@/features/journal/store';
import { useTheme } from '@/theme';
import { Card, Group, Header, Icon, Note, Screen, T } from '@/ui';

/** Artboard: design/screens/Mood.dc.html */

/** The month's name alone, for a cell label such as "12 December, Good". */
function monthWord(d: Day): string {
  const { y, m, d: dd } = parseDay(d);
  const at = new Date(0);
  at.setUTCFullYear(y, m - 1, dd);
  try {
    return new Intl.DateTimeFormat(localePrefs().locale, { month: 'long', timeZone: 'UTC' }).format(at);
  } catch {
    return formatDay(d, 'monthYear').replace(/ \d+$/, '');
  }
}

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function Swatch({ mood }: { mood: Mood }) {
  const { c } = useTheme();
  const style = mood === 'Good' ? { backgroundColor: c.tint } : mood === 'Low' ? { backgroundColor: c.ink } : { borderWidth: 2, borderColor: c.ink };
  return <View style={[{ width: 20, height: 20, borderRadius: 7 }, style]} />;
}

export default function MoodScreen() {
  const { c } = useTheme();
  const today = useDayKey();
  const entries = useJournal((s) => s.entries);
  const { saveDay } = useJournal.getState();
  const { weekStart } = useLocalePrefs();
  const habits = useStat('journal.habitDays') ?? [];
  const [first, setFirst] = useState<Day | null>(null);

  const cur = parseDay(today);
  const view = first ?? `${String(cur.y).padStart(4, '0')}-${String(cur.m).padStart(2, '0')}-01`;
  const { y, m } = parseDay(view);
  const isCurrent = y === cur.y && m === cur.m;
  const cells = monthCells(y, m, weekStart);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  const counts = moodCounts(entries, y, m);
  const byDay = new Map(entries.filter((e) => e.deletedAt === null).map((e) => [e.day, e]));
  const lows = lowDaysLast14(entries, today);
  const todayMood = byDay.get(today)?.mood ?? null;
  const days = cells.filter(Boolean).length;
  const top = (['Good', 'Okay', 'Low'] as const).reduce<Mood | null>((best, k) => (counts[k] > (best ? counts[best] : 0) ? k : best), null);
  const blobMood: Mood | null = isCurrent && todayMood ? todayMood : top;
  const head = Array.from({ length: 7 }, (_, i) => WEEKDAY_NAMES[(weekStart + i) % 7]);
  const monthName = formatDay(view, 'monthYear');

  const step = (n: number) => setFirst(addMonths(view, n));
  const nav = (label: string, icon: 'back' | 'go', disabled: boolean, onPress: () => void) => (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.3 : 1 }}>
      <Icon name={icon} size={24} />
    </Pressable>
  );

  return (
    <Screen tab="learn" header={
      <Header title="Vibe check" sub={isCurrent ? monthName.replace(/ \d+$/, '') : monthName} back={{ label: 'Journal', to: 'Journal' }}
        right={<View style={{ flexDirection: 'row' }}>{nav('Previous month', 'back', false, () => step(-1))}{nav('Next month', 'go', isCurrent, () => step(1))}</View>} />
    }>
      <Rise index={0}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <MoodBlob mood={blobMood} size={96} />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T title size={20} lh={26} w={700}>{moodLook(blobMood).word}</T>
              <T size={14} lh={19} color="sub">{isCurrent && todayMood ? 'Today' : isCurrent ? 'This month so far' : 'That month, mostly'}</T>
            </View>
          </View>
        </Card>
      </Rise>
      {isCurrent && !todayMood ? (
        <Card>
          <T w={600} style={{ marginBottom: 10 }}>How is today?</T>
          <MoodSeg value={null} onChange={(mo) => { saveDay(today, { mood: mo }); haptic.select(); }} />
        </Card>
      ) : null}
      <Stats items={[{ n: counts.Good, t: 'good days' }, { n: counts.Okay, t: 'okay' }, { n: counts.Low, t: 'low' }]} />
      <Rise index={1}>
      <Card>
        <View style={{ gap: 6 }} accessibilityRole="grid" accessibilityLabel={`${monthName} moods`}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {head.map((h) => <T key={h} size={14} lh={19} color="sub" center style={{ flex: 1 }}>{h}</T>)}
          </View>
          {weeks.map((wk, wi) => (
            <View key={wi} style={{ flexDirection: 'row', gap: 6 }}>
              {wk.map((d, di) => {
                if (!d) return <View key={di} style={{ flex: 1, minHeight: 40 }} />;
                const e = byDay.get(d);
                const future = d > today;
                const isToday = d === today;
                const bg = e?.mood === 'Good' ? c.tint : e?.mood === 'Low' ? c.ink : 'transparent';
                const fg = e?.mood === 'Good' ? '#17140f' : e?.mood === 'Low' ? c.onink : future ? c.sub : c.ink;
                const ring = e?.mood === 'Okay' ? { borderWidth: 2, borderColor: c.ink } : isToday ? { borderWidth: 1, borderColor: c.sub } : null;
                const day = parseDay(d).d;
                return (
                  <Pressable key={d} disabled={future} hitSlop={4} onPress={() => go('Journal', { day: d })} accessibilityRole="button"
                    accessibilityLabel={`${day} ${monthWord(d)}${e?.mood ? `, ${e.mood}` : ''}`} accessibilityState={{ disabled: future }}
                    style={[{ flex: 1, minHeight: 40, aspectRatio: 1, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: future ? 0.4 : 1 }, ring]}>
                    <T size={15} lh={20} color={fg}>{String(day)}</T>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <View accessibilityLabel="Legend" style={{ flexDirection: 'row', gap: 16, marginTop: 14, flexWrap: 'wrap' }}>
          {MOODS.map((mo) => (
            <View key={mo} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Swatch mood={mo} />
              <T size={14} lh={19} color="sub">{mo}</T>
            </View>
          ))}
        </View>
      </Card>
      </Rise>
      <Group rows={[{ title: 'Days with a page', trail: `${counts.pages} of ${days}` }, { title: 'On good days', sub: pattern(habits, entries) }]} />
      {counts.pages === 0 ? <Note>Empty month. Pick a mood or write a page.</Note> : null}
      {lows >= 8 ? <Note>Low for two weeks? Talk to someone you trust or a doctor.</Note> : null}
    </Screen>
  );
}
