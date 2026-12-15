import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { useShowing } from '@/features/security/focused';
import { useSecureScreen } from '@/features/security/secureScreen';
import { haptic } from '@/lib/haptics';
import { atMin, dayKey, now, addDays, type Ms, type Min } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Header, Icon, Pills, Screen, Sheet, T, TimeField, toast } from '@/ui';
import { goalMessage, GOAL_LINE, GOAL_NAME, freezeLine, cutRoom, quitRun, entriesOf, weekBars, type Bar } from './logic';
import { iconPath } from './icons';
import { GOALS, LIMIT_MAX, LIMIT_MIN, usePrivate, type GoalKind, type Tracker } from './store';
import { lockPrivate, unlockPrivate, usePrivateLock, watchPrivate } from './lock';

/** `showing` comes from the screen's frame: this card is made new when the lock closes, which can happen while the screen is covered. */
function Locked({ showing }: { showing: boolean }) {
  const { open, asking, needsScreenLock } = usePrivateLock();
  const web = Platform.OS === 'web';
  const asked = useRef(false);
  useEffect(() => {
    // Opening the screen, or coming back to it, asks at once on the phone. Web waits for the tap.
    if (!showing) { asked.current = false; return; }
    if (web || asked.current || open) return;
    asked.current = true;
    void unlockPrivate();
  }, [web, open, showing]);
  return (
    <Card style={{ alignItems: 'center', gap: 10 }} pad={20}>
      <Icon name="lock" size={40} />
      <T w={600} center>{web ? 'This is hidden' : 'This is locked'}</T>
      <T size={15} lh={20} color="sub" center>{web ? 'Tap Show to open it.' : 'Open it with your phone lock.'}</T>
      {needsScreenLock ? <T size={15} lh={20} color="danger" center accessibilityLiveRegion="polite">Set a screen lock in your phone settings to open this.</T> : null}
      <Btn label={web ? 'Show' : 'Unlock'} onPress={() => void unlockPrivate()} disabled={asking} style={{ alignSelf: 'stretch' }} />
      {needsScreenLock ? <Btn label="Open settings" kind="s" onPress={() => void Linking.openSettings()} style={{ alignSelf: 'stretch' }} /> : null}
    </Card>
  );
}

/**
 * Every Private log screen wears this. Until the phone has unlocked it, the children are not even rendered,
 * so nothing from the log can reach the screen, the reader or the recents list.
 */
export function PrivateFrame({ title, sub, back, right, children, gap = 12 }: { title: string; sub?: string; back: { label: string; to: string }; right?: ReactNode; children: ReactNode; gap?: number }) {
  const open = usePrivateLock((s) => s.open);
  // The lock and the screenshot block follow focus, not mount: the stack keeps this screen mounted under the next
  // one, so a screen that is covered counts as gone. Each mount has its own key, so two screens never release each other's flag.
  const showing = useShowing();
  useEffect(() => (showing ? watchPrivate() : undefined), [showing]);
  useSecureScreen(`private:${useId()}`);
  return (
    <Screen tab="health" gap={gap} header={open ? <Header title={title} sub={sub} back={back} right={right} /> : <Header title="Private log" back={{ label: 'Glow', to: 'Health' }} />}>
      {open ? children : <Locked showing={showing} />}
    </Screen>
  );
}

/** Lock from outside (tests, sign out). */
export { lockPrivate };

/* ---------- logging ---------- */

let lastTap = { id: '', at: 0 };
/** Until when a "Logged for" toast could still be on screen. */
let loggedUntil = 0;

// The toast names the tracker. When the lock closes, a neutral line takes its place (the toast host has no dismiss).
usePrivateLock.subscribe((s, prev) => {
  if (prev.open && !s.open && loggedUntil > now()) {
    loggedUntil = 0;
    toast('Locked', { ms: 1200 });
  }
});

/** One tap, one entry, with an Undo toast. A second tap within 0.8 s is the same tap. */
export function logNow(t: Pick<Tracker, 'id' | 'name'>, at: Ms = now()): void {
  const t0 = now();
  if (lastTap.id === t.id && t0 - lastTap.at < 800) return;
  lastTap = { id: t.id, at: t0 };
  haptic.tap();
  const e = usePrivate.getState().add(t.id, at);
  loggedUntil = t0 + LOGGED_TOAST_MS;
  toast(`Logged for ${t.name}`, { ms: LOGGED_TOAST_MS, action: { label: 'Undo', onPress: () => usePrivate.getState().remove(e.id) } });
}

