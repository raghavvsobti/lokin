import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { buzz, dayKey } from '@/features/cards/srs';
import { Strong } from '@/features/cards/parts';
import { lookup } from '@/features/words/list';
import { dueWords, useWords } from '@/features/words/store';
import { HERO } from '@/theme';
import { Btn, Group, Header, Hero, Icon, IconBtn, Screen, T } from '@/ui';

/** Artboard: design/screens/Words.dc.html */

export default function Words() {
  const key = dayKey();
  const drop = useWords((s) => s.drops[key]);
  const bank = useWords((s) => s.bank);
  const perDayNote = useWords((s) => s.perDay);
  const notifId = useWords((s) => s.notifId);
  const { ensureDrop, toggleSave, markKnown, scheduleDrop } = useWords.getState();
  const [i, setI] = useState(0);

  useEffect(() => {
    ensureDrop();
    if (!notifId) scheduleDrop().catch(() => {});
  }, [ensureDrop, notifId, scheduleDrop]);

  const list = drop ?? [];
  const w = list.length ? lookup(list[i % list.length]) : undefined;
  const saved = !!w && bank.some((b) => b.word === w.word);
  const ready = dueWords(bank).length;
  const next = () => setI((n) => (n + 1) % Math.max(1, list.length));

  return (
    <Screen tab="learn" header={
      <Header title="Word drop" sub={`${perDayNote} new ${perDayNote === 1 ? 'word' : 'words'} a day`} back={{ label: 'Brain', to: 'Cards' }}
        right={<IconBtn icon="learn" label="Word bank" to="Dictionary" />} />
    }>
      {w ? (
        <Hero bg={HERO.lime} pad={22}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T size={15} lh={20} color="sub">Today</T>
            <T size={15} lh={20} color="sub">{`${(i % list.length) + 1} of ${list.length}`}</T>
          </View>
          <T size={52} lh={56} w={800} title em={-0.03} style={{ marginTop: 34 }}>{w.word}</T>
          <T lh={22} color="sub" style={{ marginTop: 4, marginBottom: 18 }}>{`${w.say}, ${w.kind}`}</T>
          <T size={22} lh={28} w={600}>{w.mean}</T>
          <T lh={24} style={{ marginTop: 14, marginBottom: 22 }}>{w.ex}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {/* No speech engine ships in this build, so Hear it gives a haptic tap only. */}
            <Btn label="Hear it" kind="s" onPress={() => buzz('tap')} style={{ flex: 1 }} />
            <Btn label={saved ? 'Saved' : 'Save'} kind="s" onPress={() => { buzz('tap'); toggleSave(w.word); }} style={{ flex: 1 }} />
          </View>
        </Hero>
      ) : (
        <Hero bg={HERO.lime} pad={22}>
          <T size={26} lh={32} w={700} title>You know every word in the list</T>
          <T lh={22} color="sub" style={{ marginTop: 6 }}>Search the Word bank to add more.</T>
        </Hero>
      )}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn label="Knew it" kind="s" disabled={!w} style={{ flex: 1 }} onPress={() => { if (w) { if (!saved) markKnown(w.word); next(); } }} />
        <Btn label="New to me" disabled={!w} style={{ flex: 1 }} onPress={() => { if (w) { if (!saved) toggleSave(w.word); buzz('tap'); next(); } }} />
      </View>
      <Group rows={[{
        lead: <Icon name="grow" size={22} />, title: 'Memory check', sub: ready ? `${ready} ${ready === 1 ? 'word' : 'words'} ready` : 'Nothing due',
        trail: <Strong>Start</Strong>, to: 'WordCheck',
      }]} />
    </Screen>
  );
}
