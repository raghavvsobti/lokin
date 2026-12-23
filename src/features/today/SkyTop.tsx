import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Mascot, useMood } from '@/features/flame';
import type { Phase } from '@/features/habits/span';
import { tierLabel } from '@/features/spark/levels';
import { count, formatDay, formatTime, plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import type { Day } from '@/lib/time';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { HeaderKeys, Icon, Press, T } from '@/ui';
import { useFocused } from '@/ui/focus';

import { focusOf, skyLook, skySlots, slotAt, type SkyLook } from './skyTop';
import type { Part } from './voice';

/** Artboards: design/today-sky (MainSky, MainSkyNight, MainSkyWide) */

const CREAM = '#fbf8f1';
/** How far the cards climb onto the hill. */
const LAP = 34;
const STARS = [[0.05, 0.3], [0.14, 0.07], [0.27, 0.52], [0.36, 0.2], [0.44, 0.62], [0.55, 0.34], [0.63, 0.1], [0.71, 0.5], [0.8, 0.27], [0.88, 0.6], [0.95, 0.4], [0.09, 0.66], [0.5, 0.05], [0.76, 0.02]] as const;

export type SkyStop = { h: { id: string; name: string; time: number }; phase: Phase; days: number };
export type SkyNext = { line: string; title: string; action: string; label: string; onPress: () => void };
export type SkyTopProps = {
  /** Desktop browser: bigger type, a row of cards, times under the stops. */
  wide: boolean;
  part: Part; day: Day; head: string; line: string;
  stops: SkyStop[]; done: number; shown: number; story: string;
  mode: string | null; streak: number; lit: boolean; next: SkyNext;
  /** The + key. Left out where the row is too tight for it. */
  add: boolean;
  bubbleRef: Ref<ComponentRef<typeof Pressable>>;
  /** Flick opens the chat. False when the person switched the Flick button off. */
  chat: boolean;
  onTick: (id: string) => void; onOpen: (id: string) => void; onHold: (id: string) => void;
};

/** The look of the sky right now, for the strip behind the clock as well. */
export function useSkyLook(part: Part): SkyLook {
  const { dark } = useTheme();
  return skyLook(part, HERO, dark);
}

/**
 * The Sky top of Today. The sky is the header: the habits stand along the sun's path, the sun marks
 * the one going on now, and Flick on the hill says the score. Under it, the next thing with a button.
 */
export function SkyTop(p: SkyTopProps) {
  const { dark, pro } = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [seen, setSeen] = useState(0);
  const focused = useFocused();
  const look = useSkyLook(p.part);
  const w = seen || win.width;
  // The same gutters and column the page body has under it (Screen).
  const classic = !p.wide && win.width >= 960;
  const side = p.wide ? (win.width >= 1200 ? 40 : 24) : classic ? 28 : 16;
  const most = p.wide ? 1240 : classic ? 760 : 720;
  const line = pro ? 1 : 2;
  const hill = p.wide ? 176 : 146;
  const col = { width: '100%' as const, maxWidth: most, alignSelf: 'center' as const, paddingHorizontal: side };
  return (
    <View>
      {focused ? <StatusBar style={look.ink === ON_HERO ? 'dark' : 'light'} /> : null}
      <View testID="sky-top" onLayout={(e) => { const lw = Math.round(e.nativeEvent.layout.width); if (lw > 0 && Math.abs(lw - seen) > 1) setSeen(lw); }}
        style={{ backgroundColor: look.sky, paddingTop: insets.top + (p.wide ? 26 : 12), overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, justifyContent: 'flex-end' }}>
          {look.stars ? STARS.map(([x, y], i) => <View key={i} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 70}%`, width: i % 3 ? 2 : 3, height: i % 3 ? 2 : 3, borderRadius: 2, backgroundColor: CREAM, opacity: 0.55 }} />) : null}
          <Svg width={w} height={hill}>
            <Path d={`M0 ${hill * 0.3} C${w * 0.2} 0 ${w * 0.38} ${hill * 0.1} ${w * 0.55} ${hill * 0.24} S${w * 0.86} ${hill * 0.02} ${w} ${hill * 0.16} V${hill} H0Z`} fill={look.far} />
            <Path d={`M-6 ${hill * 0.55} C${w * 0.24} ${hill * 0.26} ${w * 0.5} ${hill * 0.52} ${w * 0.7} ${hill * 0.5} S${w * 0.93} ${hill * 0.34} ${w + 6} ${hill * 0.42} V${hill + 6} H-6Z`} fill={look.near} stroke={pro ? 'none' : ON_HERO} strokeWidth={line} />
          </Svg>
        </View>
        <View style={[col, { paddingBottom: LAP }]}>
          <Bar {...p} look={look} />
          <Arc {...p} look={look} w={Math.min(w, most)} side={side} />
          <Score {...p} />
        </View>
      </View>
      <View style={[col, { marginTop: -LAP, flexDirection: p.wide ? 'row' : 'column', flexWrap: p.wide ? 'wrap' : 'nowrap', gap: p.wide ? 18 : 14 }]}>
        <NextCard next={p.next} wide={p.wide} edge={dark ? 'rgba(246,240,228,0.3)' : ON_HERO} />
        <Tiles streak={p.streak} lit={p.lit} wide={p.wide} />
      </View>
    </View>
  );
}

/** The date, the keys, and the greeting. */
function Bar({ wide, day, head, line, add, look }: SkyTopProps & { look: SkyLook }) {
  const date = formatDay(day, 'long');
  const hello = (
    <>
      <T size={wide ? 52 : 40} lh={wide ? 56 : 44} w={800} title em={-0.02} color={look.ink} accessibilityRole="header">{head}</T>
      <T size={wide ? 18 : 16} lh={wide ? 25 : 22} color={look.ink}>{wide ? `${date}. ${line}` : line}</T>
    </>
  );
  if (wide) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
        <View style={{ flexShrink: 1, minWidth: 0, gap: 4 }}>{hello}</View>
        <HeaderKeys />
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={15} lh={19} w={600} color={look.ink} style={{ flex: 1, minWidth: 0, paddingLeft: 4 }}>{date}</T>
        <HeaderKeys add={add} />
      </View>
      <View style={{ paddingHorizontal: 4, gap: 3 }}>{hello}</View>
    </View>
  );
}

/** The habits along the sun's path. Tap a stop to tick it, tap its name for its steps and note. */
function Arc({ wide, stops, look, w, side, onTick, onOpen, onHold }: SkyTopProps & { look: SkyLook; w: number; side: number }) {
  const { pro } = useTheme();
  const { fontScale } = useWindowDimensions();
  // How far down each stop's name reaches, so a name on four lines pushes the hill and never lands on Flick.
  const [feet, setFeet] = useState<Record<string, number>>({});
  const inner = Math.max(240, w - side * 2);
  const size = wide ? 50 : 38;
  const sun = wide ? 66 : 48;
  const rise = wide ? 62 : 44;
  // A name needs this much room beside its neighbours.
  const cap = Math.max(3, Math.min(wide ? 9 : 5, Math.floor(inner / ((wide ? 92 : 64) * Math.max(1, Math.min(1.6, fontScale))))));
  const focus = focusOf(stops.map((s) => s.phase));
  const slots = skySlots(stops.length, focus, cap);
  const n = slots.length;
  const each = inner / Math.max(1, n);
  const base = sun * 0.68;
  // The end stops stand far enough in for their names to sit centred under them.
  const box = Math.min(wide ? 150 : 96, each);
  const pad = Math.min(0.5, box / 2 / inner);
  const at = slots.map((_, i) => slotAt(i, n, pad, rise));
  const dots = Array.from({ length: n > 1 ? Math.round(inner / 9) : 0 }, (_, i) => slotAt((i / (Math.round(inner / 9) - 1)) * (n - 1), n, pad, rise));
  const foot = Math.max(0, ...slots.map((s) => (s.kind === 'stop' ? feet[stops[s.index]!.h.id] ?? 0 : 0)));
  if (n === 0) return <View style={{ height: wide ? 90 : 56 }} />;
  return (
    <View style={{ marginTop: wide ? 26 : 18, height: Math.max(base * 2 + rise + (wide ? 46 : 30), foot + 8) }}>
      <Svg pointerEvents="none" width={inner} height={base * 2 + rise} style={{ position: 'absolute', left: 0, top: 0 }}>
        {dots.map((d, i) => <Circle key={i} cx={d.x * inner} cy={d.y + base} r={1.3} fill={look.ink} opacity={0.75} />)}
      </Svg>
      {slots.map((slot, i) => {
        const x = at[i]!.x * inner;
        const y = at[i]!.y + base;
        const left = x - box / 2;
        if (slot.kind === 'more') {
          return (
            <Pressable key={slot.where} onPress={() => go('Routine')} accessibilityRole="link" accessibilityLabel={`${slot.count} ${slot.where === 'before' ? 'earlier' : 'later'}, open routine`}
              style={{ position: 'absolute', left, top: y - Math.max(44, size) / 2, width: box, alignItems: 'center', gap: size > 40 ? 5 : 0 }}>
              <View style={{ minWidth: 44, height: Math.max(44, size), alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ minWidth: size, height: size, borderRadius: size / 2, paddingHorizontal: 6, borderWidth: 1.5, borderColor: look.ink, backgroundColor: look.sky, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={14} lh={18} w={700} color={look.ink} maxFontSizeMultiplier={1.3}>{`+${slot.count}`}</T>
                </View>
              </View>
              <T size={wide ? 15 : 12} lh={wide ? 20 : 16} w={600} color={look.ink}>{slot.where === 'before' ? 'Earlier' : 'Later'}</T>
            </Pressable>
          );
        }
        const { h, phase, days } = stops[slot.index]!;
        const on = phase === 'done';
        const lit = slot.index === focus;
        const r = lit ? sun : size;
        const hit = Math.max(44, r);
        return (
          <View key={h.id} pointerEvents="box-none" style={{ position: 'absolute', left, top: y - hit / 2, width: box }}
            onLayout={(e) => { const to = Math.round(e.nativeEvent.layout.y + e.nativeEvent.layout.height); setFeet((f) => (f[h.id] === to ? f : { ...f, [h.id]: to })); }}>
            {lit ? <View pointerEvents="none" style={{ position: 'absolute', left: x - left - r * 0.68, top: hit / 2 - r * 0.68, width: r * 1.36, height: r * 1.36, borderRadius: r, backgroundColor: look.orb, opacity: 0.35 }} /> : null}
            <Press onPress={() => onTick(h.id)} onLongPress={() => onHold(h.id)} to={0.9} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={h.name} accessibilityHint="Hold for more"
              style={{ marginLeft: x - left - hit / 2, width: hit, height: hit, alignItems: 'center', justifyContent: 'center' }}>
              <View testID={lit ? 'sky-sun' : undefined} style={{ width: r, height: r, borderRadius: r / 2, borderWidth: pro ? 1.5 : 2, borderColor: ON_HERO, backgroundColor: lit ? look.orb : on ? (pro ? ON_HERO : HERO.butter) : CREAM, alignItems: 'center', justifyContent: 'center' }}>
                {on ? <Icon name="check" size={r * 0.56} color={pro && !lit ? CREAM : ON_HERO} sw={2.6} /> : null}
              </View>
            </Press>
            <Pressable onPress={() => onOpen(h.id)} onLongPress={() => onHold(h.id)} accessibilityRole="button"
              accessibilityLabel={`Open ${h.name}, ${formatTime(h.time)}, ${phase === 'now' ? 'now, ' : ''}${plural(days, 'day')} in a row`}
              style={{ minHeight: 44, paddingTop: lit ? r * 0.18 + 2 : hit > r ? 0 : 5 }}>
              <T size={wide ? 15 : 12} lh={wide ? 20 : 16} w={600} color={look.ink} style={{ textAlign: 'center' }}>{h.name}</T>
              {wide ? <T size={13} lh={18} color={look.ink} style={{ textAlign: 'center' }}>{phase === 'now' ? 'Now' : formatTime(h.time)}</T> : null}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/** Flick on the hill, with the day's score in a bubble. Flick opens the chat. */
function Score({ wide, done, shown, stops, story, mode, bubbleRef, chat }: SkyTopProps) {
  const { c, dark, pro } = useTheme();
  const mood = useMood();
  const size = wide ? 172 : 118;
  // Flick stands on y = 52 of a 64 grid: drop the air under the feet.
  const feet = { marginBottom: -size * 0.17, marginLeft: wide ? 0 : -14, marginRight: wide ? -8 : -12 };
  const total = stops.length;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: wide ? 0 : 2 }}>
      {chat ? (
        <Press testID="ai-bubble" onPress={() => go('Ai')} accessibilityRole="button" accessibilityLabel="Ask Flick" to={0.94} style={feet}>
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Mascot mood={mood} size={size} /></View>
        </Press>
      ) : <Mascot mood={mood} size={size} style={feet} />}
      <View style={{ flex: 1, maxWidth: wide ? 440 : undefined, marginBottom: wide ? 44 : 12, minHeight: 72, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderBottomLeftRadius: 6, borderWidth: pro ? 1 : 2, borderColor: dark ? 'rgba(246,240,228,0.3)' : ON_HERO, backgroundColor: c.card }}>
        <Pressable ref={bubbleRef} onPress={() => go('Routine')} accessibilityRole="link" accessibilityLabel={`${done} of ${total} done, open routine`}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 60, minHeight: 44, justifyContent: 'center' }}>
          {total ? <T size={wide ? 26 : 23} lh={wide ? 30 : 27} w={800} title>{`${shown} of ${total}`}</T> : null}
        </Pressable>
        {mode ? (
          <Pressable onPress={() => go('Modes')} accessibilityRole="link" accessibilityLabel={`Day mode, ${mode}`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
            <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, backgroundColor: c.fill }}><T size={13} lh={18} w={600}>{mode}</T></View>
          </Pressable>
        ) : null}
        <T size={wide ? 17 : 15} lh={wide ? 23 : 20} w={500} style={{ flexBasis: '100%', marginTop: -6, paddingBottom: 4 }}>{story}</T>
      </View>
    </View>
  );
}

function NextCard({ next, wide, edge }: { next: SkyNext; wide: boolean; edge: string }) {
  const { c, dark, pro } = useTheme();
  return (
    <View testID="sky-next" style={{ flexGrow: wide ? 2 : undefined, flexBasis: wide ? 380 : undefined, minHeight: wide ? 104 : 80, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingLeft: wide ? 24 : 18, paddingRight: wide ? 20 : 14, borderRadius: pro ? 18 : 26, borderWidth: pro ? 1 : 2, borderColor: edge, backgroundColor: c.card, boxShadow: pro ? undefined : `4px 5px 0 ${dark ? 'rgba(0,0,0,0.6)' : ON_HERO}` }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={14} lh={19} color="sub">{next.line}</T>
        <T size={21} lh={26} w={700} title>{next.title}</T>
      </View>
      <Press onPress={next.onPress} accessibilityRole="button" accessibilityLabel={next.label} to={0.95}
        style={{ minHeight: 48, minWidth: 72, paddingHorizontal: 20, borderRadius: pro ? 12 : 24, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <T size={16} lh={22} w={600} color="onink">{next.action}</T>
      </Press>
    </View>
  );
}

function Tiles({ streak, lit, wide }: { streak: number; lit: boolean; wide: boolean }) {
  const { pro } = useTheme();
  const s = useStat('spark.summary');
  const box = { flexGrow: 1, flexShrink: 1, flexBasis: wide ? 220 : 130, minHeight: wide ? 104 : 92, borderRadius: pro ? 18 : 24, paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'center' as const };
  const tiles: ReactNode = (
    <>
      <Press onPress={() => go('Streak')} accessibilityRole="link" accessibilityLabel={`Streak, ${plural(streak, 'day')}, ${lit ? 'lit' : 'not lit'}`} to={0.97} style={{ ...box, backgroundColor: HERO.butter, borderWidth: pro ? 0 : 2, borderColor: ON_HERO }}>
        <T size={34} lh={38} w={800} title color={ON_HERO}>{String(streak)}</T>
        <T size={14} lh={19} w={500} color={ON_HERO}>{lit ? 'day streak, lit' : 'day streak, not lit yet'}</T>
      </Press>
      {s && !s.quiet ? (
        <Press onPress={() => go('Spark')} accessibilityRole="button" accessibilityLabel={`Spark. Level ${s.level.level}. ${count(s.balance)} Spark.`} to={0.97} style={{ ...box, gap: 8, backgroundColor: ON_HERO, borderWidth: 1, borderColor: 'rgba(246,240,228,0.2)' }}>
          <T size={20} lh={25} w={700} title color={CREAM}>{`${count(s.balance)} Spark`}</T>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(251,248,241,0.2)', overflow: 'hidden' }}>
            <View style={{ width: `${Math.max(4, s.level.pct)}%`, height: '100%', borderRadius: 3, backgroundColor: HERO.butter }} />
          </View>
          <T size={13} lh={18} color="rgba(251,248,241,0.75)">{`${tierLabel(s.level.level)}, ${count(Math.max(0, s.level.need - s.level.into))} to go`}</T>
        </Press>
      ) : null}
    </>
  );
  return wide ? tiles : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{tiles}</View>;
}
