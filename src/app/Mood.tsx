import { View } from 'react-native';

import { dayKey, MONTHS } from '@/features/cards/srs';
import { Stats } from '@/features/cards/parts';
import { useJournal, type Entry } from '@/features/journal/store';
import { useTheme } from '@/theme';
import { Card, Group, Header, Note, Screen, T } from '@/ui';

/** Artboard: design/screens/Mood.dc.html */

function insight(good: Entry[]) {
  if (!good.length) return 'Write a few pages to see a pattern';
  const gym = good.filter((e) => /\bgym\b/i.test(e.text)).length;
  if (gym) return `You went to the gym ${gym} ${gym === 1 ? 'time' : 'times'} out of ${good.length}`;
  return `${good.length} good ${good.length === 1 ? 'day' : 'days'} so far this month`;
}

export default function Mood() {
  const { c } = useTheme();
  const entries = useJournal((s) => s.entries);
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // weeks start on Monday
  const month = Array.from({ length: days }, (_, i) => entries[dayKey(new Date(y, m, i + 1))]).filter(Boolean) as Entry[];
  const good = month.filter((e) => e.mood === 'Good');
  const count = (k: Entry['mood']) => month.filter((e) => e.mood === k).length;

  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  return (
    <Screen tab="learn" header={<Header title="Vibe check" sub={MONTHS[m]} back={{ label: 'Brain dump', to: 'Journal' }} />}>
      <Card>
        <View style={{ gap: 5 }} accessibilityLabel={`${MONTHS[m]} moods`}>
          {weeks.map((wk, wi) => (
            <View key={wi} style={{ flexDirection: 'row', gap: 5 }}>
              {wk.map((d, di) => {
                const e = d ? entries[dayKey(new Date(y, m, d))] : undefined;
                const bg = !e ? 'transparent' : e.mood === 'Good' ? c.tint : c.fill;
                const fg = !e ? c.sub : e.mood === 'Good' ? '#1d1d1f' : c.ink;
                return (
                  <View key={di} accessibilityLabel={d ? `${d} ${MONTHS[m]}${e ? `, ${e.mood}` : ''}` : undefined}
                    style={{ flex: 1, aspectRatio: 1, borderRadius: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                    {d ? <T size={15} lh={20} color={fg}>{String(d)}</T> : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </Card>
      <Stats items={[{ n: count('Good'), t: 'good days' }, { n: count('Okay'), t: 'okay' }, { n: count('Low'), t: 'low' }]} />
      <Group rows={[{ title: 'On good days', sub: insight(good) }]} />
      <Note>Color means a good day. Low for two weeks? Talk to someone you trust or a doctor.</Note>
    </Screen>
  );
}
