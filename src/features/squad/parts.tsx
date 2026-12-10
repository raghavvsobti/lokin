import { Image } from 'expo-image';
import { uriOf } from '@/lib/media';
import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { go } from '@/lib/routes';
import { Card, EmptyState, Header, Icon, Screen, T, type IconName } from '@/ui';
import { initial } from './logic';
import type { Person } from './store';

/** Round photo, or the initial on a soft circle (canvas `av()`). */
export function Face({ p, size = 40, bg, font }: { p: Pick<Person, 'name' | 'photo' | 'photoUri'>; size?: number; bg?: string; font?: number }) {
  const { c } = useTheme();
  const uri = p.photo ? uriOf(p.photo) : p.photoUri;
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" accessibilityIgnoresInvertColors />;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={font ?? Math.round(size * 0.4)} lh={Math.round((font ?? size * 0.4) * 1.25)} w={600}>{initial(p.name)}</T>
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

/** One person row: face, name, sub line, trail. Same look as a `Group` row, with one spoken label. */
export type PersonRowSpec = { p: Pick<Person, 'id' | 'name' | 'photo' | 'photoUri'>; sub: string; trail?: string; label: string };

/** A card of person rows (canvas `group()` look). Each row opens Person. */
export function PersonRow({ row: { p, sub, trail, label }, first }: { row: PersonRowSpec; first: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
      <Face p={p} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{p.name}</T>
        <T size={14} lh={19} color="sub">{sub}</T>
      </View>
      {trail ? (
        <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}>
          <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{trail}</T>
        </View>
      ) : null}
      <Icon name="go" size={18} color="sub" />
    </Pressable>
  );
}

export function PersonRows({ rows }: { rows: PersonRowSpec[] }) {
  return (
    <Card padH={16} padV={2}>
      {rows.map((row, i) => <PersonRow key={row.p.id} row={row} first={i === 0} />)}
    </Card>
  );
}
