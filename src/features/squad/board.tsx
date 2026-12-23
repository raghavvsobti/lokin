import { memo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Card, Icon, T, type IconName } from '@/ui';
import { agoShort, daysUntil, dueLabel, firstName, MONTHS, turnsLabel, fmtDM } from './logic';
import { Rise, Springy } from './motion';
import { Face, RingFace } from './parts';
import type { Entry } from './roster';
import { rowSpec, type RowActions } from './rowspec';
import type { Birthday, Person } from './store';

/**
 * The Squad board: the same people and the same actions as the old lists, drawn as faces, tiles
 * and cards. Every tile keeps the spoken label its row had, so a screen reader hears no change.
 */

const INK = '#17140f';

/**
 * How many tiles fit across `width`, each at least `min` wide, and how wide each then is. Never
 * fewer than `least`: below that the tiles get narrower instead. The width is floored first. A
 * phone's width is rarely whole (a Fold cover is 368.76), and a tile sized from a width rounded
 * up is a hair too wide, which pushes the last tile of every line onto the next one.
 */
export function colsFor(width: number, min: number, gap: number, most = 12, least = 1): { cols: number; cell: number } {
  const w = Math.max(0, Math.floor(width));
  const cols = Math.max(least, Math.min(most, Math.floor((w + gap) / (min + gap))));
  return { cols, cell: Math.max(0, Math.floor((w - gap * (cols - 1)) / cols)) };
}

/** A wrapping wall of equal tiles. It measures itself, so the same wall is 3 across on a phone and 6 across on a desk. */
export function Wall<T>({ items, min, gap = 10, most, least, keyOf, render, testID }: { items: readonly T[]; min: number; gap?: number; most?: number; least?: number; keyOf: (x: T) => string; render: (x: T, width: number, i: number) => ReactNode; testID?: string }) {
  const win = useWindowDimensions().width;
  const [w, setW] = useState(0);
  const { cell } = colsFor(w || Math.min(win, 1100) - 32, min, gap, most, least);
  return (
    <View testID={testID} onLayout={(e) => { const next = Math.floor(e.nativeEvent.layout.width); if (next && next !== w) setW(next); }} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {items.map((x, i) => <View key={keyOf(x)} style={{ width: cell }}>{render(x, cell, i)}</View>)}
    </View>
  );
}

/** The status of a keep-in-touch call as a small tag: tomato when late, butter when it is today or tomorrow, plain otherwise. */
function DuePill({ due }: { due: number }) {
  const { c } = useTheme();
  const late = due < 0;
  const soon = due === 0 || due === 1;
  const fg = late || soon ? INK : c.ink;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: late ? HERO.pop : soon ? HERO.butter : c.fill, borderRadius: 13, paddingHorizontal: 9, paddingVertical: 4 }}>
      <Icon name={late ? 'clock' : 'call'} size={13} color={fg} sw={2.1} />
      <T size={13} lh={18} w={700} color={fg}>{dueLabel(due)}</T>
    </View>
  );
}

/** A face tile in the Everyone wall: how wide it likes to be, the gap between two, and the fewest across. */
export const FACE_MIN = 96;
export const FACE_GAP = 8;
export const FACE_LEAST = 3;

/**
 * One person you keep in touch with, as a card: the face in its ring, the name, when the call is
 * due, and the tick that logs a chat. Tap opens them, hold opens quick actions.
 */
export const GhostCard = memo(function GhostCard({ e, actions, index = 0, rise = true }: { e: Entry; actions: RowActions; index?: number; rise?: boolean }) {
  const { c } = useTheme();
  const spec = rowSpec(e, 'ghost', actions);
  const body = (
    <Card pad={0}>
      <Springy onPress={() => go('Person', { id: e.p.id })} onLongPress={spec.onLongPress} delayLongPress={320} accessibilityRole="button" accessibilityLabel={spec.label} accessibilityHint="Hold for quick actions"
        style={{ padding: 12, gap: 8, minHeight: 132 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <RingFace p={e.p} size={58} frac={e.frac ?? 0} font={21} />
          {spec.action ? (
            <Pressable onPress={spec.action.onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={spec.action.label}
              style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, backgroundColor: pressed ? c.fill : 'transparent', alignItems: 'center', justifyContent: 'center' })}>
              <Icon name="check" size={20} />
            </Pressable>
          ) : null}
        </View>
        <T lh={21} w={600}>{e.p.name}</T>
        <DuePill due={e.due ?? 0} />
      </Springy>
    </Card>
  );
  return rise ? <Rise index={index}>{body}</Rise> : body;
});

