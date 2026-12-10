import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon } from './icon';
import { Card } from './kit';
import { T } from './text';

/** Props every picker field shares. */
export type PickerBase = { label: string; disabled?: boolean; testID?: string };

const CLEAR = '<path d="M6 6l12 12M18 6L6 18"/>';

/** `Due, 12 Dec` or `Due, not set`: the spoken label of a picker row. */
export function pickerLabel(label: string, shown: string | null): string {
  return `${label}, ${shown ?? 'not set'}`;
}

/**
 * The row every picker field draws, in the `Group` style: label left, value right, at least 52 high.
 * `shown` is the formatted value, or null for an empty field (then `placeholder` shows).
 */
export function PickerRow({ label, shown, placeholder, hint, onPress, onClear, disabled, testID }: PickerBase & {
  shown: string | null;
  placeholder: string;
  hint: string;
  onPress: () => void;
  onClear?: () => void;
}) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Pressable onPress={onPress} disabled={disabled} testID={testID}
          accessibilityRole="button" accessibilityLabel={pickerLabel(label, shown)} accessibilityHint={hint} accessibilityState={{ disabled: !!disabled }}
          style={({ pressed }) => ({ flex: 1, minHeight: 52, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: disabled ? 0.45 : pressed ? 0.6 : 1 })}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T lh={22}>{label}</T>
          </View>
          <View style={{ maxWidth: '55%', flexShrink: 1, alignItems: 'flex-end' }}>
            <T size={15} lh={20} color="sub" style={{ textAlign: 'right' }}>{shown ?? placeholder}</T>
          </View>
        </Pressable>
        {onClear && shown !== null && !disabled ? (
          <Pressable onPress={onClear} accessibilityRole="button" accessibilityLabel={`Clear ${label}`}
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={CLEAR} size={20} color={c.sub} />
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

/** Round a minute of the day to a step, never past the last slot of the day. */
export function roundMin(min: number, step: number): number {
  return Math.min(Math.round(min / step) * step, 1440 - step);
}
