import type { Ref } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, T } from '@/ui';

import type { Spot } from './logic';

export type LiveMapRef = { flyTo: (s: Spot, zoom?: number) => void };
export type LiveMapProps = {
  ref?: Ref<LiveMapRef>;
  start: Spot & { zoom: number };
  /** Your own position, or null before you tap Find me. */
  me: Spot | null;
  saved: readonly (Spot & { id: string; label: string })[];
  dark: boolean;
  /** The user started dragging the map. */
  onMoveStart: () => void;
  /** The map came to rest with this spot under the pin. */
  onSettle: (center: Spot, zoom: number, byUser: boolean) => void;
};

/** Web and tests: no native map. The screen around it still works. */
export function LiveMap(_: LiveMapProps) {
  const { c } = useTheme();
  return (
    <View testID="live-map" style={{ flex: 1, backgroundColor: c.land, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 }}>
      <Icon name="pin" size={28} color={c.sub} />
      <T size={15} lh={20} color="sub" center>The map shows on your phone.</T>
    </View>
  );
}
