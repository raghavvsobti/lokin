/** Small building blocks shared by the Stash screens (wardrobe, lists, vault). */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Animated, BackHandler, Linking, PanResponder, Platform, Pressable, Share, View, type StyleProp, type ViewStyle } from 'react-native';

import { Pop, Strike } from '@/features/fx/Strike';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme';
import { Btn, Card, Check, ConfirmSheet, Field, Icon, Sheet, T, toast, type IconName } from '@/ui';
import { rowMain, rowWrap } from '@/features/fx/rowfit';

/* ---------- device helpers ---------- */

/** A light tap. */
export const tick = (): void => haptic.tap();

/** Explain that the camera is off and offer the phone's settings. Never asks twice for a permission that cannot be asked again. */
export function cameraOff(): void {
  const body = 'Allow camera access for lokin in your phone settings.';
  if (Platform.OS === 'web') {
    globalThis.alert?.(`Camera is off\n${body}`);
    return;
  }
  Alert.alert('Camera is off', body, [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => void Linking.openSettings() }]);
}

/** The words for a photo that could not be stored. */
export const photoProblem = (reason: string): string =>
  reason === 'no-space' ? 'Not enough space. Free some and try again.' : reason === 'too-big' ? 'That photo is too big.' : reason === 'unsupported' ? 'That file is not a photo.' : "Couldn't save the photo. Try again.";

/** System share sheet with plain text. */
export async function shareText(title: string, message: string): Promise<boolean> {
  try {
    await Share.share({ title, message });
    return true;
  } catch {
    toast('Sharing is not available here.');
    return false;
  }
}

/** Open a web link. A failure shows the shared toast of F14. */
export async function openLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    toast('No connection, or no app to open this.');
  }
}

/* ---------- rows ---------- */

const rowStyle = (first: boolean, line: string): ViewStyle => ({ ...rowWrap, minHeight: 50, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: line });

/**
 * A settings-like row inside a `RowsCard`: title left, grey value right.
 * Tap runs `onPress` (open a picker or sheet). `chevron` adds the arrow.
 */
