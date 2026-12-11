import { View } from 'react-native';

/** Web and tests: a plain empty layer. Native draws film grain and two drifting blobs with Skia (backdrop.native.tsx). */
export function Backdrop() {
  return <View testID="backdrop" pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />;
}
