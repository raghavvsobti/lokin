import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useTheme } from '@/theme';

const STILL = typeof process !== 'undefined' && !!process.env?.JEST_WORKER_ID;

/** Holds a title. When `on` flips true a line draws through it left to right and the text fades back. Wrapped text falls back to the plain strike. */
export function Strike({ on, lh = 22, children }: { on: boolean; lh?: number; children: (wrapped: boolean) => ReactNode }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const t = useRef(new Animated.Value(on ? 1 : 0)).current;
  const first = useRef(true);
  const [wrapped, setWrapped] = useState(false);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (STILL || reduce) { t.setValue(on ? 1 : 0); return; }
    Animated.spring(t, { toValue: on ? 1 : 0, damping: 13, stiffness: 150, mass: 0.7, useNativeDriver: true }).start();
  }, [on, t, reduce]);
  return (
    <Animated.View onLayout={(e) => setWrapped(e.nativeEvent.layout.height > lh * 1.5)} style={{ alignSelf: 'flex-start', maxWidth: '100%', opacity: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.5] }) }}>
      {children(wrapped)}
      {!wrapped ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: lh / 2, height: 2 }}>
          <Animated.View style={{ height: 2, borderRadius: 1, backgroundColor: c.ink, transformOrigin: 'left', transform: [{ scaleX: t }] }} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** A bouncy pop on whatever sits inside when `on` turns true. */
export function Pop({ on, children }: { on: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  const s = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (STILL || reduce || !on) return;
    s.setValue(0.6);
    Animated.spring(s, { toValue: 1, damping: 7, stiffness: 240, mass: 0.6, useNativeDriver: true }).start();
  }, [on, s, reduce]);
  return <Animated.View style={{ transform: [{ scale: s }] }}>{children}</Animated.View>;
}