export function ValueRow({ title, value, onPress, icon, first, chevron, bold, children, hint }: { title: string; value?: string; onPress?: () => void; icon?: IconName; first?: boolean; chevron?: boolean; bold?: boolean; children?: ReactNode; hint?: string }) {
  const { c } = useTheme();
  const inner = (
    <>
      {icon ? <Icon name={icon} size={22} /> : null}
      <View style={rowMain}><T lh={22}>{title}</T></View>
      {children ? (
        <>
          {children}
          {chevron ? <Icon name="go" size={18} color="sub" /> : null}
        </>
      ) : value || chevron ? (
        <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {value ? <View style={{ flexShrink: 1 }}><T size={15} lh={20} w={bold ? 600 : 400} color={bold ? 'ink' : 'sub'} style={{ textAlign: 'right' }}>{value}</T></View> : null}
          {chevron ? <Icon name="go" size={18} color="sub" /> : null}
        </View>
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={value ? `${title}, ${value}` : title} accessibilityHint={hint} style={({ pressed }) => [rowStyle(!!first, c.line), pressed && { opacity: 0.6 }]}>{inner}</Pressable>
  ) : (
    <View style={rowStyle(!!first, c.line)} accessible accessibilityLabel={value ? `${title}, ${value}` : title}>{inner}</View>
  );
}

/** Row with an inline text input on the right (Brand, Note, Link). */
export function InputRow({ title, value, onChangeText, placeholder, first, maxLength }: { title: string; value: string; onChangeText: (s: string) => void; placeholder: string; first?: boolean; maxLength?: number }) {
  return (
    <ValueRow title={title} first={first}>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={15} lh={20} maxLength={maxLength} accessibilityLabel={title}
        style={{ flexGrow: 1, flexBasis: 120, minHeight: 44, textAlign: 'right', paddingVertical: 12, marginVertical: -4 }} />
    </ValueRow>
  );
}

/** Card for rows: canvas `group()` padding 2 16. */
export function RowsCard({ children }: { children: ReactNode }) {
  return <Card padH={16} padV={2}>{children}</Card>;
}

/** A row with a real switch. */
export function SwitchRow({ title, sub, on, onChange, first }: { title: string; sub?: string; on: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => onChange(!on)} accessibilityRole="switch" accessibilityLabel={title} accessibilityState={{ checked: on }} style={[rowStyle(!!first, c.line), { minHeight: 58 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>{title}</T>
        {sub ? <T size={14} lh={19} color="sub">{sub}</T> : null}
      </View>
      <View style={{ width: 50, height: 30, padding: 2, borderRadius: 15, backgroundColor: on ? c.tint : c.sub, flexDirection: 'row', justifyContent: on ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#ffffff' }} />
      </View>
    </Pressable>
  );
}

/* ---------- inputs ---------- */

/** Card with a label over a big text input. Canvas `namec()`. An error line shows under it. */
export function NameField({ label, value, onChangeText, placeholder, size = 22, lh = 32, lines = 1, error, maxLength, focusNonce = 0, hint }: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; size?: number; lh?: number; lines?: number; error?: string | null; maxLength?: number; focusNonce?: number; hint?: string }) {
  return (
    <Card padH={20} padV={16}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field key={focusNonce} autoFocus={focusNonce > 0} value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={lh} multiline maxLength={maxLength} accessibilityLabel={label} accessibilityHint={error ?? hint} style={{ minHeight: lh * lines }} />
      {maxLength && value.length >= maxLength - 10 ? <T size={13} lh={18} color="sub">{value.length} of {maxLength}</T> : null}
      {error ? <T size={14} lh={19} color="danger" accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ marginTop: 6 }}>{error}</T> : null}
      {hint && !error ? <T size={14} lh={19} color="sub" style={{ marginTop: 6 }}>{hint}</T> : null}
    </Card>
  );
}

/** Minus, number, plus. Long press repeats. Never goes outside `min` and `max`. */
export function Stepper({ value, onChange, min = 1, max = 99, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  const { c } = useTheme();
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const latest = useRef(value);
  latest.current = value;
  const step = useCallback((d: number) => {
    const next = Math.min(max, Math.max(min, latest.current + d));
    if (next !== latest.current) {
      latest.current = next;
      onChange(next);
    }
  }, [max, min, onChange]);
  const stop = () => {
    clearInterval(timer.current);
    timer.current = undefined;
  };
  useEffect(() => stop, []);
  const btn = (d: number, name: string, disabled: boolean) => (
    <Pressable onPress={() => step(d)} onLongPress={() => { stop(); timer.current = setInterval(() => step(d), 120); }} onPressOut={stop} disabled={disabled} accessibilityRole="button" accessibilityLabel={`${name} ${label}`} accessibilityState={{ disabled }}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}>
      <Icon d={d < 0 ? '<path d="M5 12h14"/>' : '<path d="M12 5v14M5 12h14"/>'} size={20} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {btn(-1, 'Fewer', value <= min)}
      <T w={600} center style={{ minWidth: 32 }} accessibilityLabel={`${label} ${value}`}>{String(value)}</T>
      {btn(1, 'More', value >= max)}
    </View>
  );
}

/* ---------- sheets ---------- */

/** A sheet of single choices. */
export function OptionSheet<V extends string>({ open, title, options, value, onPick, onClose, extra }: { open: boolean; title: string; options: readonly { value: V; label: string }[]; value: V | null; onPick: (v: V) => void; onClose: () => void; extra?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ maxHeight: 360 }}>
        {extra}
        {options.map((o) => (
          <Pressable key={o.value} onPress={() => { onPick(o.value); onClose(); }} accessibilityRole="radio" accessibilityState={{ selected: o.value === value }} accessibilityLabel={o.label}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}><T w={o.value === value ? 600 : 400}>{o.label}</T></View>
            {o.value === value ? <Icon name="check" size={20} color={c.tint} /> : null}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

/**
 * Ask before leaving a form that has changes. `leave` is what Back or Cancel runs; the sheet calls it on Discard.
 * Android back goes through the same question.
 */
export function useDiscard(dirty: boolean, title: string, leave: () => void): { ask: () => void; node: ReactNode } {
  const [open, setOpen] = useState(false);
  const ask = useCallback(() => (dirty ? setOpen(true) : leave()), [dirty, leave]);
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!dirty) return false;
      setOpen(true);
      return true;
    });
    return () => sub.remove();
  }, [dirty]);
  const node = <ConfirmSheet open={open} title={title} confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={() => { setOpen(false); leave(); }} onCancel={() => setOpen(false)} />;
  return { ask, node };
}

/* ---------- checks and swipes ---------- */

export type CheckRow = {
  key: string;
  title: string;
  sub?: string;
  extra?: string;
  on: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  /** Body tap, when the checkbox and the body do different things. */
  onBody?: () => void;
  /** Swipe left or the accessibility action `delete`. */
  onDelete?: () => void;
  label?: string;
  /** Replaces the checkbox, for example a "Move to shopping" button. */
  lead?: ReactNode;
  /** A text button on the right, its own 44 target (for example Link). */
  action?: { label: string; onPress: () => void };
};

