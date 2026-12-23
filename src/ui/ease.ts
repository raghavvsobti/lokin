import { Easing } from 'react-native-reanimated';

/**
 * The curves the kit uses. Some test files replace reanimated's `Easing` with a thin fake, so each curve
 * falls back to `undefined` (reanimated's default curve) when the real one is missing.
 */
type Curve = (t: number) => number;
type Maker = (c: Curve) => Curve;
const E = Easing as unknown as { out?: Maker; in?: Maker; inOut?: Maker; cubic?: Curve; sin?: Curve; linear?: Curve; bezier?: (a: number, b: number, c: number, d: number) => unknown } | undefined;
const make = (m: Maker | undefined, c: Curve | undefined): Curve | undefined => (typeof m === 'function' && typeof c === 'function' ? m(c) : undefined);

export const EASE_OUT = make(E?.out, E?.cubic);
export const EASE_IN = make(E?.in, E?.cubic);
export const EASE_SINE = make(E?.inOut, E?.sin);
export const EASE_LINEAR: Curve | undefined = typeof E?.linear === 'function' ? E.linear : undefined;

const bez = (a: number, b: number, c: number, d: number) => (typeof E?.bezier === 'function' ? E.bezier(a, b, c, d) as ReturnType<typeof Easing.bezier> : undefined);
/** Something arriving on its own: quick at first, then it settles. */
export const EASE_ARRIVE = bez(0.23, 1, 0.32, 1);
/** Something driving from one place to another: it pulls away, then brakes. */
export const EASE_DRIVE = bez(0.45, 0, 0.15, 1);