const LOGGED_TOAST_MS = 5000;

/** Test helper. */
export const resetLogTap = (): void => { lastTap = { id: '', at: 0 }; loggedUntil = 0; };

/** The sheet for a past time: today or yesterday, and a time that has already happened. */
export function EarlierSheet({ open, tracker, onClose }: { open: boolean; tracker: Pick<Tracker, 'id' | 'name'>; onClose: () => void }) {
  const [day, setDay] = useState<'Today' | 'Yesterday'>('Today');
  const [min, setMin] = useState<Min | null>(null);
  const today = dayKey();
  const at = min === null ? null : atMin(day === 'Today' ? today : addDays(today, -1), min);
  const future = at !== null && at > now();
  return (
    <Sheet open={open} onClose={onClose} title="Log an earlier time">
      <View style={{ gap: 12 }}>
        <Pills options={['Today', 'Yesterday'] as const} value={day} onChange={setDay} />
        <TimeField label="Time" value={min} onChange={setMin} />
        {future ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite">That time has not happened yet.</T> : null}
        <Btn label="Log it" disabled={at === null || future} onPress={() => { if (at !== null) { logNow(tracker, at); setMin(null); setDay('Today'); onClose(); } }} />
      </View>
    </Sheet>
  );
}

/* ---------- pieces ---------- */

/** A tracker's icon on a soft tile. */
export function TrackerIcon({ icon, size = 44 }: { icon: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: '#dfeefa', alignItems: 'center', justifyContent: 'center' }}>
      <Icon d={iconPath(icon)} size={Math.round(size * 0.55)} color="#1d1d1f" />
    </View>
  );
}

/** The one line a card and the goal card say about a tracker. */
export function trackerLine(t: Tracker, all: Parameters<typeof entriesOf>[0], today: string): string {
  const mine = entriesOf(all, t.id);
  return goalMessage(t.goal, quitRun(t, mine, today), cutRoom(mine, t.weeklyLimit, today));
}

export function Bars({ bars }: { bars: Bar[] }) {
  const { c } = useTheme();
  const max = Math.max(1, ...bars.map((b) => b.count));
  return (
    <View style={{ height: 130, flexDirection: 'row', alignItems: 'flex-end', gap: 8 }} accessible accessibilityLabel={`Last 4 weeks: ${bars.map((b) => `${b.label}, ${b.count}`).join('. ')}`}>
      {bars.map((b, i) => (
        <View key={b.from} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <T size={13} lh={17} color="sub">{String(b.count)}</T>
          <View style={{ width: '100%', maxWidth: 44, height: Math.max(4, Math.round((b.count * 70) / max)), borderRadius: 8, backgroundColor: i === bars.length - 1 ? c.ink : '#8bb6dd' }} />
          <T size={12} lh={15} color="sub" center>{b.label}</T>
        </View>
      ))}
    </View>
  );
}

export const barsOf = (t: Tracker, all: Parameters<typeof entriesOf>[0], today: string): Bar[] => weekBars(entriesOf(all, t.id), today);

/** The three goals as radio rows. */
export function GoalPicker({ value, onChange }: { value: GoalKind; onChange: (g: GoalKind) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }} accessibilityRole="radiogroup">
      {GOALS.map((g) => {
        const on = g === value;
        return (
          <Pressable key={g} onPress={() => { if (!on) { haptic.select(); onChange(g); } }} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={GOAL_NAME[g]}
            style={{ minHeight: 56, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.fill : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T w={600}>{GOAL_NAME[g]}</T>
              <T size={14} lh={19} color="sub">{GOAL_LINE[g]}</T>
            </View>
            {on ? <Icon name="check" size={22} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function LimitStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const { c } = useTheme();
  const btn = { width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 56 }}>
      <T>Limit a week</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable onPress={() => onChange(Math.max(LIMIT_MIN, value - 1))} accessibilityRole="button" accessibilityLabel="Lower limit" style={btn}><T size={22}>−</T></Pressable>
        <T w={600} center style={{ minWidth: 70 }}>{String(value)}</T>
        <Pressable onPress={() => onChange(Math.min(LIMIT_MAX, value + 1))} accessibilityRole="button" accessibilityLabel="Raise limit" style={btn}><T size={22}>+</T></Pressable>
      </View>
    </View>
  );
}

export { freezeLine };
