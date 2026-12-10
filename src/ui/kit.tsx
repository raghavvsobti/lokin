/**
 * The lokin UI kit. Each part mirrors a helper from the design canvas generator,
 * so screens read like their artboards in design/screens/<Name>.dc.html.
 */
import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { go } from '@/lib/routes';
import { FLAME, F, HeroTheme, useTheme } from '@/theme';
import { Icon, type IconName } from './icon';
import { T } from './text';

/* ---------- surfaces ---------- */

/** White (or dark) rounded block. Canvas `card()`: radius 22, padding 16. */
export function Card({ children, pad = 16, padH, padV, style, bg }: { children: ReactNode; pad?: number; padH?: number; padV?: number; style?: StyleProp<ViewStyle>; bg?: string }) {
  const { c } = useTheme();
  return (
    <View style={[{ backgroundColor: bg ?? c.card, borderRadius: 22, paddingHorizontal: padH ?? pad, paddingVertical: padV ?? pad }, style]}>{children}</View>
  );
}

/** Bright hero block (lime, pink, lavender, yellow). Everything inside turns dark text. Radius 22 like the canvas cards. */
export function Hero({ bg, children, pad = 16, style }: { bg: string; children: ReactNode; pad?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <HeroTheme>
      <View style={[{ backgroundColor: bg, borderRadius: 22, padding: pad }, style]}>{children}</View>
    </HeroTheme>
  );
}

/** Big section title between blocks. Canvas `sec()`: 20/25, 600, margin 4 4 -8. */
export function Section({ title, right, onRight }: { title: string; right?: string; onRight?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4, marginHorizontal: 4, marginBottom: -8 }}>
      <T size={20} lh={25} w={600} title em={-0.01}>{title}</T>
      {right ? <T size={15} lh={20} color="sub" onPress={onRight}>{right}</T> : null}
    </View>
  );
}

/** Small heading inside a card. Canvas `h2()`. */
export function H2({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
      <T w={600} style={{ flexShrink: 1 }}>{title}</T>
      {typeof right === 'string' ? <T size={15} lh={20} color="sub">{right}</T> : right}
    </View>
  );
}

/** Small grey footnote. Canvas `note()`. */
export function Note({ children }: { children: ReactNode }) {
  return <T size={13} lh={18} color="sub" style={{ marginTop: -4, marginHorizontal: 4 }}>{children}</T>;
}

/** Thin progress bar. Canvas `track()`. pct 0..100. */
export function Track({ pct, color, h = 6 }: { pct: number; color?: string; h?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ height: h, borderRadius: h, backgroundColor: c.fill, overflow: 'hidden' }}>
      <View style={{ height: h, borderRadius: h, width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color ?? c.ink }} />
    </View>
  );
}

/** Round initial. Canvas `av()`. */
export function Avatar({ initial, size = 40, bg, color }: { initial: string; size?: number; bg?: string; color?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <T size={Math.round(size * 0.4)} lh={Math.round(size * 0.5)} w={600} color={color ?? 'ink'}>{initial}</T>
    </View>
  );
}

/** Streak flame. Gray when off. Canvas `flame()`: width = 0.86 x height. */
export function Flame({ size = 24, lit = true, outer, inner }: { size?: number; lit?: boolean; outer?: string; inner?: string }) {
  const { c } = useTheme();
  const a = outer ?? (lit ? FLAME.outer : c.line);
  const b = inner ?? (lit ? FLAME.inner : c.fill);
  return (
    <Svg width={Math.round(size * 0.86)} height={size} viewBox="0 0 48 56">
      <Path d="M25 2c2 10 17 17 17 33a18 18 0 01-36 0c0-8 4-13 8-17 1 4 3 6 5 7C18 15 20 8 25 2z" fill={a} />
      <Path d="M25 27c1 5 8 8 8 15a9 9 0 01-18 0c0-5 3-7 5-10 1 2 2 3 3 3 0-3 1-6 2-8z" fill={b} />
    </Svg>
  );
}

/* ---------- rows ---------- */

type RowBase = {
  lead?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  /** Right-hand value. Max 55% width, wraps. */
  trail?: ReactNode;
  /** Show the chevron on a row that runs code (`onPress`) and opens a screen. */
  chevron?: boolean;
  key?: string;
};

/** A row opens a screen (`to`) or runs code (`onPress`), never both: a type error (START-Settings-18). */
export type RowSpec = RowBase & (
  | {
      /** Artboard name to open, e.g. 'SupplyItem'. Shows a chevron. */
      to?: string;
      onPress?: never;
    }
  | {
      onPress?: () => void;
      to?: never;
    }
);

