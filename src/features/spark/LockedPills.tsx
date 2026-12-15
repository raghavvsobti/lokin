import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, Press, T } from '@/ui';

import { itemOf } from './items';

/** What a locked pill says when read out. It stays pressable: pressing it says what it costs. */
const lockHint = (id: string): string => {
  const item = itemOf(id);
  return item ? `Locked. Costs ${item.cost} Spark.` : 'Locked.';
};

export type LockedOption = { id: string; label: string; locked: boolean };

/**
 * Single choice pills like `Pills`, where a locked one shows a lock. Pressing a locked pill does not
 * pick it: `onLocked` runs so the screen can say what it costs.
 */
export function LockedPills({ options, value, onChange, onLocked }: { options: readonly LockedOption[]; value: string; onChange: (id: string) => void; onLocked: (id: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
      {options.map((o) => {
        const on = o.id === value && !o.locked;
        return (
          <Press key={o.id} onPress={() => (o.locked ? onLocked(o.id) : onChange(o.id))} accessibilityRole="radio" accessibilityState={{ selected: on }}
            accessibilityLabel={o.locked ? `${o.label}, locked` : o.label} accessibilityHint={o.locked ? lockHint(o.id) : undefined} to={0.94}
            style={{ flexGrow: 1, minHeight: 46, paddingHorizontal: 14, borderRadius: 23, backgroundColor: on ? c.ink : c.fill, borderWidth: 1.5, borderColor: on ? c.ink : c.line, borderStyle: o.locked ? 'dashed' : 'solid', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
            {o.locked ? <Icon name="lock" size={16} color="sub" /> : null}
            <T size={15} w={600} color={on ? c.onink : o.locked ? c.sub : c.ink} center>{o.label}</T>
          </Press>
        );
      })}
    </View>
  );
}
