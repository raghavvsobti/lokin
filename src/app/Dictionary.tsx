import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { plural } from '@/lib/format';
import { live } from '@/lib/record';
import { dayKey, diffDays } from '@/lib/time';
import { Stats, Strong } from '@/features/cards/parts';
import { inLabel } from '@/features/cards/srs';
import { search, type Level } from '@/features/words/list';
import { dueWords, lockedIn, useWords, wordInfo } from '@/features/words/store';
import { useNudges } from '@/features/nudges/store';
import { F, useTheme } from '@/theme';
import { Btn, Card, Field, Group, Header, Icon, Note, Pills, Screen, Section, Sheet, T, TimeField, toast } from '@/ui';

/** Artboard: design/screens/Dictionary.dc.html */

const LEVELS: readonly Level[] = ['Easy', 'Medium', 'Advanced'];
const PER_DAY = ['1', '2', '3', '4', '5'] as const;
/** My words draws this many rows at a time, so thousands of saved words stay fast. */
const PAGE = 50;

export default function Dictionary() {
  const { c } = useTheme();
  const bank = useWords((s) => s.bank);
  const prefs = useWords((s) => s.prefs);
  const wordTimes = useNudges((s) => s.wordTimes);
  const { toggleSave, restoreSave, setLevel, setPerDay, setDropMin, addCustom } = useWords.getState();
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [sheet, setSheet] = useState<'level' | 'perDay' | null>(null);
  const [own, setOwn] = useState<{ word: string; mean: string } | null>(null);

  const mine = live(bank);
  const saved = new Map(mine.map((b) => [b.word, b]));
  const results = search(q);
  const ownMatches = q.trim() ? mine.filter((b) => b.custom && b.word.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const sorted = [...mine].sort((a, b) => b.createdAt - a.createdAt);
  const shown = all ? sorted.slice(0, limit) : sorted.slice(0, 3);
  const today = dayKey();
  const due = (b: (typeof mine)[number]) => (b.interval === 0 ? 'New' : inLabel(Math.max(1, diffDays(today, b.dueDay))));

  const toggle = (word: string) => {
    haptic.tap();
    const r = toggleSave(word);
    if (r && !r.added) toast('Removed from your word bank.', { action: { label: 'Undo', onPress: () => restoreSave(r.id) } });
  };

  const levelRow = { title: 'Level', sub: 'Applies from tomorrow', trail: prefs.level, onPress: () => setSheet('level') };
  const perDayRow = { title: 'Words a day', trail: String(prefs.perDay), onPress: () => setSheet('perDay') };

  return (
    <Screen tab="learn" header={<Header title="Word bank" sub={`${plural(mine.length, 'word')} saved`} back={{ label: 'Word drop', to: 'Words' }} />}>
      <View style={{ backgroundColor: c.card, borderRadius: 26, minHeight: 52, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="find" size={22} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search the word list" placeholderTextColor={c.sub} accessibilityLabel="Search the word list"
          autoCapitalize="none" autoCorrect={false} returnKeyType="search"
          style={{ flex: 1, minWidth: 0, height: 48, fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0, textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 0 }} />
      </View>

      {q.trim() ? (
        <>
          <Section title="Results" />
          {results.length || ownMatches.length ? (
            <Card padH={16} padV={2}>
              {[...results.map((w) => ({ word: w.word, mean: w.mean })), ...ownMatches.filter((b) => !results.some((r) => r.word === b.word)).map((b) => ({ word: b.word, mean: b.custom?.mean ?? '' }))].map((w, i) => {
                const isSaved = saved.has(w.word);
                return (
                  <Pressable key={w.word} onPress={() => toggle(w.word)} accessibilityRole="button" accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${w.word}`}
                    accessibilityHint={w.mean} style={({ pressed }) => ({ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T lh={22}>{w.word}</T>
                      <T size={14} lh={19} color="sub">{w.mean}</T>
                    </View>
                    <Strong color={isSaved ? 'sub' : 'ink'}>{isSaved ? 'Saved' : 'Save'}</Strong>
                  </Pressable>
                );
              })}
            </Card>
          ) : (
            <>
              <Note>No match in the offline list.</Note>
              <Btn label="Add your own word" kind="s" onPress={() => setOwn({ word: q.trim(), mean: '' })} />
            </>
          )}
        </>
      ) : (
        <>
          <Stats items={[
            { n: mine.length, t: 'saved' },
            { n: mine.filter(lockedIn).length, t: 'locked in' },
            { n: dueWords(bank).length, t: 'due now' },
          ]} />
          <Section title="My words" right={mine.length > 3 ? (all ? 'Show less' : 'See all') : undefined} onRight={() => { setAll((a) => !a); setLimit(PAGE); }} />
          {shown.length ? (
            <Group rows={shown.map((b) => ({
              key: b.id, title: b.custom ? `${b.word}, Yours` : b.word, sub: wordInfo(b.word, bank)?.mean,
              trail: (
                <View style={{ alignItems: 'flex-end' }}>
                  <T size={15} lh={20} color="sub">{due(b)}</T>
                  <Pressable onPress={() => toggle(b.word)} accessibilityRole="button" accessibilityLabel={`Remove ${b.word}`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }}>
                    <T size={15} lh={20} w={600}>Remove</T>
                  </Pressable>
                </View>
              ),
            }))} />
          ) : <Note>Search a word and save it. It joins your Memory check.</Note>}
          {all && limit < sorted.length ? <Btn label="Show more" kind="s" onPress={() => setLimit((n) => n + PAGE)} /> : null}
        </>
      )}

      <Group rows={[levelRow, perDayRow]} />
      {wordTimes === 1
        ? <TimeField label="Drop time" value={prefs.dropMin} onChange={setDropMin} />
        : <Note>{`Reminders come ${wordTimes} times a day. Change that in Pings.`}</Note>}
      <Note>The word list works offline.</Note>

      <Sheet open={sheet === 'level'} onClose={() => setSheet(null)} title="Level">
        <Pills options={LEVELS} value={prefs.level} onChange={(l) => { setLevel(l); setSheet(null); }} />
        <Note>Applies from tomorrow. Today's drop stays as it is.</Note>
      </Sheet>
      <Sheet open={sheet === 'perDay'} onClose={() => setSheet(null)} title="Words a day">
        <Pills options={PER_DAY} value={String(prefs.perDay) as (typeof PER_DAY)[number]} onChange={(v) => { setPerDay(Number(v)); setSheet(null); }} />
      </Sheet>
      <Sheet open={!!own} onClose={() => setOwn(null)} title="Add your own word">
        <Field value={own?.word ?? ''} onChangeText={(s) => setOwn((o) => o && { ...o, word: s })} placeholder="Word" accessibilityLabel="Word" />
        <Field value={own?.mean ?? ''} onChangeText={(s) => setOwn((o) => o && { ...o, mean: s })} placeholder="Meaning" accessibilityLabel="Meaning" multiline />
        <Btn label="Save word" onPress={() => { if (own && addCustom(own.word, own.mean)) { setOwn(null); setQ(''); } else toast('Add a word and a meaning.'); }} />
      </Sheet>
    </Screen>
  );
}
