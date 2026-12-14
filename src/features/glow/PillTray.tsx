import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { GLOW_ICONS } from './parts';
import { useTheme } from '@/theme';
import { Icon, T } from '@/ui';

export type TrayPill = { id: string; name: string; taken: boolean };

function Slot({ pill, onTake }: { pill: TrayPill; onTake?: (id: string) => void }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const s = useSharedValue(pill.taken ? 1 : 0);
  useEffect(() => { s.value = reduce ? (pill.taken ? 1 : 0) : withSpring(pill.taken ? 1 : 0, { damping: 9, stiffness: 220 }); }, [pill.taken, reduce, s]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 0.8 + s.value * 0.2 }], opacity: 0.35 + s.value * 0.65 }));
  const tappable = !pill.taken && !!onTake;
  const Wrap = tappable ? Pressable : View;
  return (
    <Wrap accessible accessibilityRole={tappable ? 'button' : undefined} accessibilityLabel={tappable ? `Take ${pill.name}` : `${pill.name}, ${pill.taken ? 'taken today' : 'not taken yet'}`}
      {...(tappable ? { onPress: () => onTake!(pill.id) } : {})}
      style={{ minWidth: 64, minHeight: 64, alignItems: 'center', gap: 4 }}>
      <Animated.View style={[a, { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pill.taken ? c.tint : c.fill }]}>
        <Icon d={pill.taken ? GLOW_ICONS.tick : GLOW_ICONS.pill} size={22} color={pill.taken ? 'onink' : 'ink'} sw={pill.taken ? 2.4 : undefined} />
      </Animated.View>
      <T size={13} lh={17} color="sub" center>{pill.name}</T>
    </Wrap>
  );
}

/** A row of slots, one per medicine. A slot springs full when a dose is logged today. Pass `onTake` and a slot that is still due becomes a button that logs the dose (the user's own tap). */
export function PillTray({ pills, onTake }: { pills: TrayPill[]; onTake?: (id: string) => void }) {
  const { c } = useTheme();
  if (!pills.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 22, backgroundColor: c.card }}>
      {pills.map((p) => <Slot key={p.id} pill={p} onTake={onTake} />)}
    </View>
  );
}
