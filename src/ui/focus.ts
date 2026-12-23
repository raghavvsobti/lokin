import * as Router from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

type Effect = () => void | (() => void);

/** Runs while the route is focused. Falls back to mount where there is no navigator (tests, parts rendered alone). */
export const useWhileFocused: (cb: Effect) => void =
  (Router as unknown as { useFocusEffect?: (cb: Effect) => void }).useFocusEffect
  ?? ((cb) => useEffect(cb, [])); // eslint-disable-line react-hooks/rules-of-hooks, react-hooks/exhaustive-deps

/**
 * False while this screen sits under another one. A screen stays mounted there, so an endless
 * animation would keep drawing frames nobody sees. Loops read this and rest until the screen is back.
 * True where there is no navigator.
 */
export function useFocused(): boolean {
  const [on, setOn] = useState(true);
  useWhileFocused(useCallback(() => {
    setOn(true);
    return () => setOn(false);
  }, []));
  return on;
}
