import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';

import { endOf, spanOf } from '@/features/habits/span';
import { formatTime } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { Art, Flame, T, useBreakpoint } from '@/ui';

import { BLUE_FLAME } from './glyphs';
import { useGrindLook } from './look';
import type { RoadProps, RoadStop } from './Road';
import { travel } from './road';
import { ASPHALT, EDGE, inkOn, LIT, skyAt, skyLayers, skyLookOf, type SkyLook } from './road-art';
import { Mover, StopDot } from './roadParts';
import { stopLabel, Tag } from './RoadFull';
import { rangeText, spanText } from './timeline';

const DARK = '#17140f';
const CREAM = '#fbf8f1';
const DRIVE_H = 74;

/** A bought sky, seen through the right side of a band. The words keep the left. */
function BandSky({ look, h }: { look: SkyLook; h: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 190, overflow: 'hidden' }}>
      <Svg width={190} height={h}>
        {skyLayers(look, 190, h).map((l, i) => (l.t === 'path' ? <Path key={i} d={l.d} stroke={l.color} strokeOpacity={l.opacity} strokeWidth={l.width} strokeLinecap="round" fill="none" />
          : l.t === 'rect' ? <Rect key={i} x={l.x} y={l.y} width={l.w} height={l.h} fill={l.color} opacity={l.opacity} />
            : <Line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.color} strokeOpacity={l.opacity} strokeWidth={l.width} strokeLinecap="round" />))}
      </Svg>
    </View>
  );
}

/** A short stretch of road between two bands. The traveler is as far along it as the clock is. */
function Drive({ t, sky, nowMin, traveler, blue, onPress }: { t: number; sky: string; nowMin: number; traveler: RoadProps['traveler']; blue: boolean; onPress: () => void }) {
  const [w, setW] = useState(360);
  const x = 40 + t * (w - 80);
  return (
    <View onLayout={(e) => { const v = Math.round(e.nativeEvent.layout.width); if (v > 0) setW(v); }} style={{ height: DRIVE_H, backgroundColor: sky }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 16, height: 30, backgroundColor: EDGE }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 18.5, height: 25, backgroundColor: ASPHALT }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: x, top: 18.5, height: 25, backgroundColor: LIT }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 30, borderTopWidth: 2, borderStyle: 'dashed', borderColor: EDGE, opacity: 0.8 }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: Math.min(w - 112, Math.max(8, x - 52)), top: 53, width: 104, borderRadius: 10, paddingVertical: 1, backgroundColor: DARK, alignItems: 'center' }}>
        <T size={12} lh={16} w={700} color={CREAM} maxFontSizeMultiplier={1.2}>{`Now ${formatTime(nowMin)}`}</T>
      </View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Now ${formatTime(nowMin)}`} accessibilityHint="Says where your day stands."
        style={{ position: 'absolute', left: x - 28, top: 3, width: 56, height: 56 }}>
        <Mover kind={traveler} deg={-90} />
      </Pressable>
      {blue ? (
        <View accessible accessibilityLabel="Blue flame. Three on time in a row." pointerEvents="none" style={{ position: 'absolute', left: x + 24, top: 0 }}><Art xml={BLUE_FLAME} w={24} h={28} viewBox="0 0 24 28" /></View>
      ) : null}
    </View>
  );
}

function Band({ s, look, mark, nowMin, onTick, onOpen, onHold }: { s: RoadStop; look: SkyLook | null; mark: RoadProps['mark']; nowMin: number; onTick: () => void; onOpen: () => void; onHold?: () => void }) {
  const [h, setH] = useState(88);
  const sky = skyAt(s.h.time);
  const ink = inkOn(sky);
  const now = s.phase === 'now';
  const done = s.phase === 'done';
  const veil = look ? { alignSelf: 'flex-start' as const, backgroundColor: `${sky}c8`, borderRadius: 12, marginHorizontal: -6, paddingHorizontal: 6 } : null;
  const status = s.phase === 'missed' ? 'Missed. Still counts if you tick it.' : now ? `ends in ${spanText(endOf(s.h) - nowMin)}` : s.phase === 'next' ? `in ${spanText(s.h.time - nowMin)}` : null;
  return (
    <View onLayout={(e) => setH(Math.ceil(e.nativeEvent.layout.height))} style={{ backgroundColor: sky, flexDirection: 'row', alignItems: 'center' }}>
      {look ? <BandSky look={look} h={h} /> : null}
      <Pressable onPress={onOpen} onLongPress={onHold} accessibilityRole="button" accessibilityLabel={stopLabel(s)} accessibilityHint={onHold ? 'Hold for more' : undefined}
        style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: done ? 64 : now ? 150 : 82, justifyContent: 'center', paddingLeft: 20, paddingRight: 8, paddingVertical: now ? 16 : 9, opacity: pressed ? 0.75 : 1 })}>
        <View style={veil}>
          {now || s.phase === 'next' ? <View style={{ flexDirection: 'row', marginBottom: 3 }}><Tag label={now ? 'Now' : 'Next'} bg={ink} fg={sky} /></View> : null}
          <T title size={now ? 38 : done ? 20 : 23} lh={now ? 42 : done ? 25 : 28} w={700} color={ink}>{s.h.name}</T>
          <T size={14} lh={19} w={500} color={ink}>{`${rangeText(s.h)}, ${spanText(spanOf(s.h))}`}</T>
          {s.extra ? <T size={14} lh={19} w={600} color={ink}>{s.extra}</T> : null}
          {status ? <T size={now ? 17 : 14} lh={now ? 23 : 19} w={700} color={ink}>{status}</T> : null}
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, ...(look ? { backgroundColor: `${sky}c8`, borderRadius: 12, paddingHorizontal: 5 } : null) }}>
        <Flame size={20} lit />
        <T w={700} color={ink} style={{ minWidth: 20 }}>{String(s.days)}</T>
      </View>
      <View style={{ width: 56, height: 56, marginHorizontal: 12 }}>
        <StopDot big h={s.h} phase={s.phase} mark={mark} p={{ x: 28, y: 28 }} onTick={onTick} />
      </View>
    </View>
  );
}

/** The day as bands of sky, each in the colour of its own hour. The traveler drives between them. */
export function RoadBands({ stops, nowMin, traveler, mark, onTick, onOpen, onHold, onTraveler }: RoadProps) {
  const look = skyLookOf(useGrindLook((s) => s.sky ?? null));
  const game = useStat('spark.summary');
  const phone = useBreakpoint() === 'phone';
  const pos = travel(stops.map((s) => s.h), nowMin);
  const drive = <Drive key="drive" t={pos.t} sky={skyAt(nowMin)} nowMin={nowMin} traveler={traveler} blue={!!game?.blueFlame && !game.quiet} onPress={onTraveler} />;
  return (
    <View testID="road-bands" style={{ marginHorizontal: phone ? -16 : 0, borderRadius: 28, overflow: 'hidden' }}>
      {stops.flatMap((s, i) => [
        i === pos.k ? drive : null,
        <Band key={s.h.id} s={s} look={look} mark={mark} nowMin={nowMin} onTick={() => onTick(s.h.id)} onOpen={() => onOpen(s.h.id)} onHold={onHold ? () => onHold(s.h.id) : undefined} />,
      ])}
      {pos.k >= stops.length ? drive : null}
    </View>
  );
}
