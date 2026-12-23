import { memo, useCallback, useMemo, useState, type ReactElement } from 'react';
import { FlatList, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { plural } from '@/lib/format';
import { F, useTheme } from '@/theme';
import { Icon, Screen, T } from '@/ui';
import { colsFor, FACE_GAP, FACE_LEAST, FACE_MIN, FaceTile, FaceWall, GhostRail } from './board';
import { PersonRow, PersonRows } from './parts';
import type { Entry, Section } from './roster';
import { rowSpec, type RowActions } from './rowspec';

/**
 * The Squad lists, built to hold hundreds of people: a search bar, then sections of rows. Past
 * `VIRTUAL_FROM` people the sections live in a virtualised list, so only the rows on and near the screen mount.
 */

export { rowSpec, type RowActions };

/** Find a person by name. Same pill as the word list search, with a clear button once something is typed. */
export function SquadSearch({ value, onChange, n }: { value: string; onChange: (v: string) => void; n: number }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.card, borderRadius: 26, minHeight: 52, paddingLeft: 18, paddingRight: 4, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon name="find" size={22} />
      <TextInput value={value} onChangeText={onChange} placeholder={`Search ${plural(n, 'person', 'people')}`} placeholderTextColor={c.sub} accessibilityLabel="Search your squad"
        autoCapitalize="none" autoCorrect={false} returnKeyType="search" clearButtonMode="never"
        style={{ flex: 1, minWidth: 0, height: 48, fontFamily: F.regular, fontSize: 17, color: c.ink, padding: 0, textAlignVertical: 'center', includeFontPadding: false, paddingVertical: 0 }} />
      {value ? (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search"
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Icon name="cross" size={18} color="sub" />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Nothing matched the search. */
export function NoHits({ query }: { query: string }) {
  return <T size={15} lh={20} color="sub" style={{ marginHorizontal: 4 }}>{`No one called “${query.trim()}” in your squad.`}</T>;
}

/** A section title with the count beside it: how many people are in it. Search results carry no count. */
function Title({ title, kind, n }: { title: string; kind: Section['kind']; n: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginHorizontal: 4, marginTop: 4 }}>
      <T size={20} lh={25} w={600} title em={-0.01}>{title}</T>
      {kind !== 'hit' && n ? <T size={15} lh={20} w={600} color="sub" accessibilityLabel={plural(n, 'person', 'people')}>{String(n)}</T> : null}
    </View>
  );
}

/**
 * Sections drawn plainly, for a small squad inside the normal scroll view. Don’t ghost them is a
 * rail of cards, Everyone a wall of faces, and search results stay rows: a result needs its details.
 */
export function PlainSections({ sections, actions }: { sections: Section[]; actions: RowActions }) {
  return (
    <>
      {sections.map((s) => (
        <View key={s.key} style={{ gap: 12 }}>
          {s.title ? <Title title={s.title} kind={s.kind} n={s.data.length} /> : null}
          {!s.data.length ? null : s.kind === 'ghost' ? <GhostRail list={s.data} actions={actions} /> : s.kind === 'all' ? <FaceWall list={s.data} actions={actions} /> : <PersonRows rows={s.data.map((e) => rowSpec(e, s.kind, actions))} />}
        </View>
      ))}
    </>
  );
}

type RowProps = { e: Entry; kind: Section['kind']; first: boolean; last: boolean; actions: RowActions };

/**
 * One row as a slice of a card: the first row rounds the top, the last rounds the bottom. Memoised on the
 * entry, which stays the same object until that person changes, so logging a call redraws one row only.
 */
const ListRow = memo(function ListRow({ e, kind, first, last, actions }: RowProps) {
  const { c } = useTheme();
  const r = 22;
  return (
    <View style={{ marginHorizontal: 16, paddingHorizontal: 16, backgroundColor: c.card, borderTopLeftRadius: first ? r : 0, borderTopRightRadius: first ? r : 0, borderBottomLeftRadius: last ? r : 0, borderBottomRightRadius: last ? r : 0, paddingTop: first ? 2 : 0, paddingBottom: last ? 2 : 0 }}>
      <PersonRow row={rowSpec(e, kind, actions)} first={first} rise={false} />
    </View>
  );
});

/** One line of a big squad: a single search row, the whole rail of people to call, or as many faces as fit across. */
type Line = { key: string; kind: Section['kind']; items: Entry[]; first: boolean; last: boolean };
const chunk = (s: Section, per: number): Line[] => {
  const out: Line[] = [];
  for (let i = 0; i < s.data.length; i += per) out.push({ key: `${s.key}:${s.data[i]!.p.id}`, kind: s.kind, items: s.data.slice(i, i + per), first: i === 0, last: i + per >= s.data.length });
  return out;
};

/** A line of faces. Each face is memoised on its entry, so a change to one person redraws one face only. */
const TileLine = memo(function TileLine({ line, cell, gap, actions }: { line: Line; cell: number; gap: number; actions: RowActions }) {
  return (
    <View style={{ flexDirection: 'row', gap, paddingHorizontal: 16, paddingBottom: line.last ? 0 : gap }}>
      {line.items.map((e) => <View key={e.p.id} style={{ width: cell }}><FaceTile e={e} actions={actions} cell={cell} rise={false} /></View>)}
    </View>
  );
});

type Item = { t: 'top' } | { t: 'bar' } | { t: 'title'; key: string; title: string; kind: Section['kind']; n: number } | { t: 'line'; line: Line; end: boolean };
const keyOf = (x: Item) => (x.t === 'line' ? x.line.key : x.t === 'title' ? `title:${x.key}` : x.t);
/** The tabs sit second in the list, always, so they are what sticks. */
const STICK = [1];

/**
 * The big squad: one virtualised list. The cards come first and scroll away, then `bar` (the tabs), which
 * stays at the top while you go through the people. Lines a few screens ahead are drawn before you get there.
 */
export function BigSquad({ header, top, bar, sections, actions, footer }: {
  header: ReactElement; top: ReactElement; bar: ReactElement | null; sections: Section[]; actions: RowActions; footer?: ReactElement | null;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions().width;
  const [w, setW] = useState(0);
  const inner = (w || win) - 32;
  const faces = colsFor(inner, FACE_MIN, FACE_GAP, 12, FACE_LEAST);
  // Don’t ghost them is one line, the rail. Everyone is as many faces as fit across. Results are a row each.
  const items = useMemo(() => sections.reduce<Item[]>((out, s) => {
    if (s.title) out.push({ t: 'title', key: s.key, title: s.title, kind: s.kind, n: s.data.length });
    const lines = chunk(s, s.kind === 'ghost' ? Math.max(1, s.data.length) : s.kind === 'all' ? faces.cols : 1);
    lines.forEach((line, i) => out.push({ t: 'line', line, end: i === lines.length - 1 }));
    return out;
  }, [{ t: 'top' }, { t: 'bar' }]), [sections, faces.cols]);
  const draw = useCallback(({ item }: { item: Item }) => {
    if (item.t === 'top') return <View style={{ gap: 16, paddingHorizontal: 16, paddingBottom: 8 }}>{top}</View>;
    if (item.t === 'bar') return <View style={{ paddingHorizontal: 16, paddingVertical: bar ? 8 : 0, backgroundColor: c.paper }}>{bar}</View>;
    if (item.t === 'title') return <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 }}><Title title={item.title} kind={item.kind} n={item.n} /></View>;
    const { line } = item;
    return (
      <View style={item.end ? { paddingBottom: 16 } : undefined}>
        {line.kind === 'hit' ? <ListRow e={line.items[0]!} kind="hit" first={line.first} last={line.last} actions={actions} />
          : line.kind === 'ghost' ? <GhostRail list={line.items} actions={actions} bleed={false} />
            : <TileLine line={line} cell={faces.cell} gap={FACE_GAP} actions={actions} />}
      </View>
    );
  }, [top, bar, actions, faces.cell, c.paper]);
  return (
    <Screen tab="people" header={header} scroll={false} gap={0} style={{ paddingHorizontal: 0, paddingBottom: 0 }}>
      <FlatList
        testID="squad-list"
        onLayout={(e) => { const next = Math.floor(e.nativeEvent.layout.width); if (next && next !== w) setW(next); }}
        data={items}
        keyExtractor={keyOf}
        renderItem={draw}
        stickyHeaderIndices={bar ? STICK : undefined}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={16}
        windowSize={11}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        ListFooterComponent={footer ? <View style={{ paddingHorizontal: 16 }}>{footer}</View> : undefined}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 180 + insets.bottom }}
        style={{ flex: 1 }}
      />
    </Screen>
  );
}