const DELETE_W = 88;

/** A row that slides left to show Delete. The accessibility action `delete` does the same. */
export function SwipeRow({ onDelete, children, label, actionLabel = 'Delete' }: { onDelete?: () => void; children: ReactNode; label: string; actionLabel?: string }) {
  const { c } = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  const open = useRef(false);
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderMove: (_e, g) => x.setValue(Math.max(-DELETE_W, Math.min(0, (open.current ? -DELETE_W : 0) + g.dx))),
      onPanResponderRelease: (_e, g) => {
        const show = (open.current ? -DELETE_W : 0) + g.dx < -DELETE_W / 2;
        open.current = show;
        Animated.timing(x, { toValue: show ? -DELETE_W : 0, duration: 140, useNativeDriver: false }).start();
      },
    }),
  ).current;
  if (!onDelete) return <>{children}</>;
  return (
    <View accessible={false} accessibilityActions={[{ name: 'delete', label: `${actionLabel} ${label}` }]} onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}>
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: DELETE_W, justifyContent: 'center' }}>
        <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel={`${actionLabel} ${label}`} style={{ flex: 1, minHeight: 44, backgroundColor: c.danger, alignItems: 'center', justifyContent: 'center' }}>
          <T w={600} color={c.ondanger ?? '#ffffff'}>{actionLabel}</T>
        </Pressable>
      </View>
      <Animated.View {...pan.panHandlers} accessibilityRole="none" style={{ transform: [{ translateX: x }], backgroundColor: c.card }}>{children}</Animated.View>
    </View>
  );
}

/** Canvas `checks()` with a body tap, long press and swipe to delete. */
export function CheckList({ rows, minH = 52 }: { rows: CheckRow[]; minH?: number }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2} style={{ overflow: 'hidden' }}>
      {rows.map((r, i) => (
        <SwipeRow key={r.key} onDelete={r.onDelete} label={r.title}>
          <View style={{ minHeight: minH, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            {r.lead ?? (
              <Pressable onPress={r.onPress} accessibilityRole="checkbox" accessibilityLabel={r.label ?? r.title} accessibilityState={{ checked: r.on }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Pop on={r.on}><Check on={r.on} /></Pop>
              </Pressable>
            )}
            <Pressable onPress={r.onBody ?? r.onPress} onLongPress={r.onLongPress} accessibilityRole="button" accessibilityLabel={`${r.title}${r.sub ? `, ${r.sub}` : ''}`} style={{ flex: 1, minHeight: minH, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Strike on={r.on}>{(wrapped) => <T lh={22} style={r.on && wrapped ? { textDecorationLine: 'line-through' } : undefined}>{r.title}</T>}</Strike>
                {r.sub ? <T size={14} lh={19} color="sub">{r.sub}</T> : null}
              </View>
              {r.extra ? <T size={15} color="sub">{r.extra}</T> : null}
            </Pressable>
            {r.action ? (
              <Pressable onPress={r.action.onPress} accessibilityRole="button" accessibilityLabel={r.action.label} style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}>
                <T size={15} w={600} color="tint">{r.action.label}</T>
              </Pressable>
            ) : null}
          </View>
        </SwipeRow>
      ))}
    </Card>
  );
}

/* ---------- photo tiles ---------- */

/**
 * Square selectable tile with the canvas check badge (26 round, tint fill)
 * and a 3px tint ring when picked.
 */
export function PickTile({ on, onPress, label, bg, children, style, order, of }: { on: boolean; onPress: () => void; label: string; bg: string; children: ReactNode; style?: StyleProp<ViewStyle>; order?: number; of?: number }) {
  const { c, dark } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityLabel={on && order ? `${label}, selected, ${order} of ${of ?? 4}` : label} accessibilityState={{ checked: on }}
      style={[{ aspectRatio: 1, borderRadius: 16, backgroundColor: bg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, style]}>
      {children}
      {on ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 16, borderWidth: 3, borderColor: c.tint }} /> : null}
      {on ? (
        <View style={{ position: 'absolute', right: 6, top: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={18} color={dark ? '#17140f' : '#ffffff'} sw={2.4} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** Two buttons side by side, as the canvas draws them (flex 1 each, gap 8). */
export function BtnRow({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 8 }}>{children}</View>;
}

export { Btn };

/** The header action button (canvas `nb()`), with a disabled state that dims it. */
export function HeadBtn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={disabled ? undefined : onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: c.ink, justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.75 : 1 })}>
      <T w={600} color={c.onink}>{label}</T>
    </Pressable>
  );
}
