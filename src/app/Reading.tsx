import '@/features/reading/selectors';

import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { formatDay } from '@/lib/format';
import { diffDays, useDayKey } from '@/lib/time';
import { pagesPerDay } from '@/features/goals/progress';
import { Shelf } from '@/features/reading/Shelf';
import { shelfLine } from '@/features/reading/spine';
import { finishedInYear, finishedLastMonth, useReading, type Book } from '@/features/reading/store';
import { HERO, useTheme, useHeroInk } from '@/theme';
import { Vessel } from '@/features/fx/Gauges';
import { Btn, ConfirmSheet, Field, Group, Header, Hero, IconBtn, Screen, Section, Sheet, T, toast } from '@/ui';

/** Artboard: design/screens/Reading.dc.html */

const plural = (n: number) => `${n} ${n === 1 ? 'book' : 'books'}`;

export default function Reading() {
  const hi = useHeroInk();
  const { c } = useTheme();
  const all = useReading((s) => s.books);
  const yearGoal = useReading((s) => s.prefs.yearGoal);
  const { setPage, finish, undoFinish, start, reopen, removeBook, restoreBook, setYearGoal } = useReading.getState();
  const books = live(all);
  const today = useDayKey();
  const cur = books.find((b) => b.status === 'now');
  const next = books.filter((b) => b.status === 'next');
  const done = books.filter((b) => b.status === 'done').sort((a, b) => (b.finishedDay ?? '').localeCompare(a.finishedDay ?? ''));
  const [edit, setEdit] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [goBack, setGoBack] = useState<number | null>(null);
  const [lastPage, setLastPage] = useState(false);
  const [pick, setPick] = useState<Book | null>(null);
  const [startAsk, setStartAsk] = useState<Book | null>(null);
  const [goalSheet, setGoalSheet] = useState(false);
  const [goalText, setGoalText] = useState('');
  const pct = cur ? Math.floor((cur.page / cur.pages) * 100) : 0;
  const perDay = cur?.finishByDay && cur.finishByDay >= today ? pagesPerDay(cur.pages - cur.page, cur.finishByDay, today) : null;
  const left = cur?.finishByDay ? diffDays(today, cur.finishByDay) : null;

  const commit = (n: number) => {
    if (!cur) return;
    setPage(cur.id, n);
    setEdit(null);
    setErr('');
    haptic.tap();
    if (n >= cur.pages) setLastPage(true);
  };
  const onUpdate = () => {
    if (!cur) return;
    if (edit == null) { setEdit(String(cur.page)); return; }
    const n = Number(edit);
    if (edit === '' || !Number.isInteger(n) || n < 0 || n > cur.pages) { setErr(`Page must be 0 to ${cur.pages}`); return; }
    if (n < cur.page) { setGoBack(n); return; }
    commit(n);
  };
  const doFinish = () => {
    if (!cur) return;
    const t = finish(cur.id);
    setLastPage(false);
    haptic.success();
    if (t) toast('Finished. Nice.', { action: { label: 'Undo', onPress: () => undoFinish(t) } });
  };

  return (
    <Screen tab="learn" header={
      <Header title="Reading era" sub={<Pressable accessibilityRole="button" accessibilityLabel="Change yearly goal" onPress={() => { setGoalText(String(yearGoal)); setGoalSheet(true); }} style={{ minHeight: 44, justifyContent: 'center' }}><T size={15} lh={20} color="sub">{`${finishedInYear(books, today)} of ${yearGoal} books this year`}</T></Pressable>} back={{ label: 'Brain', to: 'Cards' }}
        right={<IconBtn icon="plus" label="Add book" onPress={() => go('GoalAdd', { seg: 'Book' })} />} />
    }>
      {!books.length ? (
        <Hero bg={HERO.rose} pad={20}>
          <T size={26} lh={32} w={700} title em={-0.02}>Nothing on the shelf</T>
          <T size={15} lh={20} color="sub" style={{ marginTop: 4, marginBottom: 14 }}>Add one book. Any book. Even the one you bought in 2022.</T>
          <Btn label="Add a book" onPress={() => go('GoalAdd', { seg: 'Book' })} />
        </Hero>
      ) : (
        <Hero bg={HERO.rose} pad={20}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 }}>
            {cur ? <Vessel kind="page" size={72} pct={pct / 100} color={hi.ink} track={hi.soft} label={`${pct}% of the book read`} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={15} lh={20} color="sub">Reading now</T>
              <T size={26} lh={32} w={700} title em={-0.02} style={{ marginTop: 4 }}>{cur ? cur.title : 'Pick a book from Next up'}</T>
              {cur?.note ? <T size={15} lh={20} color="sub" style={{ marginTop: 2 }}>{cur.note}</T> : null}
            </View>
          </View>
          {cur ? (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 8, minHeight: 20 }}>
                {edit != null ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <T size={15} lh={20} color="sub">Page</T>
                    <Field value={edit} onChangeText={(s) => { setErr(''); setEdit(s.replace(/[^0-9]/g, '').slice(0, 4)); }} keyboardType="number-pad" autoFocus size={15} lh={20}
                      accessibilityLabel="Current page" style={{ minWidth: 44, minHeight: 44, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.55)' }}
                      onSubmitEditing={onUpdate} />
                    <T size={15} lh={20} color="sub">{`of ${cur.pages}`}</T>
                  </View>
                ) : (
                  <T size={15} lh={20} color="sub">{`Page ${cur.page} of ${cur.pages}`}</T>
                )}
                <T size={15} lh={20} color="sub">{`${pct}%`}</T>
              </View>
              {err ? <T size={15} lh={20} w={600} accessibilityLiveRegion="polite" style={{ marginBottom: 8 }}>{err}</T> : null}
              {perDay ? <T size={15} lh={20} color="sub" style={{ marginBottom: 8 }}>{`${perDay} ${perDay === 1 ? 'page' : 'pages'} a day to finish${left == null ? '' : left <= 0 ? ' today' : ` in ${left} ${left === 1 ? 'day' : 'days'}`}`}</T> : null}
              <Pressable onPress={onUpdate} accessibilityRole="button" accessibilityLabel={edit != null ? `Save page, currently ${cur.page} of ${cur.pages}` : `Update page, currently ${cur.page} of ${cur.pages}`}
                style={({ pressed }) => ({ minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
                <T w={600} lh={20} color={c.onink} center>{edit != null ? 'Save page' : 'Update page'}</T>
              </Pressable>
            </>
          ) : null}
        </Hero>
      )}
      {books.length ? (
        <>
          <Shelf books={books} />
          <T size={15} lh={20} color="sub" center>{shelfLine(finishedInYear(books, today), yearGoal)}</T>
        </>
      ) : null}
      {next.length ? (
        <>
          <Section title="Next up" />
          <Group rows={next.map((b) => ({ key: b.id, title: b.title, sub: b.note || undefined, onPress: () => setPick(b) }))} />
        </>
      ) : null}
      {done.length ? (
        <>
          <Section title="Finished" />
          <Group rows={done.map((b) => ({ key: b.id, title: b.title, sub: [b.note, b.finishedDay ? formatDay(b.finishedDay, 'short') : ''].filter(Boolean).join(', ') || undefined, onPress: () => setPick(b) }))} />
        </>
      ) : null}
      {books.length ? (
        <Group rows={[
          { key: 'y', title: 'This year', trail: `${finishedInYear(books, today)} of ${yearGoal}` },
          { key: 'm', title: 'Last month', trail: plural(finishedLastMonth(books, today)) },
        ]} />
      ) : null}

      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick?.title ?? ''}>
        {pick?.status === 'next' ? <Btn label="Start this book" onPress={() => { setStartAsk(pick); setPick(null); }} /> : null}
        {pick?.status === 'done' ? <Btn label="Reopen" onPress={() => { reopen(pick.id); setPick(null); }} /> : null}
        {pick ? <Btn label="Remove" kind="s" onPress={() => { const id = pick.id; removeBook(id); setPick(null); toast('Book removed.', { action: { label: 'Undo', onPress: () => restoreBook(id) } }); }} /> : null}
      </Sheet>
      <Sheet open={goalSheet} onClose={() => setGoalSheet(false)} title="Books this year">
        <Field value={goalText} onChangeText={(s) => setGoalText(s.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" accessibilityLabel="Books this year" />
        <Btn label="Save" onPress={() => { const n = Number(goalText); if (n >= 1 && n <= 365) { setYearGoal(n); setGoalSheet(false); } }} />
      </Sheet>
      <ConfirmSheet open={startAsk != null} title={cur ? `Start ${startAsk?.title}? ${cur.title} goes back to Next up.` : `Start ${startAsk?.title}?`} confirmLabel="Start" cancelLabel="Cancel"
        onConfirm={() => { if (startAsk) start(startAsk.id); setStartAsk(null); }} onCancel={() => setStartAsk(null)} />
      <ConfirmSheet open={goBack != null} title={`Go back to page ${goBack}?`} confirmLabel="Yes" cancelLabel="Cancel"
        onConfirm={() => { if (goBack != null) commit(goBack); setGoBack(null); }} onCancel={() => setGoBack(null)} />
      <ConfirmSheet open={lastPage} title="Mark as finished?" confirmLabel="Finish" cancelLabel="Not yet" onConfirm={doFinish} onCancel={() => setLastPage(false)} />
    </Screen>
  );
}
