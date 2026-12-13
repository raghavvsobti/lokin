import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { formatDay, formatTime } from '@/lib/format';
import { useLocalePrefs } from '@/lib/settings';
import { atMin, dayKey, minOf, now, parseDay, type Day, type Min, type Ms } from '@/lib/time';
import { useTheme } from '@/theme';
import { Icon } from './icon';
import { PickerRow, roundMin, type PickerBase } from './picker-row';
import { Sheet } from './sheet';
import { T } from './text';

export type { PickerBase };

/** A local calendar day as a Date at local midnight, which is what the Android dialog takes. */
function localDate(d: Day, min: Min = 0): Date {
  const { y, m, d: dd } = parseDay(d);
  return new Date(y, m - 1, dd, Math.floor(min / 60), min % 60);
}

/** The local day and minute a dialog answered with. */
const dayOf = (at: Date): Day => `${String(at.getFullYear()).padStart(4, '0')}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
const minuteOf = (at: Date): Min => at.getHours() * 60 + at.getMinutes();

type Open = { mode: 'date' | 'time' | 'datetime'; value: Date; is24Hour?: boolean; minimumDate?: Date; maximumDate?: Date; minuteInterval?: 1 | 5 | 15; onPick: (at: Date) => void };

/** Open the Android date or time dialog. A dismissed dialog does nothing. */
function openDialog({ onPick, mode, ...props }: Open): void {
  DateTimePickerAndroid.open({ ...props, mode: mode === 'time' ? 'time' : 'date', onValueChange: (_event, at) => onPick(at), onDismiss: () => undefined });
}

/** iPhone has no dialog. The wheel sits in a sheet and Done hands the answer back. */
function IosWheel({ req, title, onClose }: { req: Open; title: string; onClose: () => void }) {
  const { c, dark } = useTheme();
  const [at, setAt] = useState<Date | null>(null);
  return (
    <Sheet open onClose={onClose} title={title}>
      <View style={{ gap: 12 }}>
        <DateTimePicker value={at ?? req.value} mode={req.mode} display="spinner" is24Hour={req.is24Hour} minimumDate={req.minimumDate} maximumDate={req.maximumDate}
          minuteInterval={req.minuteInterval} themeVariant={dark ? 'dark' : 'light'} onValueChange={(_event, picked) => setAt(picked)} />
        <Pressable onPress={() => { req.onPick(at ?? req.value); onClose(); }} accessibilityRole="button" accessibilityLabel="Done"
          style={{ minHeight: 48, borderRadius: 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
          <T w={600} color={c.onink}>Done</T>
        </Pressable>
      </View>
    </Sheet>
  );
}

/** One way to ask for a date or time on every phone: a dialog on Android, a sheet with a wheel on iPhone. */
function usePicker(title: string): { open: (o: Open) => void; node: ReactNode } {
  const [req, setReq] = useState<Open | null>(null);
  const open = (o: Open) => (Platform.OS === 'ios' ? setReq(o) : openDialog(o));
  return { open, node: req ? <IosWheel req={req} title={title} onClose={() => setReq(null)} /> : null };
}

/** A day picker row. Opens the system date dialog. `min` and `max` bound the choice. */
export function DateField({ label, value, onChange, min, max, placeholder = 'Pick a date', onClear, disabled, testID, format = 'short' }: PickerBase & {
  value: Day | null;
  /** `long` reads `Sunday, 13 December` (the TodoEdit artboard). Default `short`. */
  format?: 'short' | 'long';
  onChange: (d: Day) => void;
  min?: Day;
  max?: Day;
  placeholder?: string;
  onClear?: () => void;
}) {
  useLocalePrefs();
  const { open: show, node } = usePicker(label);
  const open = () => show({
    mode: 'date',
    value: localDate(value ?? dayKey()),
    minimumDate: min ? localDate(min) : undefined,
    maximumDate: max ? localDate(max) : undefined,
    onPick: (at) => onChange(dayOf(at)),
  });
  return <><PickerRow label={label} shown={value ? formatDay(value, format) : null} placeholder={placeholder} hint="Opens a date picker" onPress={open} onClear={onClear} disabled={disabled} testID={testID} />{node}</>;
}

/** A time of day picker row. `minuteStep` rounds the picked minute and sets the dialog's minute interval. */
export function TimeField({ label, value, onChange, minuteStep = 1, placeholder = 'Pick a time', disabled, testID }: PickerBase & {
  value: Min | null;
  onChange: (m: Min) => void;
  minuteStep?: 1 | 5 | 15;
  placeholder?: string;
}) {
  const { hour12 } = useLocalePrefs();
  const { open: show, node } = usePicker(label);
  const open = () => show({
    mode: 'time',
    value: localDate(dayKey(), value ?? roundMin(minOf(now()), minuteStep)),
    is24Hour: !hour12,
    minuteInterval: minuteStep,
    onPick: (at) => onChange(roundMin(minuteOf(at), minuteStep)),
  });
  return <><PickerRow label={label} shown={value === null ? null : formatTime(value)} placeholder={placeholder} hint="Opens a time picker" onPress={open} disabled={disabled} testID={testID} />{node}</>;
}

/** A date and time row. Opens the date dialog, then the time dialog. An instant before `min` becomes `min`. */
export function DateTimeField({ label, value, onChange, min, placeholder = 'Pick a date and time', disabled, testID }: PickerBase & {
  value: Ms | null;
  onChange: (at: Ms) => void;
  min?: Ms;
  placeholder?: string;
}) {
  const { hour12 } = useLocalePrefs();
  const { open: show, node } = usePicker(label);
  const open = () => {
    const start = value ?? now();
    if (Platform.OS === 'ios') {
      show({ mode: 'datetime', value: new Date(start), is24Hour: !hour12, minimumDate: min === undefined ? undefined : new Date(min), onPick: (picked) => onChange(min === undefined ? picked.getTime() : Math.max(picked.getTime(), min)) });
      return;
    }
    openDialog({
      mode: 'date',
      value: localDate(dayKey(start)),
      minimumDate: min === undefined ? undefined : localDate(dayKey(min)),
      onPick: (picked) => {
        const day = dayOf(picked);
        openDialog({
          mode: 'time',
          value: localDate(day, minOf(start)),
          is24Hour: !hour12,
          onPick: (t) => {
            const at = atMin(day, minuteOf(t));
            onChange(min === undefined ? at : Math.max(at, min));
          },
        });
      },
    });
  };
  const shown = value === null ? null : `${formatDay(dayKey(value), 'short')}, ${formatTime(minOf(value))}`;
  return <><PickerRow label={label} shown={shown} placeholder={placeholder} hint="Opens a date and time picker" onPress={open} disabled={disabled} testID={testID} />{node}</>;
}

type YearMonth = { y: number; m: number };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const monthStart = (v: YearMonth): Day => `${String(v.y).padStart(4, '0')}-${String(v.m).padStart(2, '0')}-01`;

/** A month and year row for expiry dates. The native dialog has no month mode, so this opens a sheet. */
export function MonthField({ label, value, onChange, minYear, maxYear, disabled, testID }: PickerBase & {
  value: YearMonth | null;
  onChange: (v: YearMonth) => void;
  minYear?: number;
  maxYear?: number;
}) {
  const { c } = useTheme();
  useLocalePrefs();
  const thisYear = parseDay(dayKey()).y;
  const low = minYear ?? thisYear - 5;
  const high = maxYear ?? thisYear + 30;
  const [openSheet, setOpenSheet] = useState(false);
  const [year, setYear] = useState(value?.y ?? thisYear);
  const show = () => { setYear(Math.min(Math.max(value?.y ?? thisYear, low), high)); setOpenSheet(true); };
  const pick = (m: number) => { setOpenSheet(false); onChange({ y: year, m }); };
  const step = (n: number, name: string, icon: 'back' | 'go') => (
    <Pressable onPress={() => setYear((y) => Math.min(Math.max(y + n, low), high))} accessibilityRole="button" accessibilityLabel={name}
      style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
  return (
    <>
      <PickerRow label={label} shown={value ? formatDay(monthStart(value), 'monthYear') : null} placeholder="Pick a month" hint="Opens a month picker" onPress={show} disabled={disabled} testID={testID} />
      <Sheet open={openSheet} onClose={() => setOpenSheet(false)} title={label}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {step(-1, 'Previous year', 'back')}
          <T w={600} center style={{ flex: 1 }}>{String(year)}</T>
          {step(1, 'Next year', 'go')}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {MONTHS.map((name, i) => {
            const on = value?.y === year && value.m === i + 1;
            return (
              <Pressable key={name} onPress={() => pick(i + 1)} accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: on }}
                style={{ width: '22.5%', flexGrow: 1, minHeight: 46, borderRadius: 23, backgroundColor: on ? c.ink : c.fill, alignItems: 'center', justifyContent: 'center' }}>
                <T size={15} w={600} color={on ? c.onink : c.ink}>{name}</T>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}
