import { Image } from 'expo-image';
import { uriOf } from '@/lib/media';
import { type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { EmptyState, Header, Icon, Screen, T, type IconName } from '@/ui';
import { initial, MONTHS } from './logic';
import type { DayMonth, Person } from './store';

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

/** Round 44 stepper button. */
function Step({ icon, label, onPress }: { icon: IconName | 'minus'; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      {icon === 'minus' ? <Icon d='<path d="M5 12h14"/>' size={20} /> : <Icon name={icon} size={20} />}
    </Pressable>
  );
}

function Stepper({ label, value, onDown, onUp }: { label: string; value: string; onDown: () => void; onUp: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Step icon="minus" label={`Previous ${label}`} onPress={onDown} />
      <T w={600} center style={{ flex: 1 }} accessibilityLabel={`${label} ${value}`}>{value}</T>
      <Step icon="plus" label={`Next ${label}`} onPress={onUp} />
    </View>
  );
}

const daysIn = (m: number) => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];

/** Day and month picker for birthdays and anniversaries. */
export function DayMonthPick({ value, onChange }: { value: DayMonth; onChange: (v: DayMonth) => void }) {
  const clampD = (d: number, m: number) => Math.min(d, daysIn(m));
  return (
    <View style={{ gap: 8, paddingBottom: 10 }}>
      <Stepper label="day" value={String(value.d)}
        onDown={() => onChange({ ...value, d: value.d <= 1 ? daysIn(value.m) : value.d - 1 })}
        onUp={() => onChange({ ...value, d: value.d >= daysIn(value.m) ? 1 : value.d + 1 })} />
      <Stepper label="month" value={MONTHS[value.m]}
        onDown={() => { const m = (value.m + 11) % 12; onChange({ m, d: clampD(value.d, m) }); }}
        onUp={() => { const m = (value.m + 1) % 12; onChange({ m, d: clampD(value.d, m) }); }} />
    </View>
  );
}

/** A group row that opens an inline editor under it when tapped. */
export function EditRow({ lead, title, sub, trail, open, onToggle, first, children }: { lead?: IconName; title: string; sub?: string; trail: string; open: boolean; onToggle: () => void; first?: boolean; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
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
