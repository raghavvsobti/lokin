import { Icon } from './icon';

/** Web and tests: the check icon, there at once. Android draws it stroke by stroke with Skia (tick.native.tsx). */
export function Tick({ size, color }: { size: number; color: string }) {
  return <Icon name="check" size={size} color={color} sw={2.4} />;
}