/** One person as a face with the name under it. A gift on the face means a birthday inside a month. */
export const FaceTile = memo(function FaceTile({ e, actions, cell = FACE_MIN, index = 0, rise = true }: { e: Entry; actions: RowActions; /** How wide the tile is. The face shrinks to fit a narrow one. */ cell?: number; index?: number; rise?: boolean }) {
  const { c } = useTheme();
  const { p } = e;
  const size = Math.max(48, Math.min(72, cell - 10));
  const body = (
    <Springy onPress={() => go('Person', { id: p.id })} onLongPress={() => actions.onHold(p)} delayLongPress={320} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.rel}`} accessibilityHint="Hold for quick actions"
      style={{ alignItems: 'center', gap: 6, paddingVertical: 6, minHeight: 120 }}>
      <View>
        {/* Everyone gets the same circle. The ring is coloured only when there is a call gap to show. */}
        <RingFace p={p} size={size} frac={e.frac ?? 0} font={Math.round(size / 3)} />
        {e.chip ? (
          <View testID={`tile-bday-${p.id}`} accessible accessibilityLabel={e.chip.label} style={{ position: 'absolute', top: -2, right: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: c.paper, backgroundColor: e.chip.hot ? HERO.pop : HERO.butter, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="gift" size={12} color={INK} sw={2.2} />
          </View>
        ) : null}
      </View>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <T size={14} lh={18} w={600} center>{p.name}</T>
        {/* What the ring means, in words. Someone with nothing logged says who they are to you. */}
        <T size={12} lh={16} color="sub" center>{e.since === null ? p.rel : agoShort(e.since)}</T>
      </View>
    </Springy>
  );
  return rise ? <Rise index={index}>{body}</Rise> : body;
});

/** How wide a card in the rail is, and the gap between two. */
export const RAIL_CARD = 152;
const RAIL_GAP = 10;
/** Past this many the rail is a list that mounts only the cards near the screen. */
const RAIL_PLAIN = 12;

/**
 * Don’t ghost them, as a rail you swipe through: most late first. One line tall however many
 * people are in it, so Everyone is never far below. `edge` is the space kept at both ends, and
 * `bleed` lets the rail run out to the screen edges from inside a padded page.
 */
export function GhostRail({ list, actions, edge = 16, bleed = true }: { list: readonly Entry[]; actions: RowActions; edge?: number; bleed?: boolean }) {
  const style = bleed ? { marginHorizontal: -edge } : undefined;
  const content = { gap: RAIL_GAP, paddingHorizontal: edge, paddingTop: 2, paddingBottom: 8 };
  if (list.length <= RAIL_PLAIN) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="ghost-rail" style={style} contentContainerStyle={content}>
        {list.map((e, i) => <View key={e.p.id} style={{ width: RAIL_CARD }}><GhostCard e={e} actions={actions} index={i} /></View>)}
      </ScrollView>
    );
  }
  return (
    <FlatList horizontal showsHorizontalScrollIndicator={false} testID="ghost-rail" style={style} contentContainerStyle={content}
      data={list as Entry[]} keyExtractor={(e) => e.p.id} initialNumToRender={6} maxToRenderPerBatch={6} windowSize={5}
      getItemLayout={(_d, i) => ({ length: RAIL_CARD + RAIL_GAP, offset: edge + (RAIL_CARD + RAIL_GAP) * i, index: i })}
      renderItem={({ item }) => <View style={{ width: RAIL_CARD }}><GhostCard e={item} actions={actions} rise={false} /></View>} />
  );
}

/** Everyone, as a wall of faces: at least three across on any phone. */
export function FaceWall({ list, actions }: { list: readonly Entry[]; actions: RowActions }) {
  return <Wall testID="face-wall" items={list} min={FACE_MIN} gap={FACE_GAP} least={FACE_LEAST} keyOf={(e) => e.p.id} render={(e, w, i) => <FaceTile e={e} actions={actions} cell={w} index={i} />} />;
}

export type Shortcut = { key: string; icon: IconName | { d: string }; label: string; /** What a screen reader says, and the hint under the old row. */ says: string; badge?: string; tint: string; to?: string; onPress?: () => void };

/** The side doors of Squad (map, contacts, the log, roulette): one quiet card of round icons, each with a word. */
export function Shortcuts({ items }: { items: Shortcut[] }) {
  const { c } = useTheme();
  if (!items.length) return null;
  return (
    <Card pad={0}>
      <View testID="squad-shortcuts" style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 6 }}>
        {items.map((s) => (
          <Springy key={s.key} onPress={() => (s.onPress ? s.onPress() : s.to ? go(s.to) : undefined)} accessibilityRole="button" accessibilityLabel={s.says}
            style={{ flexGrow: 1, flexBasis: 72, minHeight: 76, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 6, paddingHorizontal: 4 }}>
            <View>
              <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: s.tint, alignItems: 'center', justifyContent: 'center' }}>
                {typeof s.icon === 'string' ? <Icon name={s.icon} size={21} color={INK} sw={1.9} /> : <Icon d={s.icon.d} size={21} color={INK} sw={1.9} />}
              </View>
              {s.badge ? (
                <View style={{ position: 'absolute', top: -5, right: -9, minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: c.ink, borderWidth: 2, borderColor: c.card, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={11} lh={14} w={800} color={c.onink}>{s.badge}</T>
                </View>
              ) : null}
            </View>
            <T size={13} lh={17} w={600} center>{s.label}</T>
          </Springy>
        ))}
      </View>
    </Card>
  );
}

type Bday = Person & { birthday: Birthday };

/** One coming birthday as a leaf torn from a calendar: the month, the day, the face. */
function Leaf({ p, n, today, first }: { p: Bday; n: number; today: string; first: boolean }) {
  const { c } = useTheme();
  const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${plural(n, 'day')}`;
  const sub = [fmtDM(p.birthday), turnsLabel(p.birthday, today)].filter(Boolean).join(', ');
  const hot = n <= 7;
  return (
    <Springy onPress={() => go('Person', { id: p.id })} accessibilityRole="link" accessibilityLabel={`${p.name}, ${sub}, ${when}`}
      style={{ width: 96, borderRadius: 20, backgroundColor: c.card, borderWidth: 1.5, borderColor: first ? (hot ? HERO.pop : HERO.rose) : c.line, overflow: 'hidden', alignItems: 'center', paddingBottom: 10 }}>
      <View style={{ alignSelf: 'stretch', backgroundColor: hot ? HERO.pop : HERO.rose, paddingVertical: 3, alignItems: 'center' }}>
        <T size={11} lh={15} w={800} color={INK} style={{ letterSpacing: 1 }}>{MONTHS[p.birthday.m]!.slice(0, 3).toUpperCase()}</T>
      </View>
      <T size={28} lh={32} w={800} title style={{ marginTop: 4 }}>{String(p.birthday.d)}</T>
      <View style={{ marginTop: 4 }}><Face p={p} size={40} font={16} /></View>
      <T size={13} lh={17} w={600} center style={{ marginTop: 6, paddingHorizontal: 6 }}>{firstName(p.name)}</T>
      <T size={12} lh={16} color="sub" center>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`}</T>
    </Springy>
  );
}

/** Everyone with a birthday, soonest first, as a rail of calendar leaves. `skip` leaves out people already in a birthday card above. */
export function BirthdayRail({ people, today, skip = [], most = 12, bleed = true }: { people: readonly Person[]; today: string; skip?: string[]; most?: number; /** Run to the screen edges. Off inside a card. */ bleed?: boolean }) {
  const list = people
    .filter((p): p is Bday => !!p.birthday && p.deletedAt === null && !skip.includes(p.id))
    .map((p) => ({ p, n: daysUntil(p.birthday, today) }))
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name))
    .slice(0, most);
  if (!list.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <T size={20} lh={25} w={600} title em={-0.01} style={{ marginHorizontal: 4, marginTop: 4 }}>Next birthday</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="birthday-rail" style={bleed ? { marginHorizontal: -16 } : undefined} contentContainerStyle={{ gap: 10, paddingHorizontal: bleed ? 16 : 0, paddingVertical: 2 }}>
        {list.map(({ p, n }, i) => <Leaf key={p.id} p={p} n={n} today={today} first={i === 0} />)}
      </ScrollView>
    </View>
  );
}
