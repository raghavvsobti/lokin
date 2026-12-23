import type { ComponentProps, Ref } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, T } from '@/ui';

import type { Face } from '@/features/squad/parts';

import type { Arc } from './globe';
import type { Bounds, Spot } from './logic';

/**
 * One bubble on the map: a friend, or a bunch of everyone too close together to draw apart. The first
 * of them leads: `id`, `name` and `person` are theirs, and the bubble points at their spot. `label` is
 * the name under it (`Rohan & 10 more`), `ids` everyone in it and `folk` their faces. A `guess` has no
 * saved city and gets a dashed ring. `delay` is the spring-in stagger in ms.
 */
export type FriendPin = Spot & { id: string; name: string; city: string; person: ComponentProps<typeof Face>['p']; label: string; ids: string[]; offset: [number, number]; delay: number; folk: { id: string; name: string; person: ComponentProps<typeof Face>['p']; guess: boolean }[] };

export type LiveMapRef = {
  flyTo: (s: Spot, zoom?: number) => void;
  /** Fly so the box fits on screen. `padding` is the part of the map covered by header, search and sheet. */
  fit: (bounds: Bounds, padding: { top: number; right: number; bottom: number; left: number }) => void;
  /** Pull all the way back to the whole Earth. */
  earth: () => void;
};
/** `earth` while the planet is on screen as a globe, `streets` once you are down among places. */
export type MapMode = 'earth' | 'streets';
export type LiveMapProps = {
  ref?: Ref<LiveMapRef>;
  start: Spot & { zoom: number };
  /** Your own position, or null before you tap Find me. */
  me: Spot | null;
  saved: readonly (Spot & { id: string; label: string })[];
  /** Friends with a saved city, as bubbles. People in one place share a bubble. */
  friends: readonly FriendPin[];
  selectedId: string | null;
  onPickFriend: (id: string) => void;
  /** One face inside a bunch was tapped. */
  onPickPerson: (id: string) => void;
  /** Lines of light from you to your people. */
  arcs: readonly Arc[];
  /** The letter in your own bubble. */
  meInitial: string;
  dark: boolean;
  /** The user started dragging the map. */
  onMoveStart: () => void;
  /** The map came to rest with this spot under the pin. */
  onSettle: (center: Spot, zoom: number, byUser: boolean) => void;
  /** The view changed between the globe and the streets. */
  onMode?: (mode: MapMode) => void;
};

/** Tests: no map engine. The screen around it still works. The phone draws `LiveMap.native`, the web `LiveMap.web`. */
export function LiveMap(_: LiveMapProps) {
  const { c } = useTheme();
  return (
    <View testID="live-map" style={{ flex: 1, backgroundColor: c.land, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 }}>
      <Icon name="pin" size={28} color={c.sub} />
      <T size={15} lh={20} color="sub" center>The map shows on your phone.</T>
    </View>
  );
}