/** List of rows in a card. Canvas `group()`: padding 2 16, rows min 50 high, 1px dividers. */
export function Group({ rows, style }: { rows: RowSpec[]; style?: StyleProp<ViewStyle> }) {
  return (
    <Card padH={16} padV={2} style={style}>
      {rows.map((r, i) => (
        <Row key={r.key ?? String(i)} {...r} first={i === 0} />
      ))}
    </Card>
  );
}

export function Row({ lead, title, sub, trail, to, onPress, chevron, first }: RowSpec & { first?: boolean }) {
  const { c } = useTheme();
  const press = onPress ?? (to ? () => go(to) : undefined);
  const inner = (
    <>
      {typeof lead === 'string' ? <Icon name={lead as IconName} /> : lead}
      <View style={{ flex: 1, minWidth: 0 }}>
        {typeof title === 'string' ? <T lh={22}>{title}</T> : title}
        {sub ? typeof sub === 'string' ? <T size={14} lh={19} color="sub">{sub}</T> : sub : null}
      </View>
      {trail != null && trail !== '' ? (
        <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}>
          {typeof trail === 'string' || typeof trail === 'number' ? <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{trail}</T> : trail}
        </View>
      ) : null}
      {to || chevron ? <Icon name="go" size={18} color="sub" /> : null}
    </>
  );
  const st: ViewStyle = { minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line };
  return press ? (
    <Pressable onPress={press} accessibilityRole="button" style={({ pressed }) => [st, pressed && { opacity: 0.6 }]}>{inner}</Pressable>
  ) : (
    <View style={st}>{inner}</View>
  );
}

/** Rows with a switch on the right. Canvas `togs()`. */
export function Toggles({ rows, minH = 58 }: { rows: { title: string; sub?: string; on: boolean; onChange: (v: boolean) => void }[]; minH?: number }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      {rows.map((r, i) => (
        <Pressable key={r.title} onPress={() => r.onChange(!r.on)} accessibilityRole="switch" accessibilityState={{ checked: r.on }}
          style={{ minHeight: minH, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>{r.title}</T>
            {r.sub ? <T size={14} lh={19} color="sub">{r.sub}</T> : null}
          </View>
          <Switch on={r.on} />
        </Pressable>
      ))}
    </Card>
  );
}

/** The 50x30 switch drawn on the canvas. */
export function Switch({ on }: { on: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 50, height: 30, padding: 2, borderRadius: 15, backgroundColor: on ? c.tint : c.sub, flexDirection: 'row', justifyContent: on ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff' }} />
    </View>
  );
}

/** Rows with a round check on the left. Canvas `checks()`. */
export function Checks({ rows, minH = 52 }: { rows: { title: string; sub?: string; extra?: string; on: boolean; onChange: (v: boolean) => void }[]; minH?: number }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      {rows.map((r, i) => (
        <Pressable key={r.title + i} onPress={() => r.onChange(!r.on)} accessibilityRole="checkbox" accessibilityState={{ checked: r.on }}
          style={{ minHeight: minH, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
          <Check on={r.on} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>{r.title}</T>
            {r.sub ? <T size={14} lh={19} color="sub">{r.sub}</T> : null}
          </View>
          {r.extra ? <T size={15} color="sub">{r.extra}</T> : null}
        </Pressable>
      ))}
    </Card>
  );
}

export function Check({ on, size = 26 }: { on: boolean; size?: number }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: on ? c.tint : c.sub, backgroundColor: on ? c.tint : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Icon name="check" size={18} color="#1d1d1f" sw={2.4} /> : null}
    </View>
  );
}

/* ---------- buttons ---------- */

/** Canvas `btn()`. 'p' = dark filled, 's' = soft fill. Min 48 high. */
export function Btn({ label, kind = 'p', onPress, to, disabled, style, bg, color }: { label: string; kind?: 'p' | 's'; onPress?: () => void; to?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; bg?: string; color?: string }) {
  const { c } = useTheme();
  const back = bg ?? (disabled ? c.fill : kind === 'p' ? c.ink : c.fill);
  const fore = color ?? (disabled ? c.sub : kind === 'p' ? c.onink : c.ink);
  return (
    <Pressable disabled={disabled} onPress={onPress ?? (to ? () => go(to) : undefined)} accessibilityRole="button"
      style={({ pressed }) => [{ minHeight: 48, paddingVertical: 8, paddingHorizontal: 20, borderRadius: 24, backgroundColor: back, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 }, style]}>
      <T w={600} lh={20} color={fore} center>{label}</T>
    </Pressable>
  );
}

/** Dark pill used as the right action in a header (Save, Edit). Canvas `nb()`. */
export function NavBtn({ label, onPress, to }: { label: string; onPress?: () => void; to?: string }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress ?? (to ? () => go(to) : undefined)} accessibilityRole="button"
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: c.ink, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
      <T w={600} color={c.onink}>{label}</T>
    </Pressable>
  );
}

