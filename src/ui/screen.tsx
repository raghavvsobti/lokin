import { createContext, isValidElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { keyboardBehavior } from './keyboard';
import * as Router from 'expo-router';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type ViewStyle, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { back as goBack, go, goTabRoot, TABS, type TabKey } from '@/lib/routes';
import { formatDay, initialOf } from '@/lib/format';
import { dayKey } from '@/lib/time';
import { haptic } from '@/lib/haptics';
import { selectUnread, useInbox } from '@/lib/inbox';
import { THEME_IDS, setSettings, useSettings } from '@/lib/settings';
import * as stats from '@/lib/stats';
import { BADGE, HERO, themeOf, useTheme } from '@/theme';
import { Backdrop } from './backdrop';
import { WebLife } from './web-life';
import { DockGlow } from './dock-glow';
import { SandText } from './sand-text';
import { Icon } from './icon';
import { rootFab } from './root-fab';
import { BrandMark, Wordmark } from './brand';
import { useWhileFocused } from './focus';
import { T } from './text';

/* ---------- wide web ---------- */

/** A browser window wide enough for a desktop layout: a side menu and a centred column. */
export const WIDE_AT = 960;
/** The reading column on wide screens. */
export const COLUMN = 760;
export function useWide(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_AT;
}

/** The web layout the user picked (Settings, or the switch at the bottom of the side menu). */
export function useLayoutTheme(): 'bento' | 'classic' {
  // A synced settings doc is restored without validation, so anything but 'classic' reads as the default.
  return useSettings((s) => (s.webLayout === 'classic' ? 'classic' : 'bento'));
}
/** Wide web in the Bento layout: the icon rail, the top bar, the new cards. False on phones and in Classic. */
export function useBento(): boolean {
  const wide = useWide();
  const layout = useLayoutTheme();
  return wide && layout === 'bento';
}
/** Tablet-width web (600 to 959) in the Bento layout: phone dock, content column centred. */
export function useBentoTablet(): boolean {
  const bp = useBreakpoint();
  const layout = useLayoutTheme();
  return bp === 'tablet' && layout === 'bento';
}

/** Flip between the Bento and Classic layouts. */
/** The rail's theme button: the next free colour theme, round and round. */
function nextTheme() {
  const now = useSettings.getState().theme;
  setSettings({ theme: THEME_IDS[(THEME_IDS.indexOf(now) + 1) % THEME_IDS.length] });
}

function flipLayout() {
  setSettings({ webLayout: useSettings.getState().webLayout === 'classic' ? 'bento' : 'classic' });
}

/** Window size class: phone (< 600, and every native device), tablet (600 to 959, web), desktop (960 to 1199, web), wide (1200+, web). */
export type Breakpoint = 'phone' | 'tablet' | 'desktop' | 'wide';
export function useBreakpoint(): Breakpoint {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 600) return 'phone';
  return width < WIDE_AT ? 'tablet' : width < 1200 ? 'desktop' : 'wide';
}

const INK = '#17140f';
const BUTTER = '#ffd447';

/** Cmd/Ctrl+K opens Search on a wide browser. One listener for the whole app, however many screens are mounted; it goes when the last one unmounts. */
let keyUsers = 0;
function onSearchKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key?.toLowerCase() === 'k' && window.innerWidth >= WIDE_AT) {
    e.preventDefault();
    go('Search');
  }
}
function useSearchKey() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (keyUsers++ === 0) document.addEventListener('keydown', onSearchKey);
    return () => {
      if (--keyUsers === 0) document.removeEventListener('keydown', onSearchKey);
    };
  }, []);
}

type HoverState = { hovered?: boolean; pressed: boolean };

