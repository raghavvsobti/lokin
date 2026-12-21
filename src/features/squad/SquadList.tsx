import { memo, type ReactElement } from 'react';
import { Pressable, SectionList, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { plural } from '@/lib/format';
import { F, useTheme } from '@/theme';
import { Icon, Screen, T } from '@/ui';
import { dueLabel, firstName, lastSpokeLabel } from './logic';
import { PersonRow, PersonRows, type PersonRowSpec } from './parts';
import type { Entry, Section } from './roster';
import type { Person } from './store';

/**
 * The Squad lists, built to hold hundreds of people: a search bar, then sections of rows. Past
 * `VIRTUAL_FROM` people the sections live in a `SectionList`, so only the rows on screen mount.
 */

const everyText = (n: number) => (n === 1 ? 'Every day' : `Every ${plural(n, 'day')}`);

export type RowActions = { onHold: (p: Person) => void; onSpoke: (p: Person) => void };

/** The row spec for one entry. Ghost rows say when the call is due; search hits say when you last spoke. */
export function rowSpec(e: Entry, kind: Section['kind'], a: RowActions): PersonRowSpec {
  const { p } = e;
  const base = { p, frac: e.frac, chip: e.chip, onLongPress: () => a.onHold(p) };
  const log = { icon: 'check' as const, label: `Log a chat with ${firstName(p.name)}`, onPress: () => a.onSpoke(p) };
  if (kind === 'ghost' && e.due != null && p.everyDays) {
    const sub = everyText(p.everyDays);
    // Says what is due, not just when: "Call today", not "Today".
    const trail = e.due < 0 ? dueLabel(e.due) : `Call ${dueLabel(e.due).toLowerCase()}`;
    return { ...base, sub, trail, label: `${p.name}, ${sub.toLowerCase()}, ${trail.toLowerCase()}`, action: log };
  }
  if (kind === 'hit') {
    const spoke = lastSpokeLabel(e.since);
    return { ...base, sub: `${p.rel}  ·  ${spoke}`, label: `${p.name}, ${p.rel}, ${spoke.toLowerCase()}`, action: log };
  }
  return { ...base, sub: p.rel, label: `${p.name}, ${p.rel}` };
}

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

/** The "Show all" row under a long Don’t ghost them list. */
export function MoreRow({ more, onToggle }: { more: NonNullable<Section['more']>; onToggle: () => void }) {
  const label = more.open ? 'Show less' : `Show ${more.hidden} more`;
  return (
    <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: more.open }} accessibilityLabel={label}
      style={({ pressed }) => ({ minHeight: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <T size={15} lh={20} w={600} style={{ textDecorationLine: 'underline' }}>{label}</T>
    </Pressable>
  );
}

/** Nothing matched the search. */
export function NoHits({ query }: { query: string }) {
  return <T size={15} lh={20} color="sub" style={{ marginHorizontal: 4 }}>{`No one called “${query.trim()}” in your squad.`}</T>;
}

/** A section title: the artboard's `sec()` look, and a small A to Z letter on a big squad. */
function Head({ s }: { s: Section }) {
  return (
    <View style={{ gap: 12, marginBottom: 12 }}>
      {s.title ? <T size={20} lh={25} w={600} title em={-0.01} style={{ marginHorizontal: 4 }}>{s.title}</T> : null}
      {s.letter ? <T size={13} lh={18} w={700} color="sub" accessibilityRole="header" style={{ marginHorizontal: 4 }}>{s.letter}</T> : null}
    </View>
  );
}

/** Sections drawn plainly, for a small squad inside the normal scroll view. */
export function PlainSections({ sections, actions, onMore }: { sections: Section[]; actions: RowActions; onMore: () => void }) {
  return (
    <>
      {sections.map((s) => (
        <View key={s.key} style={{ gap: 12 }}>
          {s.title ? <T size={20} lh={25} w={600} title em={-0.01} style={{ marginHorizontal: 4, marginTop: 4 }}>{s.title}</T> : null}
          {s.data.length ? <PersonRows rows={s.data.map((e) => rowSpec(e, s.kind, actions))} /> : null}
          {s.more ? <MoreRow more={s.more} onToggle={onMore} /> : null}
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

/** The big squad: everything above the lists rides in the list header, the rows are virtualised. */
export function BigSquad({ header, top, sections, actions, onMore, footer }: {
  header: ReactElement; top: ReactElement; sections: Section[]; actions: RowActions; onMore: () => void; footer?: ReactElement | null;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Screen tab="people" header={header} scroll={false} gap={0} style={{ paddingHorizontal: 0, paddingBottom: 0 }}>
      <SectionList
        testID="squad-list"
        sections={sections}
        keyExtractor={(e) => e.p.id}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<View style={{ gap: 16, paddingHorizontal: 16, paddingBottom: 16 }}>{top}</View>}
        renderSectionHeader={({ section }) => <View style={{ paddingHorizontal: 16 }}><Head s={section} /></View>}
        renderSectionFooter={({ section }) => (
          <View style={{ paddingHorizontal: 16, paddingTop: section.more ? 4 : 0, paddingBottom: 16 }}>
            {section.more ? <MoreRow more={section.more} onToggle={onMore} /> : null}
          </View>
        )}
        renderItem={({ item, index, section }) => <ListRow e={item} kind={section.kind} first={index === 0} last={index === section.data.length - 1} actions={actions} />}
        ListFooterComponent={footer ? <View style={{ paddingHorizontal: 16 }}>{footer}</View> : undefined}
        contentContainerStyle={{ paddingTop: 4, paddingBottom: 112 + insets.bottom }}
        style={{ flex: 1 }}
      />
    </Screen>
  );
}
