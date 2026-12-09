import { useState } from 'react';
import { View } from 'react-native';

import { go } from '@/lib/routes';
import { buzz } from '@/features/cards/srs';
import { finishedLastMonth, finishedThisYear, useReading } from '@/features/reading/store';
import { HERO } from '@/theme';
import { Btn, Field, Group, Header, Hero, IconBtn, Screen, Section, T, Track } from '@/ui';

/** Artboard: design/screens/Reading.dc.html */

export default function Reading() {
  const books = useReading((s) => s.books);
  const yearGoal = useReading((s) => s.yearGoal);
  const setPage = useReading((s) => s.setPage);
  const start = useReading((s) => s.start);
  const cur = books.find((b) => b.status === 'now');
  const next = books.filter((b) => b.status === 'next');
  const [edit, setEdit] = useState<string | null>(null);
  const pct = cur ? Math.round((cur.page / cur.pages) * 100) : 0;
  const lastMonth = finishedLastMonth(books);

  const onUpdate = () => {
    if (!cur) return;
    if (edit == null) { setEdit(String(cur.page)); return; }
    const n = Number(edit);
    if (Number.isFinite(n)) { setPage(n); buzz(n >= cur.pages ? 'done' : 'tap'); }
    setEdit(null);
  };

  return (
    <Screen tab="learn" header={
      <Header title="Reading era" sub={`${finishedThisYear(books)} of ${yearGoal} books this year`} back={{ label: 'Brain', to: 'Cards' }}
        right={<IconBtn icon="plus" label="Add book" onPress={() => go('GoalAdd', { seg: 'Book' })} />} />
    }>
      <Hero bg={HERO.pink} pad={20}>
        <T size={15} lh={20} color="sub">Reading now</T>
        <T size={26} lh={32} w={700} title em={-0.02} style={{ marginTop: 4, marginBottom: 14 }}>{cur ? cur.title : 'Pick a book from Next up'}</T>
        {cur ? (
          <>
            <Track pct={pct} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 16, minHeight: 20 }}>
              {edit != null ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T size={15} lh={20} color="sub">Page</T>
                  <Field value={edit} onChangeText={(s) => setEdit(s.replace(/[^0-9]/g, ''))} keyboardType="number-pad" autoFocus size={15} lh={20}
                    accessibilityLabel="Current page" style={{ minWidth: 44, minHeight: 32, paddingHorizontal: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.55)' }}
                    onSubmitEditing={onUpdate} />
                  <T size={15} lh={20} color="sub">{`of ${cur.pages}`}</T>
                </View>
              ) : (
                <T size={15} lh={20} color="sub">{`Page ${cur.page} of ${cur.pages}`}</T>
              )}
              <T size={15} lh={20} color="sub">{`${pct}%`}</T>
            </View>
            <Btn label={edit != null ? 'Save page' : 'Update page'} onPress={onUpdate} />
          </>
        ) : null}
      </Hero>
      {next.length ? (
        <>
          <Section title="Next up" />
          <Group rows={next.map((b) => ({ key: b.id, title: b.title, sub: b.note || undefined, onPress: () => { buzz('tap'); start(b.id); } }))} />
        </>
      ) : null}
      <Section title="Finished" />
      <Group rows={[{ title: 'Last month', trail: `${lastMonth} ${lastMonth === 1 ? 'book' : 'books'}` }]} />
    </Screen>
  );
}
