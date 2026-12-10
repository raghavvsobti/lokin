import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { plural } from '@/lib/format';
import { dayKey } from '@/lib/time';
import { GradeBtn } from '@/features/cards/parts';
import { dueText, GRADE_LABEL, GRADES, inLabel, ladderText, nextInterval, type Grade } from '@/features/cards/srs';
import { dueWords, useWords, wordInfo } from '@/features/words/store';
import { live } from '@/lib/record';
import { diffDays } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, Header, Hero, Note, Screen, T, toast, Track } from '@/ui';

/** Artboard: design/screens/WordCheck.dc.html */

const SESSION_CAP = 30;

type Step = { word: string; reviewId: string; grade: Grade; requeued: boolean };

export default function WordCheck() {
  const { c } = useTheme();
  const bank = useWords((s) => s.bank);
  const { grade: rate, undoGrade } = useWords.getState();
  // The session is the words due when you open it, oldest first, at most 30.
  const [queue, setQueue] = useState<string[]>(() => {
    const bank0 = useWords.getState().bank;
    return dueWords(bank0).map((b) => b.word).filter((x) => {
      // A word the list no longer has is skipped, never the end of the session.
      if (wordInfo(x, bank0)) return true;
      console.warn('WORDCHECK_SKIP', x.length);
      return false;
    }).slice(0, SESSION_CAP);
  });
  const total = useMemo(() => queue.length, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [back, setBack] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [requeued, setRequeued] = useState<string[]>([]);

  const word = queue[i];
  const w = word ? wordInfo(word, bank) : undefined;
  const row = live(bank).find((b) => b.word === word);

  const grade = (g: Grade) => {
    if (!word || !row) return;
    const review = rate(word, g);
    if (!review) return;
    haptic[g === 'forgot' ? 'warning' : 'success']();
    const again = g === 'forgot' && !requeued.includes(word);
    if (again) { setQueue((q) => [...q, word]); setRequeued((r) => [...r, word]); }
    setSteps((s) => [...s, { word, reviewId: review.id, grade: g, requeued: again }]);
    setI((n) => n + 1);
    setBack(false);
    toast(`Graded ${GRADE_LABEL[g]}.`, { action: { label: 'Undo', onPress: () => {
      undoGrade(review.id);
      setSteps((s) => s.filter((x) => x.reviewId !== review.id));
      if (again) { setQueue((q) => q.slice(0, -1)); setRequeued((r) => r.filter((x) => x !== word)); }
      setI((k) => Math.max(0, k - 1));
      setBack(false);
    } } });
  };

  const checked = new Set(steps.map((s) => s.word)).size;
  const count = (g: Grade) => steps.filter((s) => s.grade === g).length;
  const live_ = live(bank);
  const stillDue = dueWords(bank).length;
  const nextDay = live_.map((b) => b.dueDay).sort()[0];
  const finished = !w && queue.length > 0 && i >= queue.length;
  const none = !w && queue.length === 0;

  let sub = 'What does it mean?';
  if (w && back) sub = w.mean;
  if (finished) sub = `${checked} ${plural(checked, 'word')} checked${stillDue === 0 ? '. See you tomorrow.' : '.'}`;
  if (none) sub = live_.length ? `Nothing due. Next one is ${nextDay ? dueText(Math.max(1, diffDays(dayKey(), nextDay))) : 'tomorrow'}` : 'No words due. Save some in Word drop.';

  return (
    <Screen tab="learn" header={<Header title="Memory check" sub="Say the meaning, then flip" back={{ label: 'Word drop', to: 'Words' }} />}>
      <Track pct={total ? (Math.min(i, total) / total) * 100 : 100} h={10} color={c.tint} />
      <Pressable onPress={() => w && setBack((b) => !b)} accessibilityRole="button" accessibilityHint={w ? 'Shows the meaning' : undefined} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
        <Hero bg={HERO.lav} pad={24} style={{ borderRadius: 28, minHeight: 320, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
          {w ? <T size={15} lh={20} color="sub" center>{`${Math.min(i + 1, total)} of ${total}`}</T> : null}
          <T size={42} lh={46} w={800} title em={-0.03} center>{w ? w.word : finished ? 'All done' : 'Nothing to check'}</T>
          <T size={20} lh={27} center>{sub}</T>
          {finished ? <T size={15} lh={20} color="sub" center>{`Easy ${count('easy')}, Kinda ${count('kinda')}, Forgot ${count('forgot')}`}</T> : null}
        </Hero>
      </Pressable>
      {w && row && back ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {GRADES.map((g) => <GradeBtn key={g} label={GRADE_LABEL[g]} sub={inLabel(nextInterval(row.interval, g))} dark={g === 'easy'} onPress={() => grade(g)} />)}
        </View>
      ) : null}
      {w && !back ? <Btn label="Flip" onPress={() => setBack(true)} /> : null}
      {finished || none ? <Btn label="Back to Word drop" kind="s" to="Words" /> : null}
      <Note>{`Easy words come back after ${ladderText()}. Forgotten ones return tomorrow.`}</Note>
    </Screen>
  );
}
