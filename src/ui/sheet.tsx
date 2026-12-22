import { useLockCover } from '@/lib/lock';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSettings } from '@/lib/settings';
import { useTheme } from '@/theme';
import { EASE_IN, EASE_OUT } from './ease';
import { keyboardBehavior } from './keyboard';

import { Card } from './kit';
import { sheetVerdict } from './motion';
import { T } from './text';

const RISE = { damping: 22, stiffness: 240, mass: 0.9 } as const;
const SETTLE = { damping: 18, stiffness: 320, mass: 0.7 } as const;
const LEAVE_MS = 180;

/**
 * Bottom sheet frame: a scrim that fades in (tap to close) and a card with a grab handle and a title.
 * It springs up from the bottom. Drag the handle or the title down to dismiss, or drag the body down when all of it fits without scrolling: past 120 px or a quick
 * flick it leaves, otherwise it springs back. Reduce motion: a plain fade, no drag travel.
 * Used by `MonthField` and `ConfirmSheet`.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const lockCover = useLockCover();
  const insets = useSafeAreaInsets();
  // A desktop browser shows the sheet as a centred dialog.
  const win = useWindowDimensions();
  const classic = useSettings((s) => s.webLayout) === 'classic';
  const wide = Platform.OS === 'web' && win.width >= (classic ? 960 : 600);
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { height } = useWindowDimensions();
  // The body gets what the frame really has left, measured. Percentages and flex shrink do not hold
  // through the card on Android, and a long sheet ran under the navigation bar.
  const [frame, setFrame] = useState(height);
  const [head, setHead] = useState(57);
  const padV = wide && !classic ? 16 : 12;
  const bodyMax = Math.max(120, frame - insets.top - insets.bottom - 24 - head - padV * 2 - 8 - 8);
  const y = useSharedValue(reduce ? 0 : height);
  const fade = useSharedValue(0);
  const leaving = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const close = useRef(onClose);
  close.current = onClose;
  const room = useRef(height);
  room.current = height;
  // A body that scrolls keeps every drag for its own scroll. The sheet and the scroll fought over the same finger and the scroll lost: it felt frozen.
  const fits = useRef(true);
  const box = useRef({ view: 0, content: 0 });
  const [scrolls, setScrolls] = useState(false);
  const size = (next: Partial<{ view: number; content: number }>) => {
    box.current = { ...box.current, ...next };
    const now = box.current.content <= box.current.view + 1;
    fits.current = now;
    setScrolls(!now);
  };
  const still = useRef(reduce);
  still.current = reduce;

  useEffect(() => {
    if (!open) return;
    y.value = reduce ? 0 : height;
    fade.value = 0;
    fade.value = withTiming(1, { duration: reduce ? 160 : 220, easing: EASE_OUT });
    if (!reduce) y.value = withSpring(0, RISE);
  }, [open, reduce, height, y, fade]);
  useEffect(() => () => clearTimeout(leaving.current), []);

  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !still.current,
    onMoveShouldSetPanResponder: (_e, g) => !still.current && Math.abs(g.dy) > 4,
    onPanResponderMove: (_e, g) => { y.value = g.dy > 0 ? g.dy : g.dy / 6; },
    onPanResponderRelease: (_e, g) => {
      if (sheetVerdict(g.dy, g.vy) === 'dismiss') {
        y.value = withTiming(room.current, { duration: LEAVE_MS, easing: EASE_IN });
        fade.value = withTiming(0, { duration: LEAVE_MS });
        leaving.current = setTimeout(() => close.current(), LEAVE_MS);
      } else {
        y.value = withSpring(0, SETTLE);
      }
    },
    onPanResponderTerminate: () => { y.value = withSpring(0, SETTLE); },
  }), [y, fade]);

  // A downward drag on the body also closes the sheet, but only when the body has nothing to scroll. It claims
  // the move, never the start, so taps on buttons inside keep working.
  const bodyPan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_e, g) => !still.current && fits.current && g.dy > 10 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
    onPanResponderMove: (_e, g) => { y.value = g.dy > 0 ? g.dy : 0; },
    onPanResponderRelease: (_e, g) => {
      if (sheetVerdict(g.dy, g.vy) === 'dismiss') {
        y.value = withTiming(room.current, { duration: LEAVE_MS, easing: EASE_IN });
        fade.value = withTiming(0, { duration: LEAVE_MS });
        leaving.current = setTimeout(() => close.current(), LEAVE_MS);
      } else {
        y.value = withSpring(0, SETTLE);
      }
    },
    onPanResponderTerminate: () => { y.value = withSpring(0, SETTLE); },
  }), [y, fade]);

  const scrim = useAnimatedStyle(() => ({ opacity: fade.value }));
  const lift = useAnimatedStyle(() => ({ opacity: reduce ? fade.value : 1, transform: [{ translateY: y.value }] }));

  return (
    <Modal visible={open && !lockCover} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={keyboardBehavior()} style={{ flex: 1 }}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' }, scrim]} />
        <Pressable testID="sheet-frame" onLayout={(e) => setFrame(e.nativeEvent.layout.height)} onPress={onClose} accessibilityLabel="Close" style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', padding: 12, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }}>
          <Animated.View style={[{ width: '100%', maxWidth: wide && !classic ? 560 : 480, maxHeight: '100%', alignSelf: 'center' }, lift]}>
            <Pressable onPress={() => undefined} accessible={false} style={{ width: '100%', flexShrink: 1 }}>
              <Card shell padH={wide && !classic ? 28 : 20} padV={padV} style={{ gap: 8, flexShrink: 1 }}>
                <View {...pan.panHandlers} onLayout={(e) => setHead(e.nativeEvent.layout.height)} style={{ gap: 8 }}>
                  <View testID="sheet-handle" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ minHeight: 24, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.line }} />
                  </View>
                  <T size={20} lh={25} w={600} title accessibilityRole="header">{title}</T>
                </View>
                <View testID="sheet-body-pan" {...bodyPan.panHandlers} style={{ flexShrink: 1 }}>
                  <ScrollView testID="sheet-body" onLayout={(e) => size({ view: e.nativeEvent.layout.height })} onContentSizeChange={(_w, h) => size({ content: h })} nestedScrollEnabled overScrollMode="always" style={{ flexGrow: 0, flexShrink: 1, maxHeight: bodyMax }} contentContainerStyle={{ gap: 16, paddingTop: 8, paddingBottom: 8 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={scrolls} persistentScrollbar={scrolls}>
                    {children}
                  </ScrollView>
                </View>
              </Card>
            </Pressable>
          </Animated.View>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
