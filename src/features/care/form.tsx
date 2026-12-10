/**
 * Form parts for the Stash care screens: inputs that sit in a `Group` row, a number sheet, a pick
 * sheet with a custom entry, the "gone" view and the discard prompt. Dates use the F10 pickers.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { formatMoney, parseMoney, type Money } from '@/lib/format';
import { back } from '@/lib/routes';
import { F, useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, EmptyState, Field, Header, Screen, Sheet, T } from '@/ui';

/** Right-hand text input inside a `Group` row, styled like the row's grey value. 44 high. */
export function InputTrail({ value, onChangeText, placeholder = 'Add', keyboardType, label, onBlur }: {
  value: string;
  onChangeText: (s: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  label: string;
  onBlur?: () => void;
}) {
  const { c } = useTheme();
  return (
    <TextInput value={value} onChangeText={onChangeText} onBlur={onBlur} placeholder={placeholder} placeholderTextColor={c.sub} keyboardType={keyboardType} accessibilityLabel={label}
      style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 20, color: c.ink, textAlign: 'right', minWidth: 96, minHeight: 44, padding: 0 }} />
  );
}

/** What a money text means: nothing typed, an amount, or something that is not an amount. */
export type MoneyText = { state: 'empty' } | { state: 'ok'; money: Money } | { state: 'bad' };

/** Reads typed money. Empty text is "not set", never zero. */
export function readMoney(text: string, currency: string): MoneyText {
  if (!text.trim()) return { state: 'empty' };
  const money = parseMoney(text, currency);
  return money ? { state: 'ok', money } : { state: 'bad' };
}

/** A money input for a `Group` row. The text stays as typed until the field loses focus. */
export function MoneyTrail({ label, value, onChangeText, currency, placeholder = 'Add' }: {
  label: string;
  value: string;
  onChangeText: (s: string) => void;
  currency: string;
  placeholder?: string;
}) {
  const tidy = () => {
    const r = readMoney(value, currency);
    if (r.state === 'ok') onChangeText(formatMoney(r.money));
  };
  return <InputTrail label={label} value={value} onChangeText={onChangeText} onBlur={tidy} keyboardType="decimal-pad" placeholder={placeholder} />;
}

/** Card with a small label over a big text input. Canvas `namec()` with its own size and line height. */
export function NameInput({ label, value, onChangeText, size = 26, lh = 32, placeholder, error }: {
  label: string;
  value: string;
  onChangeText: (s: string) => void;
  size?: number;
  lh?: number;
  placeholder?: string;
  error?: string;
}) {
  const [h, setH] = useState(lh);
  return (
    <Card padH={20} padV={16}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={lh} multiline numberOfLines={1} scrollEnabled={false}
        style={{ minHeight: 44, height: Math.max(lh, h) }} onContentSizeChange={(e) => setH(Math.ceil(e.nativeEvent.contentSize.height))} accessibilityLabel={label} />
      {error ? <T size={14} lh={19} color="danger" style={{ marginTop: 6 }} accessibilityLiveRegion="polite">{error}</T> : null}
    </Card>
  );
}

/** Bold value used as a row trail (`2 due`, `Mar 2026`). */
export function Strong({ children, color = 'sub' }: { children: string; color?: 'sub' | 'ink' | 'danger' }) {
  return <T size={15} lh={20} w={600} color={color} style={{ textAlign: 'right' }}>{children}</T>;
}

/** Ask for one whole number, such as the odometer. */
export function NumberSheet({ open, title, value, suffix, onClose, onSave, error }: {
  open: boolean;
  title: string;
  value: number;
  suffix?: string;
  onClose: () => void;
  onSave: (n: number) => void;
  error?: string;
}) {
  const [s, setS] = useState(String(value || ''));
  useEffect(() => { if (open) setS(value ? String(value) : ''); }, [open, value]);
  const n = Number(s.replace(/[^\d]/g, ''));
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 48 }}>
        <Field value={s} onChangeText={setS} keyboardType="number-pad" size={34} lh={40} autoFocus accessibilityLabel={title} style={{ flex: 1 }} />
        {suffix ? <T size={20} color="sub">{suffix}</T> : null}
      </View>
      {error ? <T size={14} lh={19} color="danger">{error}</T> : null}
      <Btn label="Save" disabled={!n} onPress={() => onSave(n)} />
    </Sheet>
  );
}