/** One 52x52 rail button: the active tab is an ink block with a butter icon; a label shows on hover. */
function RailBtn({ label, icon, on, dot, onPress, role = 'tab' }: { label: string; icon: Parameters<typeof Icon>[0]['name']; on?: boolean; dot?: boolean; onPress: () => void; role?: 'tab' | 'button' }) {
  const { c, dark } = useTheme();
  const [tip, setTip] = useState(false);
  const fg = on ? (dark ? c.paper : BUTTER) : c.ink;
  return (
    <View style={{ zIndex: tip ? 20 : 1 }}>
      <Pressable onPress={onPress} accessibilityRole={role} accessibilityState={role === 'tab' ? { selected: !!on } : undefined} accessibilityLabel={`${label}${dot ? ', has updates' : ''}`}
        onHoverIn={() => setTip(true)} onHoverOut={() => setTip(false)} onFocus={() => setTip(true)} onBlur={() => setTip(false)}
        style={({ hovered, pressed }: HoverState) => ({ width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.ink : hovered || pressed ? c.fill : 'transparent' })}>
        <Icon name={icon} size={22} color={fg} sw={on ? 2 : 1.8} />
        {dot ? <View style={{ position: 'absolute', top: 11, right: 12, width: 9, height: 9, borderRadius: 5, backgroundColor: HERO.pop, borderWidth: 1.5, borderColor: on ? c.ink : c.paper }} /> : null}
      </Pressable>
      {tip ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 60, top: 12, paddingHorizontal: 10, height: 28, borderRadius: 8, backgroundColor: c.ink, justifyContent: 'center' }}>
          <T size={13} lh={18} w={600} color={c.paper} style={{ whiteSpace: 'nowrap' } as object}>{label}</T>
        </View>
      ) : null}
    </View>
  );
}

/** The desktop icon rail: Flick's tile, the six tabs, then your avatar. */
function SideNav({ active }: { active?: TabKey }) {
  const { c, dark } = useTheme();
  const name = useSettings((s) => s.name);
  const themeId = useSettings((s) => s.theme);
  const initial = initialOf(name);
  const dots = useTabDots();
  const edge = dark ? 'rgba(246,240,228,0.12)' : 'rgba(23,20,15,0.1)';
  return (
    <View testID="side-nav" accessibilityRole="tablist" style={{ width: 84, alignItems: 'center', paddingVertical: 22, gap: 6, borderRightWidth: 1.5, borderRightColor: edge, backgroundColor: c.paper, zIndex: 5 }}>
      <Pressable onPress={() => go('Main')} accessibilityRole="button" accessibilityLabel="Betterish home"
        style={({ hovered }: HoverState) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 18, transform: [{ scale: hovered ? 1.06 : 1 }] })}>
        <BrandMark size={44} tile />
      </Pressable>
      {TABS.map((t) => {
        const dotKey = DOT_OF[t.key];
        return <RailBtn key={t.key} label={t.label} icon={t.icon} on={t.key === active} dot={Boolean(dotKey && dots?.[dotKey])} onPress={() => (t.key === active ? goTabRoot(t.root) : go(t.root))} />;
      })}
      <View style={{ flex: 1 }} />
      <RailBtn label={`Theme: ${themeOf(themeId).label}. Tap for the next`} icon="draw" role="button" onPress={nextTheme} />
      <RailBtn label={dark ? 'Light mode' : 'Dark mode'} icon={dark ? 'today' : 'moon'} role="button" onPress={() => setSettings({ appearance: dark ? 'light' : 'dark' })} />
      <RailBtn label="Switch layout" icon="stuff" role="button" onPress={flipLayout} />
      <Pressable onPress={() => go('Settings')} accessibilityRole="button" accessibilityLabel="Profile and settings"
        style={({ hovered }: HoverState) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: HERO.sky, borderWidth: 2, borderColor: dark ? 'rgba(246,240,228,0.5)' : INK, alignItems: 'center', justifyContent: 'center', transform: [{ scale: hovered ? 1.06 : 1 }] })}>
        {initial ? <T w={700} color={INK}>{initial}</T> : <Icon name="people" size={20} color={INK} />}
      </Pressable>
    </View>
  );
}

