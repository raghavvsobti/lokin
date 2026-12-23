import type { SharedValue } from 'react-native-reanimated';

import type { Arc } from './globe';
import type { FriendPin } from './LiveMap';
import type { Spot } from './logic';

export type GlobeProps = {
  /** Where the globe is looking, in degrees, and how close. The map owns these so it can hand over to the streets. */
  lat: SharedValue<number>;
  lng: SharedValue<number>;
  zoom: SharedValue<number>;
  /** 0 hidden, 1 fully there. */
  show: SharedValue<number>;
  /** False while the street map is in front: the globe takes no touches. */
  active: boolean;
  width: number;
  height: number;
  /** How far above the middle of the box the planet sits, so the sheet does not cover it. */
  lift: number;
  dark: boolean;
  friends: readonly FriendPin[];
  me: Spot | null;
  meInitial: string;
  selectedId: string | null;
  onPickFriend: (id: string) => void;
  onPickPerson: (id: string) => void;
  arcs: readonly Arc[];
  /** A finger started turning or pinching the planet. */
  onGrab: () => void;
  /** The planet came to rest looking at this spot. */
  onRest: (center: Spot) => void;
  /** Pinched or double tapped in past the planet: time for the streets. */
  onDive: () => void;
};

/** Tests and the web: no drawn planet. The phone draws `Globe.native`, and the web map is a globe by itself. */
export function Globe(_: GlobeProps) {
  return null;
}
