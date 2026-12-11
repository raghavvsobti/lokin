import { Image } from 'expo-image';
import { uriOf } from '@/lib/media';
import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { HERO, useTheme } from '@/theme';
import { go } from '@/lib/routes';
import { Card, EmptyState, Header, Icon, Screen, T, type IconName } from '@/ui';
import { Rise, Springy } from './motion';
import { initial } from './logic';
import { SpokeRing } from './spokering';
import type { Person } from './store';
import { tintOf } from './vibe';

/** Sticker avatar: the photo, or the initial on a color picked from the name (same name, same color). */
export function Face({ p, size = 40, bg, font }: { p: Pick<Person, 'name' | 'photo' | 'photoUri'>; size?: number; bg?: string; font?: number }) {
  const uri = p.photo ? uriOf(p.photo) : p.photoUri;
  // The initial always sits underneath. A contact photo the phone no longer lets lokin read
  // fails to load, and the face must not go blank when it does.
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? tintOf(p.name), alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ rotate: uri ? '0deg' : '-4deg' }] }}>
      <T size={font ?? Math.round(size * 0.4)} lh={Math.round((font ?? size * 0.4) * 1.25)} w={700} title color="#17140f">{initial(p.name)}</T>
      {uri ? <Image source={{ uri }} style={{ position: 'absolute', top: 0, left: 0, width: size, height: size }} contentFit="cover" accessibilityIgnoresInvertColors /> : null}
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
};

/** A card of person rows (canvas `group()` look). Each row opens Person. */
export function PersonRow({ row: { p, sub, trail, label, frac, chip }, first, index = 0 }: { row: PersonRowSpec; first: boolean; index?: number }) {
  const { c } = useTheme();
  return (
    <Rise index={index}>
      <Springy onPress={() => go('Person', { id: p.id })} accessibilityRole="button" accessibilityLabel={label}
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
        <Icon name="go" size={18} color="sub" />
      </Springy>
    </Rise>
  );
}

export function PersonRows({ rows }: { rows: PersonRowSpec[] }) {
  return (
    <Card padH={16} padV={2}>
      {rows.map((row, i) => <PersonRow key={row.p.id} row={row} first={i === 0} index={i} />)}
    </Card>
  );
}