/** Right side of the wide top bar: search field with a Cmd K chip, bell with unread count, and Quick add. */
function TopCluster({ slim }: { slim?: boolean }) {
  const { c, dark, pro } = useTheme();
  const unread = useInbox(selectUnread);
  const edge = dark ? 'rgba(246,240,228,0.16)' : 'rgba(23,20,15,0.12)';
  const ink = dark ? 'rgba(246,240,228,0.55)' : INK;
  useSearchKey();
  const bp = useBreakpoint();
  const compact = bp === 'desktop' && !slim;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      {compact ? (
      <Pressable onPress={() => go('Search')} accessibilityRole="button" accessibilityLabel="Search"
        style={({ hovered }: HoverState) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? c.fill : c.card, borderWidth: 1.5, borderColor: edge })}>
        <Icon name="find" size={20} />
      </Pressable>
      ) : (
      <Pressable onPress={() => go('Search')} accessibilityRole="button" accessibilityLabel="Search"
        style={({ hovered }: HoverState) => ({ minWidth: slim ? 220 : 300, flexShrink: 1, height: 46, paddingHorizontal: 14, borderRadius: 23, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderWidth: 1.5, borderColor: hovered ? ink : edge })}>
        <Icon name="find" size={18} color={c.sub} />
        <T size={15} lh={20} w={500} color="sub" style={{ flex: 1 }}>Search or jump to…</T>
        <View style={{ paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, backgroundColor: c.fill }}><T size={12} lh={16} w={700} color="sub">⌘K</T></View>
      </Pressable>
      )}
      <Pressable onPress={() => go('Inbox')} accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}
        style={({ hovered }: HoverState) => ({ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? c.fill : c.card, borderWidth: 1.5, borderColor: edge })}>
        <Icon name="bell" size={20} />
        {unread > 0 ? (
          <View testID="bell-badge" style={{ position: 'absolute', top: 2, right: 2, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, borderWidth: 2, borderColor: c.paper, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' }}>
            <T size={11} lh={14} w={700} color="#ffffff">{unread > 99 ? '99+' : String(unread)}</T>
          </View>
        ) : null}
      </Pressable>
      <Pressable onPress={() => go('QuickAdd')} accessibilityRole="button" accessibilityLabel="Quick add"
        style={({ hovered, pressed }: HoverState) => (pro
          ? { height: 46, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ink, opacity: pressed ? 0.8 : hovered ? 0.9 : 1 }
          : { height: 46, paddingHorizontal: 20, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: HERO.pop, borderWidth: 2, borderColor: dark ? 'rgba(246,240,228,0.5)' : INK,
          boxShadow: pressed ? 'none' : `${hovered ? 4 : 3}px ${hovered ? 4 : 3}px 0 ${dark ? 'rgba(0,0,0,0.7)' : INK}`, transform: pressed ? [{ translateX: 2 }, { translateY: 2 }] : [] })}>
        <T size={15} lh={20} w={700} color={pro ? c.onink : INK}>+ Quick add</T>
      </Pressable>
    </View>
  );
}

