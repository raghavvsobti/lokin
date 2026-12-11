import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { keyboardBehavior } from './keyboard';
import * as Router from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { back as goBack, go, TABS, type TabKey } from '@/lib/routes';
import { initialOf } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { selectUnread, useInbox } from '@/lib/inbox';
import { useSettings } from '@/lib/settings';
import * as stats from '@/lib/stats';
import { BADGE, HERO, useTheme } from '@/theme';
import { Backdrop } from './backdrop';
import { DockGlow } from './dock-glow';
import { SandText } from './sand-text';
import { Icon } from './icon';
import { T } from './text';

/* ---------- headers ---------- */

/**
 * Inner screen header. Canvas `head()` with a back link: back link left and
 * one action right in a 44 bar, title 34/40 Gabarito below, optional sub line.
 * Without `back` it is a plain title header (title and `right` on one line).
 */
export function Header({ title, sub, back, right, onBack }: { title: string; sub?: ReactNode; back?: { label: string; to?: string }; right?: ReactNode; onBack?: () => void }) {
  const h = (
    <View style={{ minWidth: 0, flexShrink: 1 }}>
      <T size={38} lh={42} w={800} title em={-0.02}>{title}</T>
      {sub ? typeof sub === 'string' ? <T size={15} lh={20} color="sub" style={{ marginTop: 4 }}>{sub}</T> : sub : null}
    </View>
  );
  if (back) {
    return (
      <View style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 }}>
          <Pressable onPress={onBack ?? (() => goBack(back.to))} accessibilityRole="link" accessibilityLabel={`Back to ${back.label}`}
            style={{ height: 44, marginLeft: -6, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Icon name="back" size={24} />
            <T>{back.label}</T>
          </Pressable>
          {right}
        </View>
        {h}
      </View>
    );
  }
  return (
    <View style={{ paddingTop: 24, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      {h}
      {right}
    </View>
  );
}

const LOGO = '<svg width="30" height="30" viewBox="0 0 30 30"><rect width="30" height="30" rx="10" fill="#ff5c39"/><path d="M10.5 13.5v-2.3a4.5 4.5 0 019 0v2.3" fill="none" stroke="#17140f" stroke-width="2.4" stroke-linecap="round"/><rect x="8" y="13" width="14" height="10" rx="3.5" fill="#17140f"/><circle cx="15" cy="18" r="1.7" fill="#ff5c39"/></svg>';

/** The lokin wordmark: tomato square with a padlock, then "lokin" in Gabarito 800. */
export function Logo() {
  return (
    <Pressable onPress={() => go('Main')} accessibilityRole="button" accessibilityLabel="lokin home" style={{ height: 44, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <SvgXml xml={LOGO} width={30} height={30} />
      <T size={25} lh={30} w={800} title em={-0.03}>lokin</T>
    </Pressable>
  );
}

/**
 * Header for the five tab roots: logo, optional middle (Today: streak chip and +),
 * bell with unread count (opens Inbox), avatar (opens Settings). Then the title row.
 */
export function TabHeader({ title, sub, mid, right }: { title: string; sub?: ReactNode; mid?: ReactNode; right?: ReactNode }) {
  const { c } = useTheme();
  // Same count as the `inbox.unread` stat.
  const unread = useInbox(selectUnread);
  const name = useSettings((s) => s.name);
  const initial = initialOf(name);
  // The title row comes first in the tree so screen readers read the page name before the bell and
  // avatar (START-TabHeader-11). `column-reverse` keeps the artboard's visual order.
  return (
    <View style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'column-reverse' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ minWidth: 0, flexShrink: 1 }}>
          <SandText size={38} lh={40} w={800} em={-0.02} accessibilityRole="header">{title}</SandText>
          {sub ? typeof sub === 'string' ? <T size={15} lh={20} color="sub">{sub}</T> : sub : null}
        </View>
        {right}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <Logo />
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>{mid}</View>
        <Pressable onPress={() => go('Inbox')} accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          <Icon name="bell" size={22} />
          {unread > 0 ? (
            <View testID="bell-badge" style={{ position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, borderWidth: 2, borderColor: c.paper, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' }}>
              <T size={11} lh={14} w={700} color="#ffffff" maxFontSizeMultiplier={1.3}>{unread > 99 ? '99+' : String(unread)}</T>
            </View>
          ) : null}
        </Pressable>
        <Pressable onPress={() => go('Settings')} accessibilityRole="button" accessibilityLabel="Profile and settings"
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: HERO.sky, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          {initial ? <T w={700} color="#17140f">{initial}</T> : <View testID="avatar-glyph"><Icon name="people" size={22} color="#17140f" /></View>}
        </Pressable>
      </View>
    </View>
  );
}

/* ---------- floating tab bar ---------- */

type TabDots = { squad: boolean; glow: boolean; brain: boolean; stash: boolean };
const DOT_OF: Partial<Record<TabKey, keyof TabDots>> = { people: 'squad', health: 'glow', learn: 'brain', stuff: 'stash' };

/** `shell.tabDots`, or nothing when the shell stats are not loaded (a part rendered alone). Fixed per mount. */
function useTabDots(): TabDots | null {
  const ready = useRef(stats.listStats().includes('shell.tabDots' as stats.StatId)).current;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return ready ? (stats.useStat('shell.tabDots' as never) as TabDots | null) : null;
}

/** True while the on-screen keyboard is up, so the bar never covers a field. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/** The tab the dock showed last, so the next screen's highlight slides from there. */
let lastIndex = 0;
export function lastDockIndex(): number {
  return lastIndex;
}

/** Runs while the route is focused. Falls back to mount where there is no navigator (tests, parts rendered alone). */
const useWhileFocused: (cb: () => void | (() => void)) => void =
  (Router as unknown as { useFocusEffect?: (cb: () => void | (() => void)) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

/** The leading edge springs fast, the trailing edge lags, so the highlight stretches and snaps back. */
const LEAD = { damping: 18, stiffness: 340, mass: 0.6 } as const;
const TAIL = { damping: 20, stiffness: 150, mass: 0.8 } as const;
const BAR_H = 66;
const PRESS = { damping: 15, stiffness: 420 } as const;
const PAD = 5;
/** The dock is an ink pill in both modes (a touch lighter in dark so it reads on near-black paper). */
const DOCK_BG = '#17140f';
const DOCK_BG_DARK = '#2a251d';
const DOCK_OFF = '#bdb3a0';

function DockTab({ t, i, on, dot, onPress }: { t: (typeof TABS)[number]; i: number; on: boolean; dot: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const scale = useSharedValue(1);
  const lift = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on}
      accessibilityLabel={`${t.label}, tab ${i + 1} of ${TABS.length}${dot ? ', has updates' : ''}`}
      onPressIn={() => { if (!reduce) scale.value = withSpring(0.86, PRESS); }}
      onPressOut={() => { scale.value = reduce ? 1 : withSpring(1, PRESS); }}
      style={{ flex: 1, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ alignItems: 'center', gap: 2 }, lift]}>
        <View>
          <Icon name={t.icon} size={24} color={on ? '#17140f' : DOCK_OFF} sw={on ? 2.1 : 1.7} />
          {dot ? <View style={{ position: 'absolute', top: -1, right: -5, width: 9, height: 9, borderRadius: 5, backgroundColor: on ? '#17140f' : HERO.pop, borderWidth: 1.5, borderColor: on ? HERO.pop : DOCK_BG }} /> : null}
        </View>
        <T size={12} lh={15} w={on ? 700 : 500} color={on ? '#17140f' : DOCK_OFF} maxFontSizeMultiplier={1.3}>{t.label}</T>
      </Animated.View>
    </Pressable>
  );
}

/**
 * Floating dock: 14 from the sides, 20 from the bottom, at most 520 wide.
 * A tomato highlight slides from the last tab to this one with a spring; each
 * tab sinks a little while pressed and gives a light buzz. Reduce motion
 * turns the slide and the press into instant changes.
 */
export function TabBar({ active }: { active: TabKey }) {
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();
  const dots = useTabDots();
  const keyboard = useKeyboardOpen();
  const reduce = useReducedMotion();
  const index = Math.max(0, TABS.findIndex((t) => t.key === active));
  const [width, setWidth] = useState(0);
  const lead = useSharedValue(lastIndex);
  const tail = useSharedValue(lastIndex);

  const slide = useCallback(() => {
    const from = lastIndex;
    lastIndex = index;
    if (reduce || from === index) {
      lead.value = index;
      tail.value = index;
    } else {
      lead.value = from;
      tail.value = from;
      lead.value = withSpring(index, LEAD);
      tail.value = withSpring(index, TAIL);
    }
  }, [index, reduce, lead, tail]);
  useWhileFocused(slide);

  const cell = width > 0 ? (width - PAD * 2) / TABS.length : 0;

  if (keyboard) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: 16 + Math.max(0, insets.bottom - 8), alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 520 }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 4, bottom: -4, left: 3, right: -3, borderRadius: 34, backgroundColor: dark ? 'rgba(0,0,0,0.6)' : 'rgba(23,20,15,0.2)' }} />
      <View testID="tabbar" accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ width: '100%', maxWidth: 520, flexDirection: 'row', padding: PAD, borderRadius: 34, backgroundColor: dark ? DOCK_BG_DARK : DOCK_BG,
          borderWidth: 1.5, borderColor: dark ? 'rgba(246,240,228,0.18)' : '#17140f' }}>
        <DockGlow lead={lead} tail={tail} cell={cell} pad={PAD} height={BAR_H} />
        {TABS.map((t, i) => {
          const dotKey = DOT_OF[t.key];
          return (
            <DockTab key={t.key} t={t} i={i} on={i === index} dot={Boolean(dotKey && dots?.[dotKey])}
              onPress={() => {
                if (i === index) return;
                haptic.tap();
                go(t.root);
              }} />
          );
        })}
      </View>
      </View>
    </View>
  );
}

/* ---------- screen ---------- */

/**
 * One screen. `header` sits above a scrolling body with the canvas `body()`
 * padding (4 16 12) and gap. Pass `tab` to show the floating tab bar, as the
 * artboards do; the body then ends with 112 of space so nothing hides under it.
 * Pass `scroll={false}` for screens that lay themselves out (players, lock screens).
 */
export function Screen({ header, children, gap = 16, tab, scroll = true, bg, style, footer }: { header?: ReactNode; children: ReactNode; gap?: number; tab?: TabKey; scroll?: boolean; bg?: string; style?: StyleProp<ViewStyle>; footer?: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: 4, paddingHorizontal: 16, paddingBottom: (tab ? 112 : 12) + insets.bottom, gap };
  return (
    <KeyboardAvoidingView behavior={keyboardBehavior()} style={{ flex: 1, backgroundColor: bg ?? c.paper, paddingTop: insets.top }}>
      {bg ? null : <Backdrop />}
      {header}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[pad, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, style]}>{children}</View>
      )}
      {footer}
      {tab ? <TabBar active={tab} /> : null}
    </KeyboardAvoidingView>
  );
}