/** A sheet of preset choices, with an optional custom number and unit. */
export function PickSheet<V extends number | string>({ open, title, options, current, onClose, onPick, custom }: {
  open: boolean;
  title: string;
  options: readonly { label: string; value: V }[];
  current?: V;
  onClose: () => void;
  onPick: (v: V) => void;
  /** Number entry. `units` turn the typed number into the value, e.g. weeks to days. */
  custom?: { label: string; units: readonly { label: string; factor: number }[]; min: number; max: number; set: (n: number) => V };
}) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [unit, setUnit] = useState(0);
  useEffect(() => { if (open) { setText(''); setUnit(0); } }, [open]);
  const n = Number(text.replace(/[^\d]/g, ''));
  const factor = custom?.units[unit]?.factor ?? 1;
  const ok = !!custom && n > 0 && n * factor >= custom.min && n * factor <= custom.max;
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {options.map((o) => {
        const on = o.value === current;
        return (
          <Pressable key={String(o.value)} onPress={() => onPick(o.value)} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: on }}
            style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 18, backgroundColor: on ? c.ink : c.fill, justifyContent: 'center' }}>
            <T w={600} color={on ? c.onink : c.ink}>{o.label}</T>
          </Pressable>
        );
      })}
      {custom ? (
        <View style={{ gap: 8 }}>
          <T size={15} lh={20} color="sub">{custom.label}</T>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <View style={{ flex: 1, minHeight: 48, borderRadius: 24, paddingHorizontal: 18, backgroundColor: c.fill, justifyContent: 'center' }}>
              <Field value={text} onChangeText={setText} keyboardType="number-pad" accessibilityLabel={custom.label} />
            </View>
            {custom.units.map((u, i) => (
              <Pressable key={u.label} onPress={() => setUnit(i)} accessibilityRole="radio" accessibilityLabel={u.label} accessibilityState={{ selected: i === unit }}
                style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 24, backgroundColor: i === unit ? c.ink : c.fill, justifyContent: 'center' }}>
                <T size={15} w={600} color={i === unit ? c.onink : c.ink}>{u.label}</T>
              </Pressable>
            ))}
          </View>
          <Btn label="Set" disabled={!ok} onPress={() => onPick(custom.set(n * factor))} />
        </View>
      ) : null}
    </Sheet>
  );
}

/**
 * The screen for an id that matches nothing (F14). The title is the shared wording and the body
 * names the thing. It never shows another record in its place.
 */
export function Gone({ title, line, back: to }: { title: string; line: string; back: { label: string; to: string } }) {
  return (
    <Screen header={<Header title={title} back={to} />}>
      <EmptyState title="This isn't here anymore." body={line} action={{ label: 'Back', onPress: () => back(to.to) }} />
    </Screen>
  );
}

/** Leaving a form with unsaved edits asks first. Pass the result's `onBack` to `Header` and render `sheet`. */
export function useDiscard(dirty: boolean, fallback: string): { onBack: () => void; sheet: ReactNode; leave: () => void } {
  const [open, setOpen] = useState(false);
  const leave = () => { setOpen(false); back(fallback); };
  return {
    onBack: () => (dirty ? setOpen(true) : back(fallback)),
    leave,
    sheet: <ConfirmSheet open={open} title="Discard changes?" body="What you changed will be lost." confirmLabel="Discard" cancelLabel="Keep editing" danger onConfirm={leave} onCancel={() => setOpen(false)} />,
  };
}
