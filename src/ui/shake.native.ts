import { runOnJS, SensorType, useAnimatedReaction, useAnimatedSensor, useSharedValue } from 'react-native-reanimated';

import { isShake } from './sand';

/** Calls `onShake` when the phone is shaken, at most once every 1.5 seconds, while `on` is true. */
export function useShake(onShake: () => void, on = true): void {
  const sensor = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 60 });
  const prev = useSharedValue({ x: 0, y: 0, z: 0, ready: false });
  const last = useSharedValue(0);
  useAnimatedReaction(
    () => sensor.sensor.value,
    (a) => {
      'worklet';
      const hit = prev.value.ready && isShake(prev.value, a);
      prev.value = { x: a.x, y: a.y, z: a.z, ready: true };
      if (!hit || !on) return;
      const t = Date.now();
      if (t - last.value < 1500) return;
      last.value = t;
      runOnJS(onShake)();
    },
    [on, onShake],
  );
}
