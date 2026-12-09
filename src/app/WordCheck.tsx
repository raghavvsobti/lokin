import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { buzz, inLabel, nextInterval, type Grade } from '@/features/cards/srs';
import { GradeBtn } from '@/features/cards/parts';
import { lookup } from '@/features/words/list';
import { dueWords, useWords } from '@/features/words/store';
import { HERO, useTheme } from '@/theme';
import { Btn, Header, Hero, Note, Screen, T, Track } from '@/ui';

/** Artboard: design/screens/WordCheck.dc.html */

export default function WordCheck() {
  const { c } = useTheme();
  const rate = useWords((s) => s.rate);
  const bank = useWords((s) => s.bank);
  // The session is the words due when you open it, oldest first.
  const [queue] = useState(() => dueWords(useWords.getState().bank).sort((a, b) => a.due - b.due).map((b) => b.word));
  const [i, setI] = useState(0);
  const [back, setBack] = useState(false);

  const word = queue[i];
  const w = word ? lookup(word) : undefined;
  const interval = bank.find((b) => b.word === word)?.interval ?? 0;

  const grade = (g: Grade) => {
    if (!word) return;
    buzz(g === 'forgot' ? 'warn' : 'done');
    rate(word, g);
    setI((n) => n + 1);
    setBack(false);
  };

  return (
    <Screen tab="learn" header={<Header title="Memory check" sub="Say the meaning, then flip" back={{ label: 'Word drop', to: 'Words' }} />}>
      <Track pct={queue.length ? (i / queue.length) * 100 : 100} h={10} color={c.tint} />
      <Pressable onPress={() => w && setBack((b) => !b)} accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Hero bg={HERO.lav} pad={24} style={{ borderRadius: 28, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          <T size={42} lh={46} w={800} title em={-0.03} center>{w ? w.word : 'All done'}</T>
          <T size={20} lh={27} center>{w ? (back ? w.mean : 'What does it mean?') : queue.length ? `${queue.length} ${queue.length === 1 ? 'word' : 'words'} checked. See you tomorrow.` : 'No words due. Save some in Word drop.'}</T>
        </Hero>
      </Pressable>
      {w && back ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <GradeBtn label="Forgot" sub={inLabel(nextInterval(interval, 'forgot'))} onPress={() => grade('forgot')} />
          <GradeBtn label="Kinda" sub={inLabel(nextInterval(interval, 'kinda'))} onPress={() => grade('kinda')} />
          <GradeBtn label="Easy" sub={inLabel(nextInterval(interval, 'easy'))} dark onPress={() => grade('easy')} />
        </View>
      ) : null}
      {w && !back ? <Btn label="Flip" onPress={() => setBack(true)} /> : null}
      <Note>Easy words come back after 7, 14, then 30 days. Forgotten ones return tomorrow.</Note>
    </Screen>
  );
}
