/**
 * The Betterish UI kit. Each part mirrors a helper from the design canvas generator,
 * so screens read like their artboards in design/screens/<Name>.dc.html.
 */
import { Children, Fragment, useEffect, useState, type ReactNode, createContext, useContext } from 'react';
import { Platform, Pressable, TextInput, View, type LayoutChangeEvent, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { go } from '@/lib/routes';
import { FLAME, F, HERO, HeroTheme, useTheme } from '@/theme';
import { HeroArt } from './hero-art';
import { Icon, type IconName } from './icon';
import { useBento } from './screen';
import { Press } from './press';
import { splitStyle } from './surface';
import { T } from './text';
import { Tick } from './tick';

const EDGE = 'rgba(23,20,15,0.35)';

/* ---------- surfaces ---------- */

const RADIUS = 24;
const OFFSET = 3;

/**
 * A surface with a thin border and a small hard offset shadow, like a sticker or a zine page.
 * No blur anywhere: the shadow is a flat copy of the shape, nudged down and right.
 */
function Plate({ bg, border, shadow, clip, bodyStyle, outerStyle, children, press, hero }: {
  bg: string; border: string; shadow: string; clip?: boolean; bodyStyle: ViewStyle; outerStyle: ViewStyle; children: ReactNode; hero?: boolean;
  press?: { onPress: () => void; label?: string; role?: 'button' | 'link'; testID?: string };
}) {
  // Wide web ("Bento"): cards are flat with a hairline border, heroes get a 2px ink border and a 5px offset shadow. Radius 28.
  // Professional themes: flat everywhere, a hairline border, a smaller radius and no sticker shadow.
  const wide = useBento();
  const { pro, dark } = useTheme();
  const R = pro ? (wide ? 18 : 16) : wide ? 28 : RADIUS;
  const shadowView = wide || pro ? null : <View pointerEvents="none" style={{ position: 'absolute', top: OFFSET, left: OFFSET, right: -OFFSET, bottom: -OFFSET, borderRadius: RADIUS, backgroundColor: shadow }} />;
  const hair = dark ? 'rgba(255,255,255,0.10)' : 'rgba(17,24,39,0.08)';
  const wideLook: ViewStyle | null = pro ? { borderWidth: 1, borderColor: hair } : !wide ? null : hero ? { borderWidth: 2, boxShadow: `5px 5px 0 ${shadow.startsWith('rgba(23') ? '#17140f' : shadow}` } : { borderColor: border };
  const bodyView = <View style={[{ backgroundColor: bg, borderRadius: R, borderWidth: 1.5, borderColor: border, overflow: clip ? 'hidden' : undefined, flexGrow: 1 }, wideLook, bodyStyle]}>{children}</View>;
  return press ? (
    <Press onPress={press.onPress} accessibilityRole={press.role ?? 'button'} accessibilityLabel={press.label} testID={press.testID} to={0.975} style={outerStyle}>
      {shadowView}
      {bodyView}
    </Press>
  ) : (
    <View style={outerStyle}>
      {shadowView}
      {bodyView}
    </View>
  );
}

/** Warm paper block: radius 24, 1.5 line border, hard 3px shadow. Pass `onPress` or `to` and it springs when pressed. */
/** True for anything drawn inside a `Card`. */
const InCard = createContext(false);

export function Card({ children, pad = 16, padH, padV, style, bg, onPress, to, accessibilityLabel, testID, shell }: { /** A container such as a sheet body: cards inside it stay cards. */ shell?: boolean; children: ReactNode; pad?: number; padH?: number; padV?: number; style?: StyleProp<ViewStyle>; bg?: string; onPress?: () => void; to?: string; accessibilityLabel?: string; testID?: string }) {
  const { c, dark } = useTheme();
  const { outer, inner } = splitStyle(style);
  const go_ = onPress ?? (to ? () => go(to) : undefined);
  const nested = useContext(InCard);
  const wide = useBento();
  // A card inside a card draws flat: no second border, shadow or side padding. Date and time
  // fields are cards of their own, and boxed inside another card they read as a box in a box.
  if (nested && !bg) {
    const flat = <View style={[outer, { paddingVertical: Math.min(padV ?? pad, 6) }, inner]}>{children}</View>;
    return go_ ? <Pressable onPress={go_} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={testID}>{flat}</Pressable> : flat;
  }
  return (
    <Plate bg={bg ?? c.card} border={wide ? (dark ? 'rgba(246,240,228,0.12)' : 'rgba(23,20,15,0.1)') : c.line} shadow={dark ? 'rgba(0,0,0,0.55)' : 'rgba(23,20,15,0.13)'} outerStyle={outer}
      bodyStyle={{ paddingHorizontal: padH ?? pad, paddingVertical: padV ?? pad, ...inner }}
      press={go_ ? { onPress: go_, label: accessibilityLabel, testID } : undefined}>
      <InCard.Provider value={!shell}>{children}</InCard.Provider>
    </Plate>
  );
}

/**
 * Bright hero block (tomato, rose, sky, butter, sand, mint). Everything inside turns dark text.
 * Native adds a warm gradient and film grain. `tilt` turns it a few degrees, like a sticker slapped on.
 */
export function Hero({ bg, children, pad = 16, style, tilt: tilt_ = 0 }: { bg: string; children: ReactNode; pad?: number; style?: StyleProp<ViewStyle>; tilt?: number }) {
  const { c, dark, pro } = useTheme();
  const tilt = pro ? 0 : tilt_;
  const [box, setBox] = useState({ w: 0, h: 0 });
  const { outer, inner } = splitStyle(style);
  // Professional themes: the featured block is a plain card. No colour fill, no accent stripe, and the
  // theme's own text colours, so it reads the same in light and dark.
  if (pro) {
    return (
      <Plate bg={c.card} border={c.line} shadow="transparent" clip outerStyle={outer} bodyStyle={{ padding: pad, ...inner }}>
        <InCard.Provider value>{children}</InCard.Provider>
      </Plate>
    );
  }
  const measure = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox((b) => (Math.abs(b.w - width) < 1 && Math.abs(b.h - height) < 1 ? b : { w: width, h: height }));
  };
  return (
    <HeroTheme>
      <Plate hero bg={bg} border={dark ? 'rgba(246,240,228,0.25)' : '#17140f'} shadow={dark ? 'rgba(0,0,0,0.6)' : 'rgba(23,20,15,0.85)'} clip
        outerStyle={{ ...outer, ...(tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null) }}
        bodyStyle={{ padding: pad, ...inner }}>
        <View pointerEvents="none" onLayout={measure} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
          {pro ? null : <HeroArt bg={bg} w={box.w} h={box.h} />}
        </View>
        {children}
      </Plate>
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
  const { c, pro } = useTheme();
  // Professional themes: one quiet accent colour in place of the orange and yellow.
  const a = outer ?? (lit ? (pro ? c.pop : FLAME.outer) : c.line);
  const b = inner ?? (lit ? (pro ? c.card : FLAME.inner) : c.fill);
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

const ROW_SPRING = { damping: 16, stiffness: 420, mass: 0.6 } as const;

/** A row. Pressed it scales to 0.98 and takes a tint, and its chevron nudges 2px forward. Reduce motion keeps the tint only. */
/** The room a row title keeps before the value moves to its own line. */
const ROW_TITLE_MIN = 132;

export function Row({ lead, title, sub, trail, to, onPress, chevron, first }: RowSpec & { first?: boolean }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const k = useSharedValue(0);
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.02 * k.value }] }));
  const tint = useAnimatedStyle(() => ({ opacity: k.value }));
  const nudge = useAnimatedStyle(() => ({ transform: [{ translateX: 2 * k.value }] }));
  const press = onPress ?? (to ? () => go(to) : undefined);
  const head = (
    <>
      {typeof title === 'string' ? <T lh={22}>{title}</T> : title}
      {sub ? typeof sub === 'string' ? <T size={14} lh={19} color="sub">{sub}</T> : sub : null}
    </>
  );
  const inner = (
    <>
      {typeof lead === 'string' ? <Icon name={lead as IconName} /> : lead}
      {/* A text value shares the line while both fit. When they do not, it drops under the title.
          It never squeezes the title into broken words ("Medici / ne"). A value that is a control
          (an input, a switch) keeps its place on the right: it sizes itself. */}
      {typeof trail === 'string' || typeof trail === 'number' ? (
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 2 }}>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: ROW_TITLE_MIN, minWidth: 0 }}>{head}</View>
          {trail !== '' ? <View testID="row-trail" style={{ maxWidth: '100%', flexShrink: 1 }}><T size={15} lh={20} color="sub">{trail}</T></View> : null}
        </View>
      ) : (
        <>
          <View style={{ flex: 1, minWidth: 0 }}>{head}</View>
          {trail != null ? <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}>{trail}</View> : null}
        </>
      )}
      {to || chevron ? <Animated.View testID="row-chevron" style={nudge}><Icon name="go" size={18} color="sub" /></Animated.View> : null}
    </>
  );
  const st: ViewStyle = { minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line };
  return press ? (
    <Pressable onPress={press} accessibilityRole="button" style={st}
      onPressIn={() => { k.value = reduce ? 1 : withSpring(1, ROW_SPRING); }}
      onPressOut={() => { k.value = reduce ? 0 : withSpring(0, ROW_SPRING); }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: first ? 0 : 1, bottom: 0, left: -8, right: -8, borderRadius: 14, backgroundColor: c.fill }, tint]} />
      <Animated.View style={[{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }, lift]}>{inner}</Animated.View>
    </Pressable>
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

