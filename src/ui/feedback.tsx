import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Icon, type IconName } from './icon';
import { Btn, Field } from './kit';
import { Sheet } from './sheet';
import { T } from './text';

/* ---------- empty state ---------- */

/**
 * The one line empty state every list screen shows (D22): an optional icon, a title,
 * an optional body line and at most one button. `action.to` opens a screen by artboard name.
 */
export function EmptyState({ icon, title, body, action }: {
  icon?: IconName;
  title: string;
  body?: string;
  action?: { label: string; to?: string; params?: Record<string, string>; onPress?: () => void };
}) {
  const press = action && (action.onPress ?? (action.to ? () => go(action.to as string, action.params) : undefined));
  return (
    <View style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24, gap: 8 }}>
      {icon ? <Icon name={icon} size={40} color="sub" /> : null}
      <T size={20} lh={26} w={600} title center accessibilityRole="header">{title}</T>
      {body ? <T size={15} lh={20} color="sub" center>{body}</T> : null}
      {action ? <Btn label={action.label} onPress={press} style={{ marginTop: 12, alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

/* ---------- toasts ---------- */

type ToastItem = { id: number; message: string; action?: { label: string; onPress: () => void } };

const useToasts = create<{ current: ToastItem | null }>(() => ({ current: null }));

let nextId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function hide(): void {
  clearTimeout(timer);
  timer = undefined;
  useToasts.setState({ current: null });
}

/**
 * Show one message for `ms` (default 5,000). A newer toast replaces the one on screen.
 * Pass an `action` such as Undo: pressing it runs it once and hides the toast.
 */
export function toast(message: string, opts: { action?: { label: string; onPress: () => void }; ms?: number } = {}): void {
  clearTimeout(timer);
  useToasts.setState({ current: { id: ++nextId, message: message.trim(), action: opts.action } });
  timer = setTimeout(hide, opts.ms ?? 5000);
}

/** Draws the current toast above the tab bar. Mount it once, in the root layout. */
export function ToastHost() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const current = useToasts((s) => s.current);
  if (!current) return null;
  const { message, action } = current;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: 96 + insets.bottom, alignItems: 'center' }}>
      <View style={{ maxWidth: 480, width: '100%', minHeight: 52, paddingLeft: 20, paddingRight: action ? 6 : 20, paddingVertical: 4, borderRadius: 26, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={15} lh={20} color={c.onink} accessibilityLiveRegion="polite" accessibilityLabel={message} style={{ flex: 1, minWidth: 0 }}>{message}</T>
        {action ? (
          <Pressable onPress={() => { hide(); action.onPress(); }} accessibilityRole="button" accessibilityLabel={action.label}
            style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 22, justifyContent: 'center' }}>
            <T size={15} lh={20} w={700} color={c.onink} center style={{ textDecorationLine: 'underline' }}>{action.label}</T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/* ---------- confirm sheet ---------- */

const DISARM_MS = 60_000;

/**
 * Asks before something that cannot be undone. With `typeToConfirm` the confirm button stays disabled
 * until that word is typed (trimmed, any case). The sheet cancels itself after 60 s, and a second
 * confirm tap does nothing.
 */
export function ConfirmSheet({ open, title, body, confirmLabel, cancelLabel = 'Cancel', danger, typeToConfirm, onConfirm, onCancel }: {
  open: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  typeToConfirm?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { c } = useTheme();
  const [typed, setTyped] = useState('');
  const fired = useRef(false);
  const cancel = useRef(onCancel);
  cancel.current = onCancel;

  useEffect(() => {
    if (!open) return undefined;
    fired.current = false;
    setTyped('');
    const t = setTimeout(() => cancel.current(), DISARM_MS);
    return () => clearTimeout(t);
  }, [open]);

  const armed = typeToConfirm === undefined || typed.trim().toLowerCase() === typeToConfirm.trim().toLowerCase();
  const confirm = () => {
    if (fired.current || !armed) return;
    fired.current = true;
    onConfirm();
  };
  return (
    <Sheet open={open} onClose={onCancel} title={title}>
      {body ? <T size={15} lh={20} color="sub">{body}</T> : null}
      {typeToConfirm !== undefined ? (
        <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
          <Field value={typed} onChangeText={setTyped} placeholder={`Type ${typeToConfirm}`} autoCapitalize="none" autoCorrect={false} accessibilityLabel={`Type ${typeToConfirm} to confirm`} />
        </View>
      ) : null}
      <Btn label={confirmLabel} onPress={confirm} disabled={!armed} bg={danger && armed ? c.danger : undefined} color={danger && armed ? c.ondanger : undefined} />
      <Btn label={cancelLabel} kind="s" onPress={onCancel} />
    </Sheet>
  );
}
