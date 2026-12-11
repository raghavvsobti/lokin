/** Web and tests: no confetti. Native throws it with Skia (Confetti.native.tsx). */
export type ConfettiProps = { /** Goes up by one for every burst. 0 draws nothing. */ burstKey: number; origin: { x: number; y: number } };

export function Confetti(_: ConfettiProps) {
  return null;
}
