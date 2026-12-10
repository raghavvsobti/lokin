import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';
import { T } from '@/ui';
import { MOODS, type Mood } from './store';

/** Segmented mood control with nothing picked until tapped. Each option is a radio with its state. */
export function MoodSeg({ value, onChange }: { value: Mood | null; onChange: (m: Mood) => void }) {
  const { c } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Mood" style={{ flexDirection: 'row', padding: 3, borderRadius: 24, backgroundColor: c.fill }}>
      {MOODS.map((m) => (
        <Pressable key={m} onPress={() => onChange(m)} accessibilityRole="radio" accessibilityLabel={m} accessibilityState={{ selected: m === value, checked: m === value }}
          style={{ flex: 1, minHeight: 44, paddingHorizontal: 6, borderRadius: 22, backgroundColor: m === value ? c.seg : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <T size={15} w={600} center>{m}</T>
        </Pressable>
      ))}
    </View>
  );
}
