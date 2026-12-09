/**
 * Form parts for the Stash care screens: inline value inputs for `Group` rows,
 * a date sheet, a number sheet, and the tappable value that cycles options.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { F, useTheme } from '@/theme';
import { Btn, Card, Field, Icon, T } from '@/ui';
import { MONTHS, parseDay, toDay, type ISODay } from './dates';

/** Right-hand text input inside a `Group` row, styled like the row's grey value. */
export function InputTrail({ value, onChangeText, placeholder = 'Add', keyboardType, label }: { value: string; onChangeText: (s: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions; label: string }) {
  const { c } = useTheme();
  return (
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={c.sub} keyboardType={keyboardType} accessibilityLabel={label}
      style={{ fontFamily: F.regular, fontSize: 15, lineHeight: 20, color: c.sub, textAlign: 'right', minWidth: 80, minHeight: 34, padding: 0 }} />
  );
}

/** Card with a small label over a big text input. Canvas `namec()` with its own size and line height. */
export function NameInput({ label, value, onChangeText, size = 26, lh = 32, placeholder }: { label: string; value: string; onChangeText: (s: string) => void; size?: number; lh?: number; placeholder?: string }) {
  const [h, setH] = useState(lh);
  return (
    <Card padH={20} padV={16}>
      <T size={15} lh={20} color="sub" style={{ marginBottom: 6 }}>{label}</T>
      <Field value={value} onChangeText={onChangeText} placeholder={placeholder} size={size} lh={lh} multiline numberOfLines={1} scrollEnabled={false}
        style={{ height: Math.max(lh, h) }} onContentSizeChange={(e) => setH(Math.ceil(e.nativeEvent.contentSize.height))} accessibilityLabel={label} />
    </Card>
  );
}

/** Bottom sheet frame. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', padding: 12 }}>
          <Pressable onPress={() => {}} style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
            <Card padH={20} padV={20} style={{ gap: 16 }}>
              <T size={20} lh={25} w={600} title>{title}</T>
              {children}
            </Card>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Stepper({ label, onPrev, onNext }: { label: string; onPrev: () => void; onNext: () => void }) {
  const { c } = useTheme();
  const b = { width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable onPress={onPrev} accessibilityLabel="Earlier" style={b}><Icon name="back" size={20} /></Pressable>
      <T w={600} center style={{ flex: 1 }}>{label}</T>
      <Pressable onPress={onNext} accessibilityLabel="Later" style={b}><Icon name="go" size={20} /></Pressable>
    </View>
  );
}

/** Pick a day (or only a month with `monthOnly`). */
export function DateSheet({ open, value, onClose, onPick, title, monthOnly }: { open: boolean; value: ISODay; onClose: () => void; onPick: (d: ISODay) => void; title: string; monthOnly?: boolean }) {
  const [d, setD] = useState(() => parseDay(value));
  useEffect(() => { if (open) setD(parseDay(value)); }, [open, value]);
  const move = (k: 'd' | 'm' | 'y', n: number) => {
    const x = new Date(d);
    if (k === 'd') x.setDate(x.getDate() + n);
    if (k === 'm') { const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); }
    if (k === 'y') x.setFullYear(x.getFullYear() + n);
    setD(x);
  };
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {monthOnly ? null : <Stepper label={String(d.getDate())} onPrev={() => move('d', -1)} onNext={() => move('d', 1)} />}
      <Stepper label={MONTHS[d.getMonth()]} onPrev={() => move('m', -1)} onNext={() => move('m', 1)} />
      <Stepper label={String(d.getFullYear())} onPrev={() => move('y', -1)} onNext={() => move('y', 1)} />
      <Btn label="Done" onPress={() => { onPick(toDay(d)); onClose(); }} />
    </Sheet>
  );
}

/** Ask for one number, e.g. the odometer. */
export function NumberSheet({ open, title, value, suffix, onClose, onSave }: { open: boolean; title: string; value: number; suffix?: string; onClose: () => void; onSave: (n: number) => void }) {
  const [s, setS] = useState(String(value));
  useEffect(() => { if (open) setS(String(value)); }, [open, value]);
  const n = Number(s.replace(/[^\d]/g, ''));
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Field value={s} onChangeText={setS} keyboardType="number-pad" size={34} lh={40} autoFocus accessibilityLabel={title} style={{ flex: 1 }} />
        {suffix ? <T size={20} color="sub">{suffix}</T> : null}
      </View>
      <Btn label="Save" disabled={!n} onPress={() => { onSave(n); onClose(); }} />
    </Sheet>
  );
}

/** Next value in a list, wrapping around. For rows you tap to change. */
export function cycle<V>(list: readonly V[], v: V): V {
  const i = list.indexOf(v);
  return list[(i + 1) % list.length];
}

/** Bold value used as a row trail ('2 due', 'Mar 2026'). */
export function Strong({ children }: { children: string }) {
  return <T size={15} lh={20} w={600} color="sub" style={{ textAlign: 'right' }}>{children}</T>;
}
