import { View } from 'react-native';

import '@/features/flame/selectors';
import { Mascot } from '@/features/flame/Mascot';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Press } from '@/ui/press';

import { useAi } from './store';

/** The flame button: opens Flick from any tab. It wears today's mood. Cream in dark, like the main buttons there, so Flick's outline still shows. */
export function Bubble() {
  const { c, dark } = useTheme();
  const on = useAi((s) => s.bubble);
  const mood = useStat('flame.mood') ?? 'warm';
  if (!on) return null;
  return (
    <Press testID="ai-bubble" onPress={() => go('Ai')} accessibilityRole="button" accessibilityLabel="Ask Flick" to={0.9}
      style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: dark ? '#f6f0e4' : c.card, borderWidth: 1.5, borderColor: '#17140f', alignItems: 'center', justifyContent: 'center', shadowColor: '#17140f', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Mascot mood={mood} size={46} /></View>
    </Press>
  );
}
