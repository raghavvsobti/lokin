import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn } from '@/ui';

/**
 * The main button of a form, pinned under the fields where the thumb is. The header Save stays too.
 * `dock` lifts it above the floating tab bar on screens that show one.
 */
export function SaveBar({ label, onPress, dock = false }: { label: string; onPress: () => void; dock?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: 8, paddingHorizontal: 16, paddingBottom: dock ? 96 + insets.bottom : 12 + insets.bottom }}>
      <Btn label={label} onPress={onPress} />
    </View>
  );
}
