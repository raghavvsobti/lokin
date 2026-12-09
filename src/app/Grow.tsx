import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { todaysPick, useGrow } from '@/features/grow/store';
import { useManifest } from '@/features/manifest/store';
import { dayKey } from '@/features/manifest/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Card, Group, H2, Header, Hero, Icon, IconBtn, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/Grow.dc.html ("Level up": skills and learn new things) */

const tap = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };

export default function Grow() {
  const { c } = useTheme();
  const skills = useGrow((s) => s.skills);
  const topics = useGrow((s) => s.topics);
  const saidOn = useGrow((s) => s.saidOn);
  const toggleSaid = useGrow((s) => s.toggleSaid);
  const toggleLearned = useGrow((s) => s.toggleLearned);
  const first = useManifest((s) => s.items[0]);
  const pictures = useManifest((s) => s.pictures.length);
  const [list, setList] = useState(false);

  const said = saidOn === dayKey();
  const pick = todaysPick(topics);
  const learned = !!pick?.doneOn;
  const top = skills.reduce((best, s, i) => (s.hours / s.target > skills[best].hours / skills[best].target ? i : best), 0);

  return (
    <Screen tab="learn" gap={12} header={<Header title="Level up" back={{ label: 'Brain', to: 'Cards' }} right={<IconBtn icon="plus" label="Add skill" to="GoalAdd" />} />}>
      {first ? (
        <Hero bg={HERO.lav} pad={20}>
          <T size={15} lh={20} color="sub">Manifestation</T>
          <T size={26} lh={32} w={700} title em={-0.02} style={{ marginTop: 10, marginBottom: 18 }}>{first.text}</T>
          <Btn label={said ? 'Said today' : 'Say it'} bg={said ? HERO.lime : '#ffffff'} color="#1d1d1f" onPress={() => { tap(); toggleSaid(); }} />
        </Hero>
      ) : null}

      <Card>
        <H2 title="Skills" />
        <View style={{ marginTop: 4, marginBottom: -8 }}>
          {skills.map((s, i) => (
            <View key={s.id} style={{ paddingVertical: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginBottom: 7 }}>
                <T style={{ flexShrink: 1 }}>{s.name}</T>
                <T color="sub" style={{ textAlign: 'right' }}>{`${s.hours} of ${s.target} hours`}</T>
              </View>
              <Track pct={(s.hours / s.target) * 100} color={i === top ? c.tint : c.ink} />
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <H2 title="Learn today" right={pick ? `${pick.mins} min` : ''} />
        <T style={{ marginTop: 4, marginBottom: 14 }}>{pick ? pick.title : 'You learned everything on your list.'}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn kind="s" label={learned ? 'Done' : 'Mark done'} disabled={!pick} style={{ flex: 1 }} onPress={() => { if (pick) { tap(); toggleLearned(pick.id); } }} />
          <Btn kind="s" label="My list" style={{ flex: 1 }} onPress={() => setList((v) => !v)} />
        </View>
        {list ? (
          <View style={{ marginTop: 10 }}>
            {topics.map((t, i) => (
              <Pressable key={t.id} onPress={() => { tap(); toggleLearned(t.id); }} accessibilityRole="checkbox" accessibilityState={{ checked: !!t.doneOn }}
                style={{ minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
                <Icon name={t.doneOn ? 'check' : 'clock'} size={22} color={t.doneOn ? c.tint : c.sub} sw={t.doneOn ? 2.4 : 1.7} />
                <T style={{ flex: 1 }}>{t.title}</T>
                <T size={15} lh={20} color="sub">{`${t.mins} min`}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Card>

      <Group rows={[
        { lead: <Icon name="flag" size={22} />, title: 'Manifest it', sub: 'All your statements', to: 'Manifest' },
        { lead: <Icon name="grow" size={22} />, title: 'Vision board', sub: `${pictures} pictures`, to: 'VisionBoard' },
      ]} />
    </Screen>
  );
}
