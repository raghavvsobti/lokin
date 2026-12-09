import { View } from 'react-native';

import { addDays, dayKey } from '@/features/manifest/time';
import { Glyph } from '@/features/zen/parts';
import { counts, minutesLabel, useZen, zenStreak } from '@/features/zen/store';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Flame, Group, Header, Hero, Icon, IconBtn, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/Meditate.dc.html ("Zen mode") */

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const OFF = { outer: 'rgba(0,0,0,.15)', inner: 'rgba(0,0,0,.1)' };

export default function Meditate() {
  const { c } = useTheme();
  const sessions = useZen((s) => s.sessions);
  const log = useZen((s) => s.log);
  const goal = useZen((s) => s.goalMin);
  const reminder = useZen((s) => s.reminder);
  const cycleGoal = useZen((s) => s.cycleGoal);

  const now = new Date();
  const today = dayKey(now);
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  const days = WEEK.map((label, i) => {
    const d = addDays(monday, i);
    const key = dayKey(d);
    return { label, key, date: d.getDate(), lit: counts(log, key), isToday: key === today, future: key > today };
  });
  const streak = zenStreak(log, now);

  return (
    <Screen tab="learn" gap={12} header={<Header title="Zen mode" sub="Your own guided audio" back={{ label: 'Brain', to: 'Cards' }} right={<IconBtn icon="plus" label="Add a session" to="MeditateAdd" />} />}>
      <Hero bg={HERO.lav} pad={0} style={{ paddingVertical: 18, paddingHorizontal: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
          {streak > 0 ? <Flame size={60} /> : <Flame size={60} {...OFF} />}
          <View style={{ flex: 1 }}>
            <T size={32} lh={36} w={800} title>{`${streak} ${streak === 1 ? 'day' : 'days'}`}</T>
            <T>{`Zen streak. ${goal} min a day keeps it lit`}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {days.map((d) => (
            <View key={d.key} accessibilityLabel={`${d.label} ${d.date}, ${d.lit ? 'lit' : 'not lit'}`} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <T size={13} lh={16} w={d.isToday ? 600 : 400} color={d.future ? '#3c3a44' : '#1d1d1f'}>{d.label}</T>
              {d.lit ? <Flame size={30} /> : <Flame size={30} {...OFF} />}
              <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: d.isToday ? '#1d1d1f' : 'transparent' }}>
                <T size={13} lh={16} w={600} color={d.isToday ? '#ffffff' : d.future ? '#3c3a44' : '#1d1d1f'}>{String(d.date)}</T>
              </View>
            </View>
          ))}
        </View>
      </Hero>

      <Section title="Your sessions" />
      {sessions.length ? (
        <Group rows={sessions.map((s) => ({
          key: s.id,
          lead: (
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Glyph kind="play" size={14} color={c.onink} />
            </View>
          ),
          title: s.name,
          sub: `${minutesLabel(s.secs)}. ${s.file.name}`,
          to: 'MeditatePlay',
          onPress: () => go('MeditatePlay', { id: s.id }),
        }))} />
      ) : (
        <Group rows={[{ title: 'No sessions yet', sub: 'Add audio from your phone', to: 'MeditateAdd' }]} />
      )}

      <Group rows={[
        { title: 'Daily goal', trail: `${goal} min`, onPress: cycleGoal },
        { lead: <Icon name="bell" size={22} />, title: 'Reminder', trail: reminder, to: 'AlarmEdit' },
      ]} />
    </Screen>
  );
}
