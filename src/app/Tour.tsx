import { useEffect, useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TOUR, type TourStep } from '@/features/shell/tour';
import { haptic } from '@/lib/haptics';
import { back, go } from '@/lib/routes';
import { setSettings } from '@/lib/settings';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { BrandMark, Btn, Hero, Icon, Press, Screen, T } from '@/ui';

/** The step's icon in an ink coin. It pops in when its page shows, then bobs. */
function Coin({ icon, mark, active }: { icon: TourStep['icon']; mark?: boolean; active: boolean }) {
  const reduce = useReducedMotion();
  const pop = useSharedValue(active ? 1 : 0.6);
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduce) { pop.value = 1; return; }
    pop.value = active ? withSpring(1, { damping: 7, stiffness: 160 }) : withTiming(0.6, { duration: 160 });
    bob.value = active ? withRepeat(withSequence(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) })), -1) : withTiming(0);
  }, [active, reduce, pop, bob]);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }, { translateY: -6 * bob.value }, { rotate: `${-6 + 12 * bob.value}deg` }] }));
  return (
    <Animated.View style={[{ width: 84, height: 84, borderRadius: 28, backgroundColor: ON_HERO, alignItems: 'center', justifyContent: 'center' }, a]}>
      {mark ? <BrandMark size={58} /> : <Icon name={icon} size={44} color="#fbf8f1" />}
    </Animated.View>
  );
}

/**
 * The first-run tour. Six pages you swipe or tap through, one per tab and one for settings.
 * It opens once after setup and again from Settings, "Take the tour". Skip leaves at any point.
 */
export default function Tour() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  // On a desktop browser the tour sits in a column, so a page is as wide as the pager, not the window.
  const [box, setBox] = useState(0);
  const width = box || win.width;
  const pager = useRef<ScrollViewInstance>(null);
  const [i, setI] = useState(0);
  const last = i === TOUR.length - 1;

  // Opening the tour counts as seeing it, so it never pops up on its own again.
  useEffect(() => { setSettings({ tourSeen: true }); }, []);
  const leave = () => back('Main');
  const goTo = (n: number) => {
    const next = Math.max(0, Math.min(TOUR.length - 1, n));
    setI(next);
    pager.current?.scrollTo({ x: next * width, animated: true });
  };
  const settled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const n = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    if (n !== i) { setI(n); haptic.tap(); }
  };

  return (
    <Screen scroll={false} style={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 8, minHeight: 52 }}>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${i + 1} of ${TOUR.length}`} accessibilityValue={{ min: 1, max: TOUR.length, now: i + 1 }} style={{ flex: 1, flexDirection: 'row', gap: 6 }}>
          {TOUR.map((s, n) => <View key={s.id} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n <= i ? c.ink : c.line }} />)}
        </View>
        <Press onPress={leave} accessibilityRole="button" accessibilityLabel="Skip the tour" style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center' }}>
          <T w={600} color="sub">Skip</T>
        </Press>
      </View>

      <ScrollView ref={pager} testID="tour-pager" onLayout={(e) => setBox(e.nativeEvent.layout.width)} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={settled} style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
        {TOUR.map((s, n) => (
          <ScrollView key={s.id} style={{ width }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16, gap: 16 }} showsVerticalScrollIndicator={false}>
            <Hero bg={HERO[s.hero]} pad={22} tilt={n % 2 ? 1.2 : -1.2}>
              <Coin icon={s.icon} mark={s.mark} active={n === i} />
              <T size={15} lh={20} w={700} style={{ marginTop: 18, letterSpacing: 1.2, textTransform: 'uppercase' }}>{s.kicker}</T>
              <T size={32} lh={36} w={800} title em={-0.02} accessibilityRole="header" style={{ marginTop: 4 }}>{s.title}</T>
            </Hero>
            <T size={18} lh={26}>{s.body}</T>
            <View style={{ borderRadius: 24, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, paddingHorizontal: 14 }}>
              {s.features.map((f, k) => (
                <Press key={f.name} onPress={() => go(f.to as never)} accessibilityRole="button" accessibilityLabel={`${f.name}. ${f.line} Open it`}
                  style={{ minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: k ? 1 : 0, borderTopColor: c.line }}>
                  <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={f.icon} size={22} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T lh={22} w={600}>{f.name}</T>
                    <T size={14} lh={19} color="sub">{f.line}</T>
                  </View>
                  <Icon name="go" size={18} color="sub" />
                </Press>
              ))}
            </View>
          </ScrollView>
        ))}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12 + insets.bottom }}>
        {i > 0 ? <Btn kind="s" label="Back" onPress={() => goTo(i - 1)} style={{ flex: 1 }} /> : null}
        <Btn label={last ? 'Let’s go' : 'Next'} onPress={() => (last ? leave() : goTo(i + 1))} style={{ flex: 2 }} />
      </View>
    </Screen>
  );
}