/** Classic layout: the desktop side menu with the six tabs, then search, notifications and your profile. */
function ClassicNav({ active }: { active?: TabKey }) {
  const { c, dark } = useTheme();
  const unread = useInbox(selectUnread);
  const name = useSettings((s) => s.name);
  const initial = initialOf(name);
  const dots = useTabDots();
  const item = (key: string, label: string, icon: Parameters<typeof Icon>[0]['name'], on: boolean, onPress: () => void, badge?: number | boolean) => (
    <Pressable key={key} onPress={onPress} accessibilityRole={on !== undefined ? 'tab' : 'button'} accessibilityState={{ selected: on }} accessibilityLabel={label}
      style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 16,
        backgroundColor: on ? HERO.pop : hovered || pressed ? c.fill : 'transparent', borderWidth: on ? 1.5 : 0, borderColor: '#17140f' })}>
      <Icon name={icon} size={22} color={on ? '#17140f' : c.ink} sw={on ? 2.1 : 1.7} />
      <T size={16} lh={22} w={on ? 700 : 500} color={on ? '#17140f' : undefined} style={{ flex: 1 }}>{label}</T>
      {typeof badge === 'number' && badge > 0 ? <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' }}><T size={12} lh={16} w={700} color="#ffffff">{badge > 99 ? '99+' : String(badge)}</T></View> : badge === true ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: HERO.pop }} /> : null}
    </Pressable>
  );
  return (
    <View testID="side-nav" accessibilityRole="tablist" style={{ width: 244, paddingTop: 22, paddingBottom: 18, paddingHorizontal: 14, gap: 4, borderRightWidth: 1.5, borderRightColor: dark ? 'rgba(246,240,228,0.12)' : 'rgba(23,20,15,0.12)', backgroundColor: c.paper }}>
      <View style={{ paddingHorizontal: 6, marginBottom: 14 }}><Logo /></View>
      {TABS.map((t) => {
        const dotKey = DOT_OF[t.key];
        return item(t.key, t.label, t.icon, t.key === active, () => (t.key === active ? goTabRoot(t.root) : go(t.root)), Boolean(dotKey && dots?.[dotKey]));
      })}
      <View style={{ flex: 1 }} />
      {item('search', 'Search', 'find', false, () => go('Search'))}
      {item('inbox', 'Notifications', 'bell', false, () => go('Inbox'), unread)}
      <Pressable onPress={flipLayout} accessibilityRole="button" accessibilityLabel="Switch layout"
        style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({ minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: hovered || pressed ? c.fill : 'transparent' })}>
        <Icon name="stuff" size={22} />
        <T size={16} lh={22} w={500} style={{ flex: 1 }}>Switch layout</T>
      </Pressable>
      <Pressable onPress={() => go('Settings')} accessibilityRole="button" accessibilityLabel="Profile and settings"
        style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => ({ minHeight: 52, marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, borderRadius: 16, backgroundColor: hovered || pressed ? c.fill : 'transparent' })}>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: HERO.sky, alignItems: 'center', justifyContent: 'center' }}>
          {initial ? <T w={700} color="#17140f">{initial}</T> : <Icon name="people" size={20} color="#17140f" />}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={15} lh={20} w={600}>{name || 'You'}</T>
          <T size={13} lh={17} color="sub">Settings</T>
        </View>
      </Pressable>
    </View>
  );
}

/* ---------- scroll feel ---------- */

/** What a `Screen` shares with its header and dock: how far the body scrolled, and how hard it is being pushed (0..1). */
type ScrollFeel = { y: SharedValue<number>; pull: SharedValue<number> };
const ScrollCtx = createContext<ScrollFeel | null>(null);
const SCROLL_SPRING = { damping: 14, stiffness: 220, mass: 0.7 } as const;

/* ---------- headers ---------- */

/**
 * Inner screen header. Canvas `head()` with a back link: back link left and
 * one action right in a 44 bar, title 34/40 Gabarito below, optional sub line.
 * Without `back` it is a plain title header (title and `right` on one line).
 */
/**
 * The header stays put while the body scrolls, so a very long title (a whole manifestation script,
 * say) would fill the screen and leave nothing to scroll. Long titles get smaller type and, past a
 * third of the screen, scroll inside the header. Nothing is cut.
 */
