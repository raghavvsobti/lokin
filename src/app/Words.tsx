import '@/features/words/selectors';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { plural } from '@/lib/format';
import { openNotifySettings, requestNotifyPermission, usePings } from '@/lib/notify';
import { live } from '@/lib/record';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { FlipCard } from '@/features/fx/FlipCard';
import { Rise } from '@/features/fx/motion';
import { Strong } from '@/features/cards/parts';
import { pickWords, usedWords, useWords, wordInfo, type Handled } from '@/features/words/store';
import { HERO } from '@/theme';
import { Btn, ConfirmSheet, Group, Header, Hero, Icon, IconBtn, Note, Screen, T, toast } from '@/ui';

/** Artboard: design/screens/Words.dc.html */

export default function Words() {
  const day = useDayKey();
  const drops = useWords((s) => s.drops);
  const bank = useWords((s) => s.bank);
  const known = useWords((s) => s.known);
  const prefs = useWords((s) => s.prefs);
  const ready = useStat('words.due') ?? 0;
  const { planAhead, toggleSave, handle, undoHandle, resetKnown, setPrefs, restoreSave } = useWords.getState();
  const [review, setReview] = useState<number | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [denied, setDenied] = useState(false);

  useEffect(() => { planAhead(day); }, [planAhead, day]);

  const drop = live(drops).find((d) => d.day === day);
  const list = drop?.words ?? [];
  const handled = list.filter((w) => w.handled === 'knew' || w.handled === 'new').length;
  const open = list.filter((w) => w.handled === null || w.handled === 'saved');
  const showing = review !== null ? list[review % list.length] : open[0];
  const w = showing ? wordInfo(showing.word, bank) : undefined;
  const saved = !!showing && live(bank).some((b) => b.word === showing.word);
  const exhausted = !drop && pickWords(usedWords({ bank, known, drops, reviews: [], prefs }), prefs.level, 1).length === 0;
  const done = !!drop && !open.length && review === null;
  const n = review !== null ? (review % Math.max(list.length, 1)) + 1 : Math.min(handled + 1, list.length);

  const act = (h: Exclude<Handled, null>) => {
    if (!showing || review !== null) return;
    const token = handle(day, showing.word, h);
    haptic.tap();
    toast(h === 'knew' ? 'Marked as known.' : 'Saved to your word bank.', { action: { label: 'Undo', onPress: () => undoHandle(day, showing.word, token) } });
  };

  const save = () => {
    if (!showing) return;
    haptic.tap();
    const r = toggleSave(showing.word, 'drop');
    if (r && !r.added) toast('Removed from your word bank.', { action: { label: 'Undo', onPress: () => restoreSave(r.id) } });
  };

  const answer = async (yes: boolean) => {
    setPrefs({ askedPing: true });
    usePings.getState().setRow('words', yes);
    if (!yes) return;
    const r = await requestNotifyPermission();
    setDenied(r !== 'granted');
  };

  return (
    <Screen tab="learn" header={
      <Header title="Word drop" sub={`${plural(prefs.perDay, 'new word')} a day`} back={{ label: 'Brain', to: 'Cards' }}
        right={<IconBtn icon="learn" label="Word bank" to="Dictionary" />} />
    }>
      {!prefs.askedPing ? (
        <Hero bg={HERO.sky} pad={18}>
          <T size={20} lh={26} w={600} title>Get a daily word ping?</T>
          <T size={15} lh={20} color="sub" style={{ marginTop: 4, marginBottom: 12 }}>It comes a few times a day so the word sticks.</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label="Not now" kind="s" style={{ flex: 1 }} onPress={() => answer(false)} />
            <Btn label="Yes" style={{ flex: 1 }} onPress={() => answer(true)} />
          </View>
        </Hero>
      ) : null}
      {denied ? (
        <View style={{ gap: 8 }}>
          <Note>Pings are off in phone settings</Note>
          <Btn label="Open settings" kind="s" onPress={() => openNotifySettings().catch(() => toast('No connection, or no app to open this.'))} />
        </View>
      ) : null}
      {w && showing ? (
        <Rise index={0} style={{ gap: 12 }}>
          <FlipCard key={showing.word} bg={HERO.pop} label={`${w.word}. Tap to flip for the meaning.`}
            front={
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T size={15} lh={20} color="sub">Today</T>
                  <T size={15} lh={20} color="sub" accessibilityLabel={`Word ${n} of ${list.length}`}>{`${n} of ${list.length}`}</T>
                </View>
                <T size={52} lh={56} w={800} title em={-0.03} style={{ marginTop: 52 }} accessibilityRole="header">{w.word}</T>
                {w.say || w.kind ? <T lh={22} color="sub" style={{ marginTop: 4 }}>{[w.say, w.kind].filter(Boolean).join(', ')}</T> : null}
                <T size={15} lh={20} color="sub" style={{ marginTop: 'auto', paddingTop: 24 }}>Tap to flip</T>
              </View>
            }
            back={
              <View style={{ flex: 1 }}>
                <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>What it means</T>
                <T size={22} lh={28} w={600}>{w.mean}</T>
                {w.ex ? <T lh={24} style={{ marginTop: 14 }}>{w.ex}</T> : null}
              </View>
            } />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn label={saved ? 'Saved' : 'Save'} kind="s" onPress={save} style={{ flex: 1 }} />
            {review !== null ? <Btn label="Next" kind="s" onPress={() => (review + 1 >= list.length ? setReview(null) : setReview(review + 1))} style={{ flex: 1 }} /> : null}
          </View>
        </Rise>
      ) : done ? (
        <Hero bg={HERO.pop} pad={22}>
          <T size={26} lh={32} w={700} title>That is today’s drop</T>
          <T lh={22} color="sub" style={{ marginTop: 6, marginBottom: 14 }}>{ready ? `Memory check has ${plural(ready, 'word')} ready` : 'Nothing due. Back tomorrow.'}</T>
          <Btn label="Review again" kind="s" onPress={() => setReview(0)} />
        </Hero>
      ) : exhausted ? (
        <Hero bg={HERO.pop} pad={22}>
          <T size={26} lh={32} w={700} title>You know every word in the list</T>
          <T lh={22} color="sub" style={{ marginTop: 6, marginBottom: 14 }}>Search the Word bank to add more.</T>
          <Btn label="Reset known words" kind="s" onPress={() => setResetOpen(true)} />
        </Hero>
      ) : (
        <Hero bg={HERO.pop} pad={22}>
          <T size={26} lh={32} w={700} title>No new words today</T>
          <T lh={22} color="sub" style={{ marginTop: 6 }}>Check back tomorrow.</T>
        </Hero>
      )}
      {w && review === null ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn label="Knew it" kind="s" style={{ flex: 1 }} onPress={() => act('knew')} />
          <Btn label="New to me" style={{ flex: 1 }} onPress={() => act('new')} />
        </View>
      ) : null}
      <Group rows={[{
        lead: <Icon name="grow" size={22} />, title: 'Memory check', sub: ready ? `${plural(ready, 'word')} ready` : 'Nothing due',
        trail: <Strong>Start</Strong>, to: 'WordCheck',
      }]} />
      <ConfirmSheet open={resetOpen} title="Reset known words?" body="Words you said you knew can drop again." confirmLabel="Reset" danger
        onConfirm={() => { resetKnown(); setResetOpen(false); }} onCancel={() => setResetOpen(false)} />
    </Screen>
  );
}
