import * as Router from 'expo-router';
import { useCallback, useState } from 'react';

type FocusEffect = (cb: () => void | (() => void)) => void;
const focusEffect = (Router as unknown as { useFocusEffect?: FocusEffect }).useFocusEffect;

/**
 * True while this screen is the one showing. Starts true, so a guard applies from the first frame.
 * A screen pushed on top makes it false; coming back makes it true again. Without a navigator
 * (tests, parts rendered alone) it stays true.
 */
export function useShowing(): boolean {
  const [showing, setShowing] = useState(true);
  const cb = useCallback(() => { setShowing(true); return () => setShowing(false); }, []);
  // The navigator either exists for the whole app or never, so the hook order never changes.
  if (focusEffect) focusEffect(cb); // eslint-disable-line react-hooks/rules-of-hooks
  return showing;
}