function HeaderTitle({ title, size, lh, role }: { title: string; size: number; lh: number; role?: boolean }) {
  const { height } = useWindowDimensions();
  const n = title.length;
  const fit = n > 400 ? 0.5 : n > 200 ? 0.58 : n > 120 ? 0.68 : n > 60 ? 0.8 : 1;
  const text = <T size={Math.round(size * fit)} lh={Math.round(lh * fit)} w={800} title em={-0.02} accessibilityRole={role ? 'header' : undefined}>{title}</T>;
  if (n <= 120) return text;
  return (
    <ScrollView style={{ maxHeight: Math.max(140, height * 0.32), flexGrow: 0 }} nestedScrollEnabled showsVerticalScrollIndicator testID="header-title-scroll">
      {text}
    </ScrollView>
  );
}

export function Header({ title, sub, back, right, onBack }: { title: string; sub?: ReactNode; back?: { label: string; to?: string }; right?: ReactNode; onBack?: () => void }) {
  const wide = useBento();
  const { c, dark } = useTheme();
  if (wide) {
    return (
      <View style={{ paddingBottom: 22, gap: 14 }}>
        {/* Row 1: the way back on the left, search, bell and Quick add on the right. Always one line. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          {back ? (
            <Pressable onPress={onBack ?? (() => goBack(back.to))} accessibilityRole="link" accessibilityLabel={`Back to ${back.label}`}
              style={({ hovered }: HoverState) => ({ minHeight: 46, paddingLeft: 10, paddingRight: 16, borderRadius: 23, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: hovered ? c.fill : c.card, borderWidth: 1.5, borderColor: dark ? 'rgba(246,240,228,0.16)' : 'rgba(23,20,15,0.12)', flexShrink: 1 })}>
              <Icon name="back" size={20} />
              <T w={600} size={15} lh={20}>{back.label}</T>
            </Pressable>
          ) : <View />}
          <TopCluster slim />
        </View>
        {/* Row 2: the title, with this page's own actions beside it. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ minWidth: 0, flexShrink: 1, flexGrow: 1, flexBasis: 280 }}>
            <HeaderTitle title={title} size={36} lh={42} role />
            {sub ? typeof sub === 'string' ? <T size={15} lh={20} color="sub" style={{ marginTop: 4 }}>{sub}</T> : sub : null}
          </View>
          {right ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>{right}</View> : null}
        </View>
      </View>
    );
  }
  const h = (
    <View style={{ minWidth: 0, flexShrink: 1 }}>
      <HeaderTitle title={title} size={38} lh={42} />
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


/** The logo: Flick on its tile, then the word. */
export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Pressable onPress={() => go('Main')} accessibilityRole="button" accessibilityLabel="Betterish home" style={{ height: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <BrandMark size={compact ? 36 : 32} tile />
      {compact ? null : <Wordmark size={26} style={{ marginBottom: 3 }} />}
    </Pressable>
  );
}

/** Search, the bell and the avatar: the right end of a phone header. */
function PhoneKeys({ solid, add }: { /** On a picture: the keys take the card colour, so they read on any sky. */ solid?: boolean; add?: boolean }) {
  const { c } = useTheme();
  const unread = useInbox(selectUnread);
  const initial = initialOf(useSettings((s) => s.name));
  const bg = solid ? c.card : c.fill;
  return (
    <>
      {add ? (
        <Pressable onPress={() => go('QuickAdd')} accessibilityRole="button" accessibilityLabel="Quick add"
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          <Icon name="plus" size={22} />
        </Pressable>
      ) : null}
      <Pressable onPress={() => go('Search')} accessibilityRole="button" accessibilityLabel="Search"
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Icon name="find" size={22} />
      </Pressable>
      <Pressable onPress={() => go('Inbox')} accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Icon name="bell" size={22} />
        {unread > 0 ? (
          <View testID="bell-badge" style={{ position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, borderWidth: 2, borderColor: c.paper, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' }}>
            <T size={11} lh={14} w={700} color="#ffffff" maxFontSizeMultiplier={1.3}>{unread > 99 ? '99+' : String(unread)}</T>
          </View>
        ) : null}
      </Pressable>
      <Pressable onPress={() => go('Settings')} accessibilityRole="button" accessibilityLabel="Profile and settings"
        style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: solid ? c.card : HERO.sky, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        {initial ? <T w={700} color={solid ? c.ink : '#17140f'}>{initial}</T> : <View testID="avatar-glyph"><Icon name="people" size={22} color={solid ? c.ink : '#17140f'} /></View>}
      </Pressable>
    </>
  );
}

/** The header keys for a page that draws its own top: the top bar on a desktop, the phone keys below that, nothing in Classic (its side menu has them). */
export function HeaderKeys({ add }: { /** Phones: a + first. The top bar has its own. */ add?: boolean }) {
  const bento = useBento();
  const wide = useWide();
  return bento ? <TopCluster /> : wide ? null : <PhoneKeys solid add={add} />;
}

/**
 * Header for the five tab roots: logo, optional middle (Today: streak chip and +),
 * search (opens Search), bell with unread count (opens Inbox), avatar (opens Settings). Then the title row.
 */
export function TabHeader({ title, sub, mid, right }: { title: string; sub?: ReactNode; mid?: ReactNode; right?: ReactNode }) {
  const { c } = useTheme();
  // Same count as the `inbox.unread` stat.
  const unread = useInbox(selectUnread);
  const name = useSettings((s) => s.name);
  const initial = initialOf(name);
  const win = useWindowDimensions();
  // Width as text sees it: a large system font makes the row tighter the same way a narrow screen does.
  const roomy = win.width / Math.max(1, win.fontScale);
  const feel = useContext(ScrollCtx);
  const reduce = useReducedMotion();
  const shrink = useSharedValue(0);
  const wide = useBento();
  const classic = useWide();
  // The large title shrinks a little as the body scrolls (to 86 percent over the first 80 px).
  const title_ = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.14 * Math.min(1, Math.max(0, (feel && !reduce ? feel.y.value : shrink.value) / 80)) }] }));
  if (wide) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingBottom: 22 }}>
        <View style={{ minWidth: 0, flexShrink: 1 }}>
          <T size={14} lh={20} w={600} color="sub">{typeof sub === 'string' ? sub : formatDay(dayKey(), 'long')}</T>
          <T size={44} lh={48} w={800} title em={-0.02} accessibilityRole="header" style={{ marginTop: 2 }}>{title}</T>
          {sub && typeof sub !== 'string' ? sub : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>{mid}{right}<TopCluster /></View>
      </View>
    );
  }
  // The title row comes first in the tree so screen readers read the page name before the bell and
  // avatar (START-TabHeader-11). `column-reverse` keeps the artboard's visual order.
  return (
    <View style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'column-reverse' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Animated.View style={[{ minWidth: 0, flexShrink: 1, transformOrigin: 'left center' }, title_]}>
          <SandText size={38} lh={40} w={800} em={-0.02} accessibilityRole="header">{title}</SandText>
          {sub ? typeof sub === 'string' ? <T size={15} lh={20} color="sub">{sub}</T> : sub : null}
        </Animated.View>
        {right}
      </View>
      {classic ? (mid ? <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginBottom: 6 }}>{mid}</View> : <View style={{ height: 12 }} />) : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        {/* Today adds a streak chip and + to this row. With them, the word would slide under the
            buttons on a narrow or large-font phone, so the mark stands alone there, and on the very
            tightest screens it steps aside: the big title below already says where you are. */}
        {mid && roomy < 372 ? null : <Logo compact={!!mid && roomy < 470} />}
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>{mid}</View>
        <PhoneKeys />
      </View>}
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
// -1 until a dock has shown: the first one has nowhere to slide from, so its highlight starts in place.
let lastIndex = -1;
export function lastDockIndex(): number {
  return Math.max(0, lastIndex);
}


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
  const lead = useSharedValue(lastIndex < 0 ? index : lastIndex);
  const tail = useSharedValue(lastIndex < 0 ? index : lastIndex);
  const feel = useContext(ScrollCtx);
  const idle = useSharedValue(0);
  // A subtle stretch while the body is pushed past its end or flung fast: a touch wider, a touch flatter.
  const stretch = useAnimatedStyle(() => {
    const p = reduce ? 0 : (feel ? feel.pull.value : idle.value);
    return { transform: [{ scaleX: 1 + 0.03 * p }, { scaleY: 1 - 0.05 * p }] };
  });

  const slide = useCallback(() => {
    const from = lastIndex;
    lastIndex = index;
    if (reduce || from === index || from < 0) {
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
      <Animated.View testID="dock-stretch" style={[{ width: '100%', maxWidth: 520 }, stretch]}>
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
                haptic.tap();
                // The tab you are in takes you back to its root page; another tab opens its root.
                if (i === index) goTabRoot(t.root);
                else go(t.root);
              }} />
          );
        })}
      </View>
      </Animated.View>
    </View>
  );
}

