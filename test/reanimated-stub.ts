/** Reanimated for jest: plain views, values that land at once, no motion. */
import { ScrollView, Text, View } from 'react-native';

const value = <T,>(v: T) => ({ value: v });
const Animated = { View, Text, ScrollView, createAnimatedComponent: <C,>(c: C): C => c };

const stub = {
  __esModule: true,
  default: Animated,
  ...Animated,
  useSharedValue: value,
  useDerivedValue: (fn: () => unknown) => ({ value: fn() }),
  useAnimatedStyle: (fn: () => unknown) => fn(),
  useAnimatedProps: (fn: () => unknown) => fn(),
  useReducedMotion: () => false,
  withSpring: (v: unknown) => v,
  withTiming: (v: unknown) => v,
  withRepeat: (v: unknown) => v,
  withSequence: (...v: unknown[]) => v[v.length - 1],
  withDelay: (_d: number, v: unknown) => v,
  cancelAnimation: () => undefined,
  runOnJS: (fn: unknown) => fn,
  useFrameCallback: () => ({ setActive: () => undefined, isActive: false }),
  useAnimatedSensor: () => ({ sensor: { value: { x: 0, y: 0, z: 0 } }, unregister: () => undefined }),
  useAnimatedReaction: () => undefined,
  useAnimatedScrollHandler: () => () => undefined,
  useAnimatedRef: () => ({ current: null }),
  measure: () => null,
  SensorType: { ACCELEROMETER: 1, GYROSCOPE: 2, GRAVITY: 3, MAGNETIC_FIELD: 4, ROTATION: 5 },
  Easing: { linear: (t: number) => t, ease: (t: number) => t, quad: (t: number) => t, cubic: (t: number) => t, sin: (t: number) => t, inOut: () => (t: number) => t, out: () => (t: number) => t, in: () => (t: number) => t, bezier: () => (t: number) => t },
};
export = stub;
