import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

/** What a `Screen` shares with the parts on it: how far the body scrolled, and how hard it is being pushed (0..1). Both change on the UI thread. */
export type ScrollFeel = { y: SharedValue<number>; pull: SharedValue<number> };

export const ScrollCtx = createContext<ScrollFeel | null>(null);

/** The scroll of the page this part sits on. Null when it is drawn alone. */
export const usePageScroll = (): ScrollFeel | null => useContext(ScrollCtx);
