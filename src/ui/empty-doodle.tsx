import { View } from 'react-native';

import { Icon, type IconName } from './icon';

/** Web and tests: the plain icon. Android floats it over a soft blob with Skia (empty-doodle.native.tsx). */
export function EmptyDoodle({ icon, size = 40 }: { icon: IconName; size?: number }) {
  return (
    <View testID="empty-doodle">
      <Icon name={icon} size={size} color="sub" />
    </View>
  );
}
