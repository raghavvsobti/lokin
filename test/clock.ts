/**
 * Fix the app clock and jest's fake timers together, so a test can say "it is 23:59 on the
 * 10th in Kolkata" and move forward from there. The clock and zone reset after each test.
 */
import { useSettings } from '../src/lib/settings';
import { atMin, clock, deviceTz, now, type Ms } from '../src/lib/time';

type ZoneSettings = { travelTime: boolean; homeTz: string | null };
const zoneStore = useSettings as unknown as { getState(): ZoneSettings; setState(p: Partial<ZoneSettings>): void };

const WALL = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/;
let savedZone: ZoneSettings | null = null;

function instantOf(iso: string, tz: string): Ms {
  const wall = WALL.exec(iso);
  const at = wall ? atMin(wall[1], Number(wall[2]) * 60 + Number(wall[3]), tz) + Number(wall[4] ?? 0) * 1000 : Date.parse(iso);
  if (Number.isNaN(at)) throw new Error(`useTestClock: not a date: ${iso}`);
  return at;
}

/**
 * Set the current time. An `iso` string with no offset is wall clock time in `tz`, and `tz`
 * becomes the zone `dayKey()` and `minOf()` use (as if travel time were off and `tz` were home).
 * Without `tz` the phone zone is used.
 * @returns the instant that was set
 */
export function useTestClock(iso: string, tz?: string): Ms {
  const at = instantOf(iso, tz ?? deviceTz());
  if (tz) {
    savedZone ??= { travelTime: zoneStore.getState().travelTime, homeTz: zoneStore.getState().homeTz };
    zoneStore.setState({ travelTime: false, homeTz: tz });
  }
  jest.useFakeTimers({ now: at });
  clock.set(at);
  return at;
}

/** Move the clock and the fake timers forward, running timers that fall due on the way. */
export function advance(ms: number): void {
  clock.set(now() + ms);
  jest.advanceTimersByTime(ms);
}

/** Back to the real clock, real timers and the phone zone. Runs after each test by itself. */
export function resetTestClock(): void {
  clock.set(null);
  jest.useRealTimers();
  if (savedZone) zoneStore.setState(savedZone);
  savedZone = null;
}

if (typeof afterEach === 'function') afterEach(resetTestClock);