/** The 50x30 switch drawn on the canvas. The thumb springs between its ends. */
export function Switch({ on }: { on: boolean }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const x = useSharedValue(on ? 20 : 0);
  useEffect(() => {
    x.value = reduce ? (on ? 20 : 0) : withSpring(on ? 20 : 0, { damping: 12, stiffness: 300, mass: 0.7 });
  }, [on, reduce, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={{ width: 50, height: 30, padding: 2, borderRadius: 15, backgroundColor: on ? c.tint : c.sub }}>
      <Animated.View testID="switch-thumb" style={[{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff' }, thumb]} />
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

/** Round check. Ticking pops it and the tick draws itself (Skia on Android, the plain icon elsewhere). */
export function Check({ on, size = 26 }: { on: boolean; size?: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!on || reduce) return;
    pop.value = 0.8;
    pop.value = withSpring(1, { damping: 8, stiffness: 320, mass: 0.6 });
  }, [on, reduce, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: on ? c.tint : c.sub, backgroundColor: on ? c.tint : 'transparent', alignItems: 'center', justifyContent: 'center' }, style]}>
      {on ? <Tick size={18} color={c.onink} /> : null}
    </Animated.View>
  );
}

/* ---------- buttons ---------- */

/**
 * Canvas `btn()`. 'p' = ink filled, 's' = soft fill. Chunky 52 high with a hard 3px bottom edge like a keycap:
 * pressing sinks it into its edge, with a spring and a light buzz.
 */
export function Btn({ label, kind = 'p', onPress, to, disabled, style, bg, color }: { label: string; kind?: 'p' | 's'; onPress?: () => void; to?: string; disabled?: boolean; style?: StyleProp<ViewStyle>; bg?: string; color?: string }) {
  const { c, pro } = useTheme();
  const back = bg ?? (disabled ? c.fill : kind === 'p' ? c.ink : c.fill);
  const fore = color ?? (disabled ? c.sub : kind === 'p' ? c.onink : c.ink);
  const edge = disabled ? 'transparent' : bg ? EDGE : kind === 'p' ? HERO.pop : c.line;
  return (
    <Press disabled={disabled} onPress={onPress ?? (to ? () => go(to) : undefined)} accessibilityRole="button" accessibilityState={{ disabled: Boolean(disabled) }} to={0.985} sink={2}
      style={[{ minHeight: 52, paddingVertical: 8, paddingHorizontal: 22, borderRadius: pro ? 14 : 26, backgroundColor: back, borderBottomWidth: pro ? 0 : 3, borderBottomColor: edge, alignItems: 'center', justifyContent: 'center' }, style]}>
      <T w={700} lh={20} color={fore} center>{label}</T>
    </Press>
  );
}

/** Ink pill used as the right action in a header (Save, Edit). Canvas `nb()`. */
export function NavBtn({ label, onPress, to }: { label: string; onPress?: () => void; to?: string }) {
  const { c, pro } = useTheme();
  return (
    <Press onPress={onPress ?? (to ? () => go(to) : undefined)} accessibilityRole="button" sink={1}
      style={{ minHeight: 44, paddingHorizontal: 20, borderRadius: pro ? 12 : 22, backgroundColor: c.ink, borderBottomWidth: pro ? 0 : 3, borderBottomColor: HERO.pop, justifyContent: 'center' }}>
      <T w={700} color={c.onink}>{label}</T>
    </Press>
  );
}

/** 44px round icon button. Canvas `lnk()` / `icon_btn()`. */
export function IconBtn({ icon, label, onPress, to, size = 22 }: { icon: IconName; label: string; onPress?: () => void; to?: string; size?: number }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress ?? (to ? () => go(to) : undefined)} accessibilityRole="button" accessibilityLabel={label} to={0.9}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size} />
    </Press>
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
          <Press key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ selected: on }} to={0.94}
            style={{ flexGrow: 1, flexBasis: wrap ? undefined : 0, minHeight: 46, paddingHorizontal: wrap ? 16 : 2, borderRadius: 23, backgroundColor: on ? c.ink : c.fill, borderWidth: 1.5, borderColor: on ? c.ink : c.line, alignItems: 'center', justifyContent: 'center' }}>
            <T size={15} w={600} color={on ? c.onink : c.ink} center>{o}</T>
          </Press>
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
          <Press key={o} onPress={() => onToggle(o)} accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} to={0.94}
            style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 4, borderRadius: 22, backgroundColor: on ? c.ink : c.fill, borderWidth: 1.5, borderColor: on ? c.ink : c.line, justifyContent: 'center' }}>
            <T size={15} w={600} color={on ? c.onink : c.ink}>{o}</T>
          </Press>
        );
      })}
    </View>
  );
}