/* ---------- screen ---------- */

/** Bottom right corner for the floating button. Gone while the keyboard is up. */
function FabSlot({ bottom, children }: { bottom: number; children: ReactNode }) {
  if (useKeyboardOpen()) return null;
  return <View pointerEvents="box-none" style={{ position: 'absolute', right: 18, bottom }}>{children}</View>;
}

/**
 * One screen. `header` sits above a scrolling body with the canvas `body()`
 * padding (4 16 12) and gap. Pass `tab` to show the floating tab bar, as the
 * artboards do; the body then ends with 112 of space so nothing hides under it.
 * Pass `scroll={false}` for screens that lay themselves out (players, lock screens).
 * Pass `fab={false}` on a form: the floating button would sit on its switches and values.
 */
export function Screen({ header, top, children, gap = 16, tab, scroll = true, bg, style, footer, fab = true }: { header?: ReactNode; /** Replaces the header with a picture that fills the page edge to edge and scrolls with it. `tint` colours the strip behind the phone's clock. */ top?: { node: ReactNode; tint: string }; children: ReactNode; gap?: number; tab?: TabKey; scroll?: boolean; bg?: string; style?: StyleProp<ViewStyle>; footer?: ReactNode; fab?: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Every page with the dock carries one floating button (Flick), above it. A page with its own bottom bar does not. The body ends lower so it never covers the last row.
  const root = isValidElement(header) && header.type === TabHeader;
  const Fab = tab && !footer && fab ? rootFab() : null;
  const pad = { paddingTop: 4, paddingHorizontal: 16, paddingBottom: (tab ? (Fab ? 180 : 112) : 12) + insets.bottom, gap };
  const y = useSharedValue(0);
  const pull = useSharedValue(0);
  const last = useRef(0);
  const feel = useRef<ScrollFeel>({ y, pull }).current;
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const at = contentOffset.y;
    const over = Math.max(-at, at - (contentSize.height - layoutMeasurement.height), 0);
    y.value = at;
    pull.value = Math.min(1, Math.max(over / 60, Math.abs(at - last.current) / 60));
    last.current = at;
  };
  const rest = () => { pull.value = withSpring(0, SCROLL_SPRING); };
  const wide = useBento();
  const classic = useWide();
  const mid = { width: '100%' as const, maxWidth: 720, alignSelf: 'center' as const };
  const bp = useBreakpoint();
  const layout = useLayoutTheme();
  const tablet = bp === 'tablet' && layout === 'bento';
  if (classic && !wide) {
    // Classic: the text side menu and a centred 760 column.
    const col = { width: '100%' as const, maxWidth: COLUMN, alignSelf: 'center' as const };
    return (
      <ScrollCtx.Provider value={feel}>
      <View testID="web-shell" style={{ flex: 1, flexDirection: 'row', backgroundColor: bg ?? c.paper }}>
        <ClassicNav active={tab} />
        <View style={{ flex: 1, minWidth: 0 }}>
          {bg ? null : <WebLife />}
          {top ? null : <View testID="page-head" style={[col, { paddingHorizontal: 12 }]}>{header}</View>}
          {scroll ? (
            <ScrollView testID="page-scroll" style={{ flex: 1 }} contentContainerStyle={top ? undefined : [pad, { paddingHorizontal: 28, paddingBottom: Fab ? 108 : 48 }, col, style]} keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16} onScroll={onScroll}>
              {top ? <>{top.node}<View style={[pad, { paddingTop: 18, paddingHorizontal: 28, paddingBottom: Fab ? 108 : 48 }, col, style]}>{children}</View></> : children}
            </ScrollView>
          ) : (
            <View style={[{ flex: 1 }, pad, { paddingHorizontal: 28 }, col, style]}>{children}</View>
          )}
          {footer ? <View style={col}>{footer}</View> : null}
          {Fab ? <FabSlot bottom={24}><Fab /></FabSlot> : null}
        </View>
      </View>
      </ScrollCtx.Provider>
    );
  }
  if (wide) {
    // Desktop browser: the icon rail on the left; tab roots (a TabHeader) get a 1240 column, every inner screen 860.
    const col = { width: '100%' as const, maxWidth: root || top ? 1240 : 860, alignSelf: 'center' as const };
    const side = { paddingHorizontal: bp === 'wide' ? 40 : 24 };
    return (
      <ScrollCtx.Provider value={feel}>
      <View testID="web-shell" style={{ flex: 1, flexDirection: 'row', backgroundColor: bg ?? c.paper }}>
        <SideNav active={tab} />
        <View style={{ flex: 1, minWidth: 0 }}>
          {bg ? null : <WebLife />}
          {top ? null : <View testID="page-head" style={[col, side, { paddingTop: 28 }]}>{header}</View>}
          {scroll ? (
            <ScrollView testID="page-scroll" style={{ flex: 1 }} contentContainerStyle={top ? undefined : [pad, side, { paddingTop: 0, paddingBottom: Fab ? 108 : 48 }, col, style]} keyboardShouldPersistTaps="handled"
              scrollEventThrottle={16} onScroll={onScroll}>
              {top ? <>{top.node}<View style={[pad, side, { paddingTop: 18, paddingBottom: Fab ? 108 : 48 }, col, style]}>{children}</View></> : children}
            </ScrollView>
          ) : (
            <View style={[{ flex: 1 }, pad, side, { paddingTop: 0 }, col, style]}>{children}</View>
          )}
          {footer ? <View style={[col, side]}>{footer}</View> : null}
          {Fab ? <FabSlot bottom={24}><Fab /></FabSlot> : null}
        </View>
      </View>
    </ScrollCtx.Provider>
    );
  }
  return (
    <ScrollCtx.Provider value={feel}>
    <KeyboardAvoidingView behavior={keyboardBehavior()} style={{ flex: 1, backgroundColor: bg ?? c.paper, paddingTop: top ? 0 : insets.top }}>
      {bg ? null : <Backdrop />}
      {top ? null : tablet ? <View style={mid}>{header}</View> : header}
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={top ? undefined : [pad, tablet && mid, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          scrollEventThrottle={16} onScroll={onScroll} onScrollEndDrag={rest} onMomentumScrollEnd={rest}>
          {top ? <>{top.node}<View style={[pad, { paddingTop: 18 }, tablet && mid, style]}>{children}</View></> : children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad, tablet && mid, style]}>{children}</View>
      )}
      {top && insets.top > 0 ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top, backgroundColor: top.tint }} /> : null}
      {tablet && footer ? <View style={mid}>{footer}</View> : footer}
      {tab ? <TabBar active={tab} /> : null}
      {Fab ? <FabSlot bottom={104 + Math.max(0, insets.bottom - 8)}><Fab /></FabSlot> : null}
    </KeyboardAvoidingView>
    </ScrollCtx.Provider>
  );
}
