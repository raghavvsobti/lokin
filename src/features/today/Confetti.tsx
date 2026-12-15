/** Web and tests: no confetti. Native throws it with Skia (Confetti.native.tsx). */
export type ConfettiProps = { /** Goes up by one for every burst. 0 draws nothing. */ burstKey: number; origin: { x: number; y: number }; /** A worn confetti style from the Spark shop, such as `confetti:stars`. Missing is the classic one. */ style?: string | null };

export function Confetti(_: ConfettiProps) {
  return null;
}
