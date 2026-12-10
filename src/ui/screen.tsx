import { type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { back as goBack, go, TABS, type TabKey } from '@/lib/routes';
import { useInbox } from '@/lib/inbox';
import { useSettings } from '@/lib/settings';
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
  const unread = useInbox((s) => s.items.filter((i) => !i.read).length);
  const name = useSettings((s) => s.name);
  return (
    <View style={{ paddingTop: 8, paddingHorizontal: 20, paddingBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <Logo />
        <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }}>{mid}</View>
        <Pressable onPress={() => go('Inbox')} accessibilityRole="button" accessibilityLabel={`Notifications, ${unread} new`}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bell" size={22} />
          {unread > 0 ? (
            <View style={{ position: 'absolute', top: 6, right: 6, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: 9, borderWidth: 2, borderColor: c.paper, backgroundColor: BADGE, alignItems: 'center', justifyContent: 'center' }}>
              <T size={11} lh={14} w={700} color="#ffffff">{String(unread)}</T>
            </View>
          ) : null}
        </Pressable>
        <Pressable onPress={() => go('Settings')} accessibilityRole="button" accessibilityLabel="Profile and settings"
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: HERO.lav, alignItems: 'center', justifyContent: 'center' }}>
          <T w={700} color="#1d1d1f">{name.slice(0, 1).toUpperCase()}</T>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ minWidth: 0, flexShrink: 1 }}>
          <T size={38} lh={40} w={800} title em={-0.02}>{title}</T>
          {sub ? typeof sub === 'string' ? <T size={15} lh={20} color="sub">{sub}</T> : sub : null}
        </View>
        {right}
      </View>
    </View>
  );
}

/* ---------- floating tab bar ---------- */

/** Floating pill tab bar: 14 from the sides, 20 from the bottom, radius 32. Active tab gets a lime pill. */
export function TabBar({ active }: { active: TabKey }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: 20 + Math.max(0, insets.bottom - 12) }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', padding: 4, borderRadius: 32, backgroundColor: c.bar, borderWidth: 1, borderColor: c.line, shadowColor: '#140a32', shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 12 }, elevation: 10 }}>
        {TABS.map((t) => {
          const on = t.key === active;
          return (
            <Pressable key={t.key} onPress={() => go(t.root)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
              style={{ flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
              <View style={on ? { backgroundColor: HERO.lime, borderRadius: 15, paddingVertical: 2, paddingHorizontal: 13 } : undefined}>
                <Icon name={t.icon} size={25} color={on ? '#1d1d1f' : c.sub} sw={on ? 2 : 1.6} />
              </View>
              <T size={11} lh={14} w={on ? 600 : 500} color={on ? 'ink' : 'sub'}>{t.label}</T>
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
