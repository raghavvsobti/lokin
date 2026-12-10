import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { back as goBack, go, TABS, type TabKey } from '@/lib/routes';
import { initialOf } from '@/lib/format';
import { selectUnread, useInbox } from '@/lib/inbox';
import { useSettings } from '@/lib/settings';
import * as stats from '@/lib/stats';
import { BADGE, HERO, useTheme } from '@/theme';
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
      <T size={38} lh={40} w={800} title em={-0.02}>{title}</T>
      {sub ? typeof sub === 'string' ? <T size={15} lh={20} color="sub">{sub}</T> : sub : null}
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

const LOGO = '<svg width="30" height="30" viewBox="0 0 30 30"><rect width="30" height="30" rx="10" fill="#c6ff3d"/><path d="M10.5 13.5v-2.3a4.5 4.5 0 019 0v2.3" fill="none" stroke="#1d1d1f" stroke-width="2.4" stroke-linecap="round"/><rect x="8" y="13" width="14" height="10" rx="3.5" fill="#1d1d1f"/><circle cx="15" cy="18" r="1.7" fill="#c6ff3d"/></svg>';

/** The lokin wordmark: lime square with a padlock, then "lokin" in Gabarito 800. */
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
          <T size={38} lh={40} w={800} title em={-0.02} accessibilityRole="header">{title}</T>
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
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: HERO.lav, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
          {initial ? <T w={700} color="#1d1d1f">{initial}</T> : <View testID="avatar-glyph"><Icon name="people" size={22} color="#1d1d1f" /></View>}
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

/** Floating pill tab bar: 14 from the sides, 20 from the bottom, radius 32, at most 520 wide. Active tab gets a lime pill. */
export function TabBar({ active }: { active: TabKey }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const dots = useTabDots();
  const keyboard = useKeyboardOpen();
  if (keyboard) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: 20 + Math.max(0, insets.bottom - 12), alignItems: 'center' }}>
      <View testID="tabbar" accessibilityRole="tablist" style={{ width: '100%', maxWidth: 520, flexDirection: 'row', padding: 4, borderRadius: 32, backgroundColor: c.bar, borderWidth: 1, borderColor: c.line, shadowColor: '#140a32', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 12 }, elevation: 10 }}>
        {TABS.map((t, i) => {
          const on = t.key === active;
          const dotKey = DOT_OF[t.key];
          const dot = Boolean(dotKey && dots?.[dotKey]);
          return (
            <Pressable key={t.key} onPress={() => go(t.root)} accessibilityRole="tab" accessibilityState={{ selected: on }} aria-selected={on}
              accessibilityLabel={`${t.label}, tab ${i + 1} of ${TABS.length}${dot ? ', has updates' : ''}`}
              style={({ pressed }) => ({ flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3, opacity: pressed ? 0.7 : 1 })}>
              <View style={on ? { backgroundColor: HERO.lime, borderRadius: 15, paddingVertical: 2, paddingHorizontal: 13 } : undefined}>
                <Icon name={t.icon} size={25} color={on ? '#1d1d1f' : c.sub} sw={on ? 2 : 1.6} />
                {dot ? <View style={{ position: 'absolute', top: 0, right: on ? 6 : -4, width: 8, height: 8, borderRadius: 4, backgroundColor: BADGE }} /> : null}
              </View>
              <T size={12} lh={15} w={on ? 600 : 500} color={on ? 'ink' : 'sub'} maxFontSizeMultiplier={1.3}>{t.label}</T>
            </Pressable>
          );
        })}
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
    <View style={{ flex: 1, backgroundColor: bg ?? c.paper, paddingTop: insets.top }}>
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
    </View>
  );
}
