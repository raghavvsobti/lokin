import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { HERO, useTheme } from '@/theme';
import { go } from '@/lib/routes';
import { Card, EmptyState, Header, Icon, Screen, T, useMediaUri, type IconName } from '@/ui';
import { Rise, Springy } from './motion';
import { firstName, initial } from './logic';
import { SpokeRing } from './spokering';
import type { Person } from './store';
import { focusLayout } from './focus';
import { tintOf, type StripFace } from './vibe';

/** Sticker avatar: the photo, or the initial on a color picked from the name (same name, same color). */
export function Face({ p, size = 40, bg, font }: { p: Pick<Person, 'name' | 'photo' | 'photoUri'> & { photoFocus?: Person['photoFocus'] }; size?: number; bg?: string; font?: number }) {
  // `useMediaUri` waits for `mediaExists`: on the web a stored photo has no URL to show until that
  // file is confirmed loaded from IndexedDB, so showing `uriOf` straight away left every face blank
  // after a reload.
  const stored = useMediaUri(p.photo);
  const uri = p.photo ? stored : p.photoUri;
  // A saved focus frames the face. Without one, or without the picture's shape, it is the plain cover crop as always.
  const framed = p.photo && p.photoFocus && p.photo.w && p.photo.h ? focusLayout({ w: p.photo.w, h: p.photo.h }, size, p.photoFocus) : null;
  // The initial always sits underneath. A contact photo the phone no longer lets Betterish read
  // fails to load, and the face must not go blank when it does.
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? tintOf(p.name), alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ rotate: uri ? '0deg' : '-4deg' }] }}>
      <T size={font ?? Math.round(size * 0.4)} lh={Math.round((font ?? size * 0.4) * 1.25)} w={700} title color="#17140f">{initial(p.name)}</T>
      {uri ? <Image testID="face-photo" source={{ uri }} style={{ position: 'absolute', top: framed?.top ?? 0, left: framed?.left ?? 0, width: framed?.width ?? size, height: framed?.height ?? size }} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
    </View>
  );
}

/** A face inside the ring that shows how long it has been. `frac` is 0 (just spoke) to 1 (overdue). */
export function RingFace({ p, size = 52, frac, font }: { p: Pick<Person, 'name' | 'photo' | 'photoUri'>; size?: number; frac: number; font?: number }) {
  return (
    <SpokeRing size={size} frac={frac} stroke={3}>
      <Face p={p} size={size - 10} font={font} />
    </SpokeRing>
  );
}

/** A small rounded tag. `hot` paints it tomato, otherwise it is a soft fill. */
export function Pill({ label, hot, color }: { label: string; hot?: boolean; color?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: hot ? HERO.pop : color ?? c.fill, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <T size={13} lh={18} w={600} color={hot ? '#17140f' : 'ink'}>{label}</T>
    </View>
  );
}