/** Static chip (no tap). Canvas `chip()`. */
export function Chip({ label }: { label: string }) {
  const { c } = useTheme();
  return (
    <View style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line, justifyContent: 'center' }}>
      <T size={15} w={600}>{label}</T>
    </View>
  );
}

/** Segmented control on a fill track. Canvas `seg()`. */
export function Seg<V extends string>({ options, value, onChange }: { options: readonly V[]; value: V; onChange: (v: V) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', padding: 3, borderRadius: 25, backgroundColor: c.fill, borderWidth: 1.5, borderColor: c.line }}>
      {options.map((o) => (
        <Press key={o} onPress={() => onChange(o)} accessibilityRole="tab" accessibilityState={{ selected: o === value }} to={0.95}
          style={{ flex: 1, minHeight: 44, paddingHorizontal: 6, borderRadius: 22, backgroundColor: o === value ? c.seg : 'transparent', borderWidth: 1.5, borderColor: o === value ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <T size={15} w={600} center>{o}</T>
        </Press>
      ))}
    </View>
  );
}

/* ---------- inputs ---------- */

/** Borderless text input, as the canvas `field()` textarea. */
export function Field({ size = 17, lh = 24, style, ...p }: TextInputProps & { size?: number; lh?: number }) {
  const { c, onHero } = useTheme();
  // On a coloured hero the secondary ink is nearly as dark as typed text, so an example like
  // "Gym" read as a value already filled in. There the placeholder is a faded ink instead.
  return <TextInput placeholderTextColor={onHero ? 'rgba(23,20,15,0.42)' : c.sub} {...p} style={[inputStyle(c.ink, size, lh, !!p.multiline), style]} />;
}

/**
 * The base style every text input shares, so typed text and placeholder sit where the label next
 * to them sits. One line: centred in its box, no line height (Android shifts single-line text
 * that has one) and no extra font padding. Many lines: from the top, with the line height.
 */
// The browser draws a thick black focus box around inputs. The card around a field already shows
// where you are typing, so the web drops it to look like the phone app.
const WEB_INPUT = (Platform.OS === 'web' ? { outlineStyle: 'none', outlineWidth: 0 } : {}) as TextStyle;

export function inputStyle(color: string, size: number, lh: number, multiline: boolean): TextStyle {
  return multiline
    ? { fontFamily: F.regular, fontSize: size, lineHeight: lh, color, padding: 0, textAlignVertical: 'top', includeFontPadding: false, ...WEB_INPUT }
    : { fontFamily: F.regular, fontSize: size, color, padding: 0, paddingVertical: 0, textAlignVertical: 'center', includeFontPadding: false, ...WEB_INPUT };
}

/** Card with a small label over a big input. Canvas `namec()`. Pass `bg` for a hero color. */
export function NameCard({ label, value, onChangeText, placeholder, bg, size = 26, multiline = true }: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; bg?: string; size?: number; multiline?: boolean }) {
  const inner = (
    <>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={Math.round(size * 1.25)} multiline={multiline} accessibilityLabel={label} />
    </>
  );
  const { pro } = useTheme();
  return bg && !pro ? <Hero bg={bg} pad={0} style={{ paddingHorizontal: 20, paddingVertical: 16 }}>{inner}</Hero> : <Card padH={20} padV={16}>{inner}</Card>;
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
      style={{ flex: 1, height: h, borderRadius: 20, borderWidth: 2, borderStyle: 'dashed', borderColor: c.line, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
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
