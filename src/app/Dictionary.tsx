import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { buzz, inLabel } from '@/features/cards/srs';
import { Stats, Strong } from '@/features/cards/parts';
import { lookup, search, type Level } from '@/features/words/list';
import { dueWords, lockedIn, useWords } from '@/features/words/store';
import { F, useTheme } from '@/theme';
import { Group, Header, Icon, Note, Screen, Section } from '@/ui';

/** Artboard: design/screens/Dictionary.dc.html */

const LEVELS: Level[] = ['Easy', 'Medium', 'Advanced'];

export default function Dictionary() {
  const { c } = useTheme();
  const bank = useWords((s) => s.bank);
  const level = useWords((s) => s.level);
  const perDay = useWords((s) => s.perDay);
  const dropTime = useWords((s) => s.dropTime);
  const { toggleSave, setLevel, setPerDay, scheduleDrop } = useWords.getState();
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);

  const saved = new Set(bank.map((b) => b.word));
  const results = search(q);
  const mine = [...bank].sort((a, b) => b.saved - a.saved);
  const shown = all ? mine : mine.slice(0, 3);

  return (
    <Screen tab="learn" header={<Header title="Word bank" sub={`${bank.length} ${bank.length === 1 ? 'word' : 'words'} saved`} back={{ label: 'Word drop', to: 'Words' }} />}>
      <View style={{ backgroundColor: c.card, borderRadius: 26, minHeight: 52, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="find" size={22} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search any word" placeholderTextColor={c.sub} accessibilityLabel="Search any word"
          autoCapitalize="none" autoCorrect={false} returnKeyType="search"
          style={{ flex: 1, minWidth: 0, height: 48, fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0 }} />
      </View>

      {q.trim() ? (
        <>
          <Section title="Results" />
          {results.length ? (
            <Group rows={results.map((w) => ({
              key: w.word, title: w.word, sub: w.mean,
              trail: <Strong color={saved.has(w.word) ? 'sub' : 'ink'}>{saved.has(w.word) ? 'Saved' : 'Save'}</Strong>,
              onPress: () => { buzz('tap'); toggleSave(w.word); },
            }))} />
          ) : <Note>No match in the offline list.</Note>}
        </>
      ) : (
        <>
          <Stats items={[
            { n: bank.length, t: 'saved' },
            { n: bank.filter(lockedIn).length, t: 'locked in' },
            { n: dueWords(bank).length, t: 'due now' },
          ]} />
          <Section title="My words" right={mine.length > 3 ? (all ? 'Show less' : 'See all') : undefined} onRight={() => setAll((a) => !a)} />
          {shown.length ? (
            <Group rows={shown.map((b) => ({ key: b.word, title: b.word, sub: lookup(b.word)?.mean, trail: b.interval ? inLabel(b.interval) : 'New' }))} />
          ) : <Note>Search a word and save it. It joins your Memory check.</Note>}
        </>
      )}

      <Group rows={[
        { title: 'Level', trail: level, onPress: () => setLevel(LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length]) },
        { title: 'Words a day', trail: String(perDay), onPress: () => { setPerDay((perDay % 5) + 1); scheduleDrop().catch(() => {}); } },
        { title: 'Drop time', trail: dropTime, to: 'AlarmEdit' },
      ]} />
      <Note>The dictionary works offline.</Note>
    </Screen>
  );
}