/** A group row that opens an inline editor under it when tapped. */
export function EditRow({ lead, title, sub, trail, label, open, onToggle, first, children }: { lead?: IconName; title: string; sub?: string; trail: string; label?: string; open: boolean; onToggle: () => void; first?: boolean; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityLabel={label ?? `${title}, ${trail}`} accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}>
        {lead ? <Icon name={lead} size={22} /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <T lh={22}>{title}</T>
          {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
        </View>
        <View style={{ maxWidth: '55%', flexShrink: 1 }}>
          <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{trail}</T>
        </View>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

/** The shared "gone" screen. `body` says what is missing, the button goes back. */
export function NotFound({ body, back, tab = 'people' }: { body: string; back: { label: string; to: string }; tab?: 'people' | 'today' }) {
  return (
    <Screen tab={tab} header={<Header title="Not found" back={back} />}>
      <EmptyState title="This isn't here anymore." body={body} action={{ label: 'Back', to: back.to }} />
    </Screen>
  );
}

/** One person row: face in its ring, name, sub line, tags. Same look as a `Group` row, with one spoken label. */
export type PersonRowSpec = {
  p: Pick<Person, 'id' | 'name' | 'photo' | 'photoUri'>; sub: string; trail?: string; label: string;
  /** 0 to 1: how much of the call gap has gone by. Draws the ring. Left out, the face has no ring. */
  frac?: number;
  /** A birthday countdown tag under the sub line. */
  chip?: { label: string; hot: boolean } | null;
  /** Hold the row: the quick actions sheet. */
  onLongPress?: () => void;
  /** A round button at the end of the row, for the one thing you do most ("We spoke"). */
  action?: { icon: IconName; label: string; onPress: () => void };
};

/** A card of person rows (canvas `group()` look). Each row opens Person. */
export function PersonRow({ row: { p, sub, trail, label, frac, chip, onLongPress, action }, first, index = 0, rise = true }: { row: PersonRowSpec; first: boolean; index?: number; /** Off in a virtualised list: rows that mount while scrolling should not fade in. */ rise?: boolean }) {
  const { c } = useTheme();
  const Wrap = rise ? Rise : Plain;
  return (
    <Wrap index={index}>
      <Springy onPress={() => go('Person', { id: p.id })} onLongPress={onLongPress} delayLongPress={320} accessibilityRole="button" accessibilityLabel={label}
        accessibilityHint={onLongPress ? 'Hold for quick actions' : undefined}
        style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
        {frac != null ? <RingFace p={p} frac={frac} /> : <Face p={p} />}
        {/* One text column the full width of the row: name, then when and how often, then the tag.
            A trail column beside it squeezed the text into two-word lines at large font sizes. */}
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <T lh={22} w={600}>{p.name}</T>
          <T size={14} lh={19} color="sub">
            {trail ? <T size={14} lh={19} w={700} color={frac != null && frac >= 1 ? 'danger' : 'ink'}>{trail}</T> : null}
            {trail ? '  ·  ' : ''}{sub}
          </T>
          {chip ? <Pill label={chip.label} hot={chip.hot} /> : null}
        </View>
        {action ? (
          <Pressable onPress={action.onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={action.label}
            style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, backgroundColor: pressed ? c.fill : c.card, alignItems: 'center', justifyContent: 'center' })}>
            <Icon name={action.icon} size={20} />
          </Pressable>
        ) : <Icon name="go" size={18} color="sub" />}
      </Springy>
    </Wrap>
  );
}

const Plain = ({ children }: { index?: number; children: ReactNode }) => <>{children}</>;

export function PersonRows({ rows }: { rows: PersonRowSpec[] }) {
  return (
    <Card padH={16} padV={2}>
      {rows.map((row, i) => <PersonRow key={row.p.id} row={row} first={i === 0} index={i} />)}
    </Card>
  );
}

/**
 * The row of faces at the top of Squad, like stories: who needs you first. A tomato dot means a
 * call is due, a butter dot means a birthday inside a week. Tap opens the person, hold opens
 * quick actions. Scrolls sideways, so a long name never gets squeezed.
 */
export function FaceStrip({ faces, onHold }: { faces: StripFace[]; onHold: (p: Person) => void }) {
  const { c } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="face-strip" style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 16, paddingVertical: 4 }}>
      <Springy onPress={() => go('PersonAdd')} accessibilityRole="button" accessibilityLabel="Add someone" style={{ alignItems: 'center', gap: 6, minWidth: 68 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 2, borderStyle: 'dashed', borderColor: c.sub, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="plus" size={26} />
        </View>
        <T size={13} lh={17} w={600} color="sub">Add</T>
      </Springy>
      {faces.map(({ person: p, badge, frac }, i) => (
        <Rise key={p.id} index={Math.min(i, 8)}>
          <Springy onPress={() => go('Person', { id: p.id })} onLongPress={() => onHold(p)} delayLongPress={320} accessibilityRole="button"
            accessibilityLabel={`${p.name}${badge === 'late' ? ', call due' : badge === 'bday' ? ', birthday this week' : ''}`} accessibilityHint="Hold for quick actions"
            style={{ alignItems: 'center', gap: 6, minWidth: 68 }}>
            <View>
              <RingFace p={p} size={64} frac={frac ?? 0} font={22} />
              {badge ? (
                <View testID={`strip-${badge}-${p.id}`} style={{ position: 'absolute', top: -2, right: -2, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: c.paper, backgroundColor: badge === 'late' ? HERO.pop : HERO.butter, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={badge === 'late' ? 'call' : 'gift'} size={11} color="#17140f" sw={2.2} />
                </View>
              ) : null}
            </View>
            <T size={13} lh={17} w={600} accessibilityElementsHidden importantForAccessibility="no">{firstName(p.name)}</T>
          </Springy>
        </Rise>
      ))}
    </ScrollView>
  );
}
