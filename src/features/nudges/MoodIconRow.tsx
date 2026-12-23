import { Pressable, View } from 'react-native';

import { Switch, T } from '@/ui';

import { iconSupported } from './icon';
import { useNudges } from './store';

/**
 * Settings row: the home screen icon wears the flame's mood. Off until the person turns it on.
 * Only on an Android phone that can switch its icon, and only while the feature is on (`moodIcon.enabled`, off for
 * now): nothing is drawn otherwise.
 */
export function MoodIconRow() {
  const on = useNudges((s) => s.iconOn);
  if (!iconSupported()) return null;
  return (
    <Pressable onPress={() => useNudges.getState().setIconOn(!on)} accessibilityRole="switch" accessibilityLabel={`Mood app icon, ${on ? 'on' : 'off'}`} accessibilityState={{ checked: on }}
      style={{ minHeight: 56, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T lh={22}>Mood app icon</T>
        <T size={14} lh={19} color="sub">Your home screen icon shows the flame's mood. Some phones close Betterish or move the icon when it changes.</T>
      </View>
      <Switch on={on} />
    </Pressable>
  );
}
