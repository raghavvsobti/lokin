/**
 * Web versions of the F10 pickers (D34). Each field is the same row as on Android, but its value is
 * a real `<input>` so the browser supplies the picker and Playwright can fill it.
 */
import type { CSSProperties } from 'react';

import { formatDay, formatTime } from '@/lib/format';
import { useLocalePrefs } from '@/lib/settings';
import { dayKey, isDay, minOf, type Day, type Min, type Ms } from '@/lib/time';
import { F, useTheme } from '@/theme';
import { Card } from './kit';
import { T } from './text';
import { dateTimeFromInput, dateTimeToInput, monthFromInput, monthToInput, timeFromInput, timeToInput } from './picker-codec';
import { pickerLabel, type PickerBase } from './picker-row';

export type { PickerBase };

type InputProps = PickerBase & {
  type: 'date' | 'time' | 'datetime-local' | 'month';
  value: string;
  onValue: (text: string) => void;
  /** Spoken value when set, `null` when empty. */
  shown: string | null;
  /** What the row shows, formatted the way the phone app shows it ("Dec 13", "9:00 am"). */
  display: string | null;
  placeholder: string;
  min?: string;
  max?: string;
  step?: number;
  onClear?: () => void;
};

/** The row with an input in the value slot. The label is the input's accessible name. */
function InputRow({ label, type, value, onValue, shown, display, placeholder, min, max, step, onClear, disabled, testID }: InputProps) {
  const { c } = useTheme();
  // The browser's own input sits invisible over the value, so a click still opens its picker, while
  // the row reads exactly like the phone app's ("Dec 13", "9:00 am") instead of "12/13/2026".
  const style: CSSProperties = {
    position: 'absolute', inset: 0, width: '100%', height: '100%', margin: 0, padding: 0, border: 0, opacity: 0,
    cursor: disabled ? 'default' : 'pointer', colorScheme: c.ink === '#17140f' ? 'light' : 'dark',
  };
  return (
    <Card padH={16} padV={2}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 52, paddingTop: 4, paddingBottom: 4, opacity: disabled ? 0.45 : 1 }}>
        <span style={{ flex: 1, minWidth: 0 }}><T lh={22}>{label}</T></span>
        <span style={{ position: 'relative', flex: '0 1 55%', minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{display ?? placeholder}</T>
          <input type={type} value={value} min={min} max={max} step={step} disabled={disabled} data-testid={testID} aria-label={label}
            title={pickerLabel(label, shown)} style={style} onChange={(e) => onValue(e.target.value)}
            onClick={(e) => { try { (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.(); } catch { /* the browser opens it itself */ } }} />
        </span>
        {onClear && shown !== null && !disabled ? (
          <button type="button" aria-label={`Clear ${label}`} onClick={onClear}
            style={{ width: 44, height: 44, border: 0, borderRadius: 22, background: 'transparent', color: c.sub, font: `400 20px ${F.regular}, sans-serif`, cursor: 'pointer' }}>×</button>
        ) : null}
      </label>
    </Card>
  );
}

/** A day picker row on web: `<input type="date">`. */
export function DateField({ label, value, format = 'short', onChange, min, max, placeholder = 'Pick a date', onClear, disabled, testID }: PickerBase & {
  value: Day | null;
  format?: 'short' | 'long';
  onChange: (d: Day) => void;
  min?: Day;
  max?: Day;
  placeholder?: string;
  onClear?: () => void;
}) {
  useLocalePrefs();
  return <InputRow label={label} type="date" value={value ?? ''} shown={value} display={value ? formatDay(value, format) : null} placeholder={placeholder} min={min} max={max} onClear={onClear} disabled={disabled} testID={testID}
    onValue={(t) => { if (isDay(t)) onChange(t); else if (t === '') onClear?.(); }} />;
}

/** A time of day picker row on web: `<input type="time">`. */
export function TimeField({ label, value, onChange, minuteStep = 1, placeholder = 'Pick a time', disabled, testID }: PickerBase & {
  value: Min | null;
  onChange: (m: Min) => void;
  minuteStep?: 1 | 5 | 15;
  placeholder?: string;
}) {
  useLocalePrefs();
  return <InputRow label={label} type="time" value={timeToInput(value)} shown={value === null ? null : timeToInput(value)} display={value === null ? null : formatTime(value)} placeholder={placeholder} step={minuteStep * 60} disabled={disabled} testID={testID}
    onValue={(t) => { const m = timeFromInput(t, minuteStep); if (m !== null) onChange(m); }} />;
}

/** A date and time row on web: `<input type="datetime-local">`. An instant before `min` becomes `min`. */
export function DateTimeField({ label, value, onChange, min, placeholder = 'Pick a date and time', disabled, testID }: PickerBase & {
  value: Ms | null;
  onChange: (at: Ms) => void;
  min?: Ms;
  placeholder?: string;
}) {
  useLocalePrefs();
  return <InputRow label={label} type="datetime-local" value={dateTimeToInput(value)} shown={value === null ? null : dateTimeToInput(value)}
    display={value === null ? null : `${formatDay(dayKey(value), 'short')}, ${formatTime(minOf(value))}`} placeholder={placeholder} min={min === undefined ? undefined : dateTimeToInput(min)} disabled={disabled} testID={testID}
    onValue={(t) => { const at = dateTimeFromInput(t); if (at !== null) onChange(min === undefined ? at : Math.max(at, min)); }} />;
}

/** A month and year row on web: `<input type="month">`. */
export function MonthField({ label, value, onChange, minYear, maxYear, disabled, testID }: PickerBase & {
  value: { y: number; m: number } | null;
  onChange: (v: { y: number; m: number }) => void;
  minYear?: number;
  maxYear?: number;
}) {
  useLocalePrefs();
  return <InputRow label={label} type="month" value={monthToInput(value)} shown={value === null ? null : monthToInput(value)}
    display={value === null ? null : formatDay(`${value.y}-${String(value.m).padStart(2, '0')}-01`, 'monthYear')} placeholder="Pick a month"
    min={minYear === undefined ? undefined : `${minYear}-01`} max={maxYear === undefined ? undefined : `${maxYear}-12`} disabled={disabled} testID={testID}
    onValue={(t) => { const v = monthFromInput(t); if (v) onChange(v); }} />;
}