/** 44px round icon button. Canvas `lnk()` / `icon_btn()`. */
export function IconBtn({ icon, label, onPress, to, size = 22 }: { icon: IconName; label: string; onPress?: () => void; to?: string; size?: number }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress ?? (to ? () => go(to) : undefined)} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <Icon name={icon} size={size} />
    </Pressable>
  );
}

/** Plain text button for header actions like "Mark all read". */
export function TextBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 4, justifyContent: 'center' }}>
      <T>{label}</T>
    </Pressable>
  );
}

/* ---------- pickers ---------- */

/** Single choice, equal-width pills. Canvas `pills()` + `pick()`. */
export function Pills<V extends string>({ options, value, onChange, wrap }: { options: readonly V[]; value: V; onChange: (v: V) => void; wrap?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ selected: on }}
            style={{ flexGrow: 1, flexBasis: wrap ? undefined : 0, minHeight: 46, paddingHorizontal: wrap ? 16 : 2, borderRadius: 23, backgroundColor: on ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <T size={15} w={600} color={on ? c.onink : c.ink} center>{o}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Multi choice chips that wrap. */
export function Chips<V extends string>({ options, values, onToggle, single }: { options: readonly V[]; values: readonly V[]; onToggle: (v: V) => void; single?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o) => {
        const on = values.includes(o);
        return (
          <Pressable key={o} onPress={() => onToggle(o)} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }}
            style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, justifyContent: 'center' }}>
            <T size={15} w={600} color={on ? c.onink : c.ink}>{o}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Static chip (no tap). Canvas `chip()`. */
export function Chip({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.fill, justifyContent: 'center' }}>
      <T size={15} w={600}>{label}</T>
    </View>
  );
}

/** Segmented control on a fill track. Canvas `seg()`. */
export function Seg<V extends string>({ options, value, onChange }: { options: readonly V[]; value: V; onChange: (v: V) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', padding: 3, borderRadius: 24, backgroundColor: c.fill }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="tab" accessibilityState={{ selected: o === value }}
          style={{ flex: 1, minHeight: 44, paddingHorizontal: 6, borderRadius: 22, backgroundColor: o === value ? c.seg : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <T size={15} w={600} center>{o}</T>
        </Pressable>
      ))}
    </View>
  );
}

/* ---------- inputs ---------- */

/** Borderless text input, as the canvas `field()` textarea. */
export function Field({ size = 17, lh = 24, style, ...p }: TextInputProps & { size?: number; lh?: number }) {
  const { c } = useTheme();
  return (
    <TextInput placeholderTextColor={c.sub} {...p}
      style={[{ fontFamily: F.regular, fontSize: size, lineHeight: lh, color: c.ink, padding: 0, textAlignVertical: 'top' }, style]} />
  );
}

/** Card with a small label over a big input. Canvas `namec()`. Pass `bg` for a hero color. */
export function NameCard({ label, value, onChangeText, placeholder, bg, size = 26, multiline = true }: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; bg?: string; size?: number; multiline?: boolean }) {
  const inner = (
    <>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={Math.round(size * 1.25)} multiline={multiline} numberOfLines={1} accessibilityLabel={label} />
    </>
  );
  return bg ? <Hero bg={bg} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>{inner}</Hero> : <Card padH={20} padV={16}>{inner}</Card>;
}

/** Card with a small grey label over any control. Canvas `labeled()`. */
export function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card padH={16} padV={14}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 10 }}>{label}</T>
      {children}
    </Card>
  );
}

/** Dashed tile for adding a photo or file. */
export function AddTile({ label, icon = 'plus', onPress, h = 96 }: { label: string; icon?: IconName; onPress?: () => void; h?: number }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={{ flex: 1, height: h, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: c.line, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
      <Icon name={icon} size={24} />
      <T size={14} lh={19}>{label}</T>
    </Pressable>
  );
}

/* ---------- layout ---------- */

/** Horizontal stack with a gap. */
export function HStack({ children, gap = 8, align = 'center', style }: { children: ReactNode; gap?: number; align?: ViewStyle['alignItems']; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: align, gap }, style]}>{children}</View>;
}

/** Equal columns grid (canvas `grid-template-columns: repeat(n, 1fr)`). */
export function Grid({ children, cols = 2, gap = 8 }: { children: ReactNode; cols?: number; gap?: number }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  items.forEach((it, i) => { if (i % cols === 0) rows.push([]); rows[rows.length - 1].push(it); });
  return (
    <View style={{ gap }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap }}>
          {r.map((it, j) => <View key={j} style={{ flex: 1, minWidth: 0 }}>{it}</View>)}
          {Array.from({ length: cols - r.length }).map((_, j) => <View key={`e${j}`} style={{ flex: 1 }} />)}
        </View>
      ))}
    </View>
  );
}

export { Fragment };
