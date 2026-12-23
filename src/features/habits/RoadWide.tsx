import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type LayoutChangeEvent, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { endOf } from '@/features/habits/span';
import { formatTime, plural } from '@/lib/format';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Art, BrandMark, Flame, Icon, T } from '@/ui';
import type { IconName } from '@/ui/icon';

import { BLUE_FLAME, FLAG, FROM_ABOVE, MarkGlyph, RUNNER } from './glyphs';
import type { RoadProps, RoadStop } from './Road';
import { ASPHALT, EDGE, LIT, lum, onSky, pictureFor, skyAt } from './road-art';
import { ABOVE_END, arc, BELOW_TOP, CARD_W, curveDeg, curvePath, curveY, HORIZON, isNight, layoutWide, minX, ROAD_W, roomFor, skyX, WIDE_H, type WideGeo } from './road-wide';
import { rangeText, spanText } from './timeline';

const INK = '#17140f';
const BUTTER = '#ffe58a';
const SPARK_COLORS = ['#ffd447', '#ff5c39', '#8fe0b0', '#92c7ff', '#fbf8f1'];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
function mix(a: string, b: string, t: number): string {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${hex(lerp(p(a, 0), p(b, 0), t))}${hex(lerp(p(a, 1), p(b, 1), t))}${hex(lerp(p(a, 2), p(b, 2), t))}`;
}
/** A small fixed scatter, so stars, clouds and buildings never jump between draws. */
const SC = [0.13, 0.71, 0.38, 0.92, 0.27, 0.58, 0.84, 0.06, 0.47, 0.66, 0.19, 0.79, 0.33, 0.52, 0.97, 0.24];
const sc = (i: number) => SC[Math.abs(Math.floor(i)) % SC.length]!;

// The sparks that fly from a ticked pin: ten, each with its own heading.
const SPARKS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2 + 0.3;
  const d = 40 + (i % 3) * 12;
  return { dx: Math.round(Math.cos(a) * d), dy: Math.round(Math.sin(a) * d - 8), rot: (i * 97) % 360 };
});

const CSS = `
[data-rw] { --rw-ease: cubic-bezier(.2,.7,.2,1); }
@keyframes rw-far { from { transform: translate3d(0,0,0) } to { transform: translate3d(-70px,0,0) } }
@keyframes rw-near { from { transform: translate3d(0,0,0) } to { transform: translate3d(-120px,0,0) } }
@keyframes rw-cloud { from { transform: translate3d(0,0,0) } to { transform: translate3d(180px,0,0) } }
@keyframes rw-twinkle { 0%,100% { opacity: .2 } 50% { opacity: 1 } }
@keyframes rw-lane { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -64 } }
@keyframes rw-hum { 0%,100% { transform: translate3d(0,0,0) } 50% { transform: translate3d(0,-2px,0) } }
@keyframes rw-hop { 0%,100% { transform: translate3d(0,0,0) rotate(-4deg) } 50% { transform: translate3d(0,-4px,0) rotate(4deg) } }
@keyframes rw-ring { 0% { opacity: .6; transform: scale(.8) } 100% { opacity: 0; transform: scale(1.8) } }
@keyframes rw-glow { 0%,100% { opacity: .75; transform: scale(1) } 50% { opacity: 1; transform: scale(1.08) } }
@keyframes rw-pop { 0% { transform: scale(1) } 35% { transform: scale(1.45) } 65% { transform: scale(.92) } 100% { transform: scale(1) } }
@keyframes rw-wave { 0% { opacity: .9; transform: scale(.5) } 100% { opacity: 0; transform: scale(2.6) } }
${SPARKS.map((s, i) => `@keyframes rw-s${i} { 0% { opacity: 1; transform: translate3d(0,0,0) rotate(0) scale(1) } 100% { opacity: 0; transform: translate3d(${s.dx}px,${s.dy + 14}px,0) rotate(${s.rot}deg) scale(.4) } }`).join('\n')}
.rw-far { animation: rw-far 110s linear infinite alternate; will-change: transform }
.rw-near { animation: rw-near 80s linear infinite alternate; will-change: transform }
.rw-cloud { animation: rw-cloud 140s linear infinite alternate; will-change: transform }
.rw-star { animation: rw-twinkle 3.2s ease-in-out infinite }
.rw-lane { animation: rw-lane 2.2s linear infinite }
.rw-hum { animation: rw-hum .35s ease-in-out infinite }
.rw-hop { animation: rw-hop .5s ease-in-out infinite }
.rw-ring { animation: rw-ring 2.2s ease-out infinite }
.rw-glow { animation: rw-glow 5s ease-in-out infinite; transform-origin: center }
.rw-pop { animation: rw-pop .55s var(--rw-ease) }
.rw-wave { animation: rw-wave .7s ease-out forwards }
.rw-spark { position: absolute; left: 50%; top: 50%; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 2px; pointer-events: none; animation-duration: .7s; animation-timing-function: cubic-bezier(.1,.7,.3,1); animation-fill-mode: forwards }
${SPARKS.map((_, i) => `.rw-s${i} { animation-name: rw-s${i} }`).join('\n')}
.rw-lift { transition: transform .15s ease }
.rw-pin:hover .rw-lift, .rw-pin:focus-within .rw-lift, .rw-lcard:hover .rw-lift, .rw-lcard:focus-within .rw-lift { transform: translate3d(0,-2px,0) }
.rw-glide { transition: transform 1.6s var(--rw-ease) }
[data-rw] [tabindex]:focus-visible { outline: 3px solid #3d8bff !important; outline-offset: 2px }
[data-rw-scroll] { scrollbar-width: thin; scrollbar-color: rgba(120,120,120,.55) transparent }
[data-rw-scroll]::-webkit-scrollbar { height: 8px }
[data-rw-scroll]::-webkit-scrollbar-thumb { background: rgba(120,120,120,.5); border-radius: 4px }
[data-rw-paused] * { animation-play-state: paused !important }
@media (prefers-reduced-motion: reduce) {
  [data-rw] *, [data-rw] { animation: none !important; transition: none !important }
}
`;

/** The hills as one closed outline: a few slow waves, `width` wide, standing on `floor`. */
function hillPath(width: number, floor: number, base: number, amp: number, wave: number, seed: number): string {
  const step = 24;
  let d = `M0 ${floor}`;
  for (let x = 0; x <= width + step; x += step) {
    const y = base - amp * (0.55 * Math.sin(x / wave + seed) + 0.3 * Math.sin(x / (wave * 0.43) + seed * 2.1) + 0.15 * Math.sin(x / (wave * 0.19) + seed * 3.7) + 0.7);
    d += `L${x} ${Math.round(y * 10) / 10}`;
  }
  return `${d}L${width + step} ${floor}Z`;
}

type Building = { x: number; w: number; h: number };
function skyline(width: number): Building[] {
  const out: Building[] = [];
  let x = 0;
  for (let i = 0; x < width; i++) {
    const w = 26 + Math.round(sc(i * 3) * 34);
    out.push({ x, w, h: 22 + Math.round(sc(i * 5 + 1) * 40) });
    x += w + 2 + Math.round(sc(i) * 6);
  }
  return out;
}

const rgbOf = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** A moving average over a row of '#rrggbb' colours. */
function soften(cols: string[], r: number): string[] {
  const px = cols.map(rgbOf);
  return px.map((_, i) => {
    const part = px.slice(Math.max(0, i - r), i + r + 1);
    const ch = (k: 0 | 1 | 2) => Math.round(part.reduce((a, p) => a + p[k], 0) / part.length).toString(16).padStart(2, '0');
    return `#${ch(0)}${ch(1)}${ch(2)}`;
  });
}

/** Everything painted behind the pins. It is decoration: still for the screen reader, moving with CSS only. */
function Backdrop({ geo, nowMin, trail, height, off }: { geo: WideGeo; nowMin: number; trail: number; height: number; off: number }) {
  const W = geo.width;
  const H = height;
  const HZ = HORIZON + off;
  const samples = Math.max(8, Math.min(72, Math.round(W / 40)));
  const xsamp = Array.from({ length: samples + 1 }, (_, i) => (W * i) / samples);
  // Stops are not spaced by the clock, so a short sunset would show as a hard stripe: blend each
  // sample with its neighbours and the day melts from dawn to night across the road.
  const sky = soften(xsamp.map((x) => skyX(geo, x)), Math.max(2, Math.round(samples / 5)));
  const ground = sky.map((s) => mix(s, '#3f7a4c', 0.5));
  const far = sky.map((s) => mix(s, '#26405a', 0.38));
  const near = sky.map((s) => mix(s, '#0f1424', 0.62));
  const stars = useMemo(() => {
    const out: { x: number; y: number; r: number; d: number }[] = [];
    const n = Math.min(90, Math.floor(W / 22));
    for (let i = 0; i < n; i++) {
      const x = ((i + sc(i * 7)) * W) / n;
      if (!isNight(minX(geo, x))) continue;
      out.push({ x, y: 8 + sc(i * 3 + 2) * (HZ - 50), r: 0.8 + sc(i * 5) * 1.2, d: sc(i * 11) * 3.2 });
    }
    return out;
  }, [geo, W]);
  const clouds = useMemo(() => {
    const out: { x: number; y: number; s: number; o: number }[] = [];
    for (let x = 60 + sc(1) * 160, i = 0; x < W + 40; x += 340 + sc(i * 3) * 260, i++) out.push({ x: x - 200, y: 12 + sc(i * 5) * 36, s: 0.7 + sc(i * 7) * 0.7, o: 0.18 + 0.7 * lum(skyX(geo, Math.min(W, Math.max(0, x)))) });
    return out;
  }, [geo, W]);
  const FW = W + 200;
  const NW = W + 360;
  const buildings = useMemo(() => skyline(NW), [NW]);
  const body = arc(nowMin);
  const bodyY = HZ - 30 - body.lift * 96;
  const road = useMemo(() => curvePath(-20, W + 20, off), [W, off]);
  const gradient = (id: string, stops: string[]) => (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={W} y2={0}>
      {stops.map((c, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />)}
    </linearGradient>
  );
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', pointerEvents: 'none' }}>
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
        <defs>
          {gradient('rw-sky', sky)}
          {gradient('rw-ground', ground)}
          <linearGradient id="rw-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".16" /><stop offset=".85" stopColor="#fff" stopOpacity=".14" /></linearGradient>
          <linearGradient id="rw-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".28" /></linearGradient>
        </defs>
        <rect x={0} y={0} width={W} height={HZ + 2} fill="url(#rw-sky)" />
        <rect x={0} y={0} width={W} height={HZ + 2} fill="url(#rw-haze)" />
        <rect x={0} y={HZ} width={W} height={H - HZ} fill="url(#rw-ground)" />
        <rect x={0} y={HZ + 60} width={W} height={H - HZ - 60} fill="url(#rw-dusk)" />
        {stars.map((s, i) => <circle key={i} className="rw-star" cx={s.x} cy={s.y} r={s.r} fill="#fff8dc" style={{ animationDelay: `-${s.d}s` }} />)}
      </svg>

      {/* The sun by day and the moon by night, high on an arc by the clock, over where the traveler is. */}
      <div className="rw-glow" style={{ position: 'absolute', left: geo.nowX - 40, top: bodyY - 40, width: 80, height: 80 }}>
        <svg width={80} height={80} viewBox="0 0 80 80">
          {body.moon ? (
            <>
              <circle cx={40} cy={40} r={30} fill="#fff8dc" opacity={0.16} />
              <circle cx={40} cy={40} r={14} fill="#fff8dc" />
              <circle cx={46} cy={36} r={12.5} fill={skyX(geo, geo.nowX)} />
            </>
          ) : (
            <>
              <circle cx={40} cy={40} r={36} fill="#fff3b0" opacity={0.22} />
              <circle cx={40} cy={40} r={24} fill="#fff3b0" opacity={0.4} />
              <circle cx={40} cy={40} r={14} fill="#fff7c9" />
            </>
          )}
        </svg>
      </div>

      {clouds.map((c, i) => (
        <div key={i} className="rw-cloud" style={{ position: 'absolute', left: c.x, top: c.y, animationDelay: `-${i * 17}s` }}>
          <svg width={96 * c.s} height={34 * c.s} viewBox="0 0 96 34" style={{ opacity: c.o }}>
            <path d="M14 30a11 11 0 0 1 2-21.800A16 16 0 0 1 47 6a13 13 0 0 1 23 6 11 11 0 0 1 12 18z" fill="#fff" />
          </svg>
        </div>
      ))}

      <svg className="rw-far" width={FW} height={HZ + 4} style={{ position: 'absolute', left: -90, top: 0 }}>
        <defs><linearGradient id="rw-far" gradientUnits="userSpaceOnUse" x1={90} y1={0} x2={W + 90} y2={0}>{far.map((c, i) => <stop key={i} offset={i / (far.length - 1)} stopColor={c} />)}</linearGradient></defs>
        <path d={hillPath(FW, HZ + 4, HZ - 30, 34, 120, 1.3)} fill="url(#rw-far)" />
      </svg>
      <svg className="rw-near" width={NW} height={HZ + 4} style={{ position: 'absolute', left: -150, top: 0 }}>
        <defs><linearGradient id="rw-near" gradientUnits="userSpaceOnUse" x1={150} y1={0} x2={W + 150} y2={0}>{near.map((c, i) => <stop key={i} offset={i / (near.length - 1)} stopColor={c} />)}</linearGradient></defs>
        {buildings.map((b, i) => {
          const night = isNight(minX(geo, b.x - 150)) || minX(geo, b.x - 150) >= 1110;
          return (
            <g key={i}>
              <rect x={b.x} y={HZ + 2 - b.h} width={b.w} height={b.h} fill="url(#rw-near)" />
              {night ? Array.from({ length: Math.floor(b.h / 12) }, (_, r) => Array.from({ length: Math.floor(b.w / 12) }, (_, k) => (sc(i * 13 + r * 5 + k * 3) > 0.45
                ? <rect key={`${r}-${k}`} x={b.x + 5 + k * 12} y={HZ - b.h + 8 + r * 12} width={5} height={6} fill="#ffd447" opacity={0.55 + sc(r + k) * 0.35} /> : null))) : null}
            </g>
          );
        })}
      </svg>

      {/* The road: one winding band edge to edge, the part travelled lit, lane dashes that follow the bend and slide. */}
      <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>
        <defs><clipPath id="rw-trail"><rect x={0} y={0} width={Math.max(0, trail)} height={H} /></clipPath></defs>
        <path d={road} fill="none" stroke="#17140f" strokeOpacity={0.3} strokeWidth={ROAD_W + 12} transform="translate(0 4)" />
        <path d={road} fill="none" stroke={EDGE} strokeOpacity={0.9} strokeWidth={ROAD_W + 6} />
        <path d={road} fill="none" stroke={ASPHALT} strokeWidth={ROAD_W} />
        <g clipPath="url(#rw-trail)">
          <path d={road} fill="none" stroke={LIT} strokeOpacity={0.85} strokeWidth={ROAD_W} />
          <path d={road} fill="none" stroke="#ff5c39" strokeOpacity={0.75} strokeWidth={4} />
        </g>
        <path className="rw-lane" d={road} fill="none" stroke={EDGE} strokeOpacity={0.92} strokeWidth={3.5} strokeDasharray="26 38" strokeLinecap="round" />
      </svg>
    </div>
  );
}

/** A ring of sparks and confetti that flies out of a pin the moment it is ticked. */
function Burst() {
  return (
    <div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      <div className="rw-wave" style={{ position: 'absolute', left: 4, top: 4, right: 4, bottom: 4, borderRadius: '50%', border: '3px solid #ffd447' }} />
      {SPARKS.map((_, i) => (
        <div key={i} className={`rw-spark rw-s${i}`} style={{ background: SPARK_COLORS[i % SPARK_COLORS.length], width: i % 2 ? 6 : 9, height: i % 2 ? 6 : 5, borderRadius: i % 2 ? 3 : 1 }} />
      ))}
    </div>
  );
}

/** The pin on the road for one stop: its picture, or its mark once done. Ticks it. */
function Pin({ s, x, y, hot, mark, onTick }: { s: RoadStop; x: number; y: number; hot: boolean; mark: RoadProps['mark']; onTick: () => void }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const done = s.phase === 'done';
  const missed = s.phase === 'missed';
  const [was, setWas] = useState(done);
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    if (done === was) return;
    setWas(done);
    if (done && !reduce) {
      setFresh((k) => k + 1);
      const t = setTimeout(() => setFresh(0), 800);
      return () => clearTimeout(t);
    }
  }, [done, was, reduce]);
  const size = hot ? 46 : 38;
  const sky = skyAt(s.h.time);
  const pic = pictureFor(s.h.name);
  const tint = onSky(sky);
  return (
    <div className="rw-pin" style={{ position: 'absolute', left: x - 28, top: y - 28, width: 56, height: 56 }}>
      <div className="rw-lift" style={{ width: 56, height: 56 }}>
        <Pressable onPress={onTick} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${done ? 'Untick' : 'Tick'} ${s.h.name}`}
          style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
          {hot && !done ? <div className="rw-ring" style={{ position: 'absolute', left: 5, top: 5, width: 46, height: 46, borderRadius: 23, background: LIT, pointerEvents: 'none' }} /> : null}
          <div key={fresh} className={fresh ? 'rw-pop' : undefined} style={{ width: size, height: size }}>
            <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center',
              borderColor: missed ? c.sub : INK, borderStyle: missed ? 'dashed' : 'solid',
              backgroundColor: done ? (mark === 'check' ? '#8fe0b0' : c.card) : hot ? LIT : sky, boxShadow: '0 2px 0 rgba(23,20,15,.45)' }}>
              {done ? <MarkGlyph mark={mark} size={size - 16} />
                : 'd' in pic ? <Icon d={pic.d} size={size * 0.52} color={hot ? INK : tint} sw={2} /> : <Icon name={pic.name as IconName} size={size * 0.52} color={hot ? INK : tint} sw={2} />}
            </View>
          </div>
          {fresh ? <Burst key={`b${fresh}`} /> : null}
        </Pressable>
      </div>
    </div>
  );
}

/** The card above or below a pin, joined to it by a short line: time, name, streak, and the Tick it button when it is the stop to do. */
function Card({ s, x, y, above, off, height, hot, nowMin, onOpen, onHold, onTick }: { s: RoadStop; x: number; y: number; above: boolean; off: number; height: number; hot: boolean; nowMin: number; onOpen: () => void; onHold?: () => void; onTick: () => void }) {
  const { c } = useTheme();
  const h = s.h;
  const done = s.phase === 'done';
  const range = rangeText(h);
  const status = s.phase === 'missed' ? 'Missed. Still counts if you tick it.' : s.phase === 'now' ? `ends in ${spanText(endOf(h) - nowMin)}` : s.phase === 'next' ? `in ${spanText(h.time - nowMin)}` : null;
  const label = `${h.name}, ${range}, ${spanText(endOf(h) - h.time)}${s.extra ? `, ${s.extra}` : ''}, ${plural(s.days, 'day')} streak${done ? ', done' : s.phase === 'missed' ? ', missed' : s.phase === 'now' ? ', now' : s.phase === 'next' ? ', next' : ''}`;
  const fg = hot ? INK : c.ink;
  const sub = hot ? '#4a4338' : c.sub;
  // Cards above hang from a line, so a tall one grows upward; the scene keeps room for that.
  const bottomOf = height - (ABOVE_END + off);
  return (
    <div className="rw-lcard" style={{ position: 'absolute', left: x - CARD_W / 2, width: CARD_W, ...(above ? { bottom: bottomOf } : { top: BELOW_TOP + off }) }}>
      <div style={{ position: 'absolute', left: CARD_W / 2 - 1.5, width: 3, background: hot ? INK : 'rgba(251,248,241,.85)', borderRadius: 2, boxShadow: '0 0 0 1px rgba(23,20,15,.25)',
        ...(above ? { top: '100%', height: Math.max(0, y - 26 - (ABOVE_END + off)) } : { bottom: '100%', height: Math.max(0, BELOW_TOP + off - y - 26) }) }} />
      <div className="rw-lift">
        <Pressable onPress={onOpen} onLongPress={onHold} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={onHold ? 'Hold for more' : undefined}
          style={({ pressed }) => ({ width: '100%', minHeight: hot ? 128 : 100, padding: 10, borderRadius: 20, gap: 4, backgroundColor: hot ? BUTTER : done ? c.fill : c.card,
            borderWidth: hot ? 2.5 : 1.5, borderColor: hot ? INK : c.line, opacity: s.phase === 'missed' ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }],
            boxShadow: hot ? `4px 4px 0px ${INK}` : '0 2px 8px rgba(0,0,0,.18)' })}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {hot ? <View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10, backgroundColor: INK }}><T size={12} lh={17} w={700} color="#fbf8f1">{s.phase === 'now' ? 'Now' : 'Next'}</T></View> : null}
            <T size={12} lh={17} w={700} color={sub}>{formatTime(h.time)}</T>
          </View>
          <T size={15} lh={19} w={700} color={fg} title={hot}>{h.name}</T>
          {s.extra ? <T size={12} lh={16} w={600} color={sub}>{s.extra}</T> : null}
          {status && !hot ? <T size={12} lh={16} color={sub}>{status}</T> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Flame size={18} lit={done || hot} />
            <T size={13} lh={18} w={600} color={fg}>{String(s.days)}</T>
          </View>
          {hot ? (
            <Pressable onPress={onTick} accessibilityRole="button" accessibilityLabel={`Mark ${h.name} done`}
              style={({ pressed }) => ({ minHeight: 44, borderRadius: 22, backgroundColor: INK, alignItems: 'center', justifyContent: 'center', marginTop: 2, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
              <T w={700} color="#fbf8f1">Tick it</T>
            </Pressable>
          ) : null}
        </Pressable>
      </div>
    </div>
  );
}

/**
 * The same road, run sideways for wide web screens. Stops stand on the road by start time and the
 * traveler is where the clock is. When the stops do not fit, only the scene scrolls (wheel or drag),
 * and it opens centred on now. Everything moves with CSS transforms and stops under reduced motion.
 */
export function RoadWide({ stops, nowMin, traveler, mark, onTick, onOpen, onHold, onTraveler }: RoadProps) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const game = useStat('spark.summary');
  const [box, setBox] = useState(1000);
  const [paused, setPaused] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  const [ready, setReady] = useState(false);
  const geo = useMemo(() => layoutWide(stops.map((s) => s.h), nowMin, box), [stops, nowMin, box]);
  // The stop to do: the one under way, else the first one still ahead.
  const hot = stops.find((s) => s.phase === 'now') ?? stops.find((s) => s.phase === 'next') ?? null;
  // Room for the tallest card on each side, so none is cut off at the top or bottom of the scene.
  const off = roomFor(stops.map((s) => ({ name: s.h.name, extra: s.extra, hot: s === hot, status: s.phase === 'missed' ? 'long' as const : s.phase === 'now' || s.phase === 'next' ? 'short' as const : null })));
  const height = WIDE_H + 2 * off;
  // The finish note sits on the side of the road the last card is not on.
  const finishTop = stops.length % 2 === 0 ? curveY(geo.finishX, off) - 34 - 40 : curveY(geo.finishX, off) + 34;
  const allDone = stops.length > 0 && stops.every((s) => s.phase === 'done');
  const last = stops[stops.length - 1];

  // The traveler glides in from the start gate the first time the road shows.
  const [glide, setGlide] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setGlide(true)); return () => cancelAnimationFrame(t); }, []);
  const travelerX = glide || reduce ? geo.nowX : geo.gateX;

  const onBox = (e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w <= 0) return;
    setReady(true);
    if (Math.abs(w - box) > 1) setBox(w);
  };
  // Open with now in the middle of what is on screen.
  useEffect(() => {
    if (placed.current || !ready) return;
    placed.current = true;
    scroller.current?.scrollTo({ x: Math.max(0, Math.min(geo.width - box, geo.nowX - box / 2)), animated: false });
  }, [geo.width, geo.nowX, box, ready]);

  // Pause the sky when the tab is hidden; turn the wheel into sideways travel; drag the scene with the mouse.
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const vis = () => setPaused(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', vis);
    const node = (scroller.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    let off = () => {};
    if (node && node.addEventListener) {
      node.setAttribute('data-rw-scroll', '');
      const wheel = (e: WheelEvent) => {
        if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
        const max = node.scrollWidth - node.clientWidth;
        if (max <= 0) return;
        const next = node.scrollLeft + e.deltaY;
        if ((e.deltaY < 0 && node.scrollLeft <= 0) || (e.deltaY > 0 && node.scrollLeft >= max)) return;
        e.preventDefault();
        node.scrollLeft = Math.max(0, Math.min(max, next));
      };
      let from: { x: number; left: number } | null = null;
      const down = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' || e.button !== 0 || (e.target as HTMLElement).closest('[role=button],[role=checkbox]')) return;
        from = { x: e.clientX, left: node.scrollLeft };
        node.style.cursor = 'grabbing';
      };
      const move = (e: PointerEvent) => { if (from) node.scrollLeft = from.left - (e.clientX - from.x); };
      const up = () => { from = null; node.style.cursor = ''; };
      node.addEventListener('wheel', wheel, { passive: false });
      node.addEventListener('pointerdown', down);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      off = () => { node.removeEventListener('wheel', wheel); node.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    }
    return () => { document.removeEventListener('visibilitychange', vis); off(); };
  }, []);

  return (
    <View onLayout={onBox} style={{ width: '100%', minWidth: 0, borderRadius: 28, overflow: 'hidden', borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card }}>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator style={{ width: '100%' }} contentContainerStyle={{ width: geo.width, height: height + 12 }}>
        <div data-rw="" data-rw-paused={paused ? '' : undefined} style={{ position: 'relative', width: geo.width, height: height + 12 }}>
          <Backdrop geo={geo} nowMin={nowMin} trail={geo.nowX} height={height + 12} off={off} />

          {/* The gate and the flag at either end of the road. */}
          <div style={{ position: 'absolute', left: geo.gateX - 6, top: curveY(geo.gateX, off) - 62, pointerEvents: 'none' }}><Art xml={FLAG} w={34} h={40} viewBox="0 0 34 40" /></div>
          <div style={{ position: 'absolute', left: 8, top: curveY(geo.gateX, off) + 34, pointerEvents: 'none' }}>
            <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line }}>
              <T size={12} lh={16} w={700} color="sub">{stops[0] ? `Start, ${formatTime(stops[0].h.time)}` : 'Start'}</T>
            </View>
          </div>
          <div style={{ position: 'absolute', left: geo.finishX - 6, top: curveY(geo.finishX, off) - 62, pointerEvents: 'none' }}><Art xml={FLAG} w={34} h={40} viewBox="0 0 34 40" /></div>
          <div style={{ position: 'absolute', right: 8, top: finishTop, pointerEvents: 'none' }}>
            <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: 12, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line, alignItems: 'flex-end' }}>
              <T size={12} lh={16} w={700} color="ink">{allDone ? 'Finish. All done.' : 'Finish'}</T>
              {last ? <T size={11} lh={15} color="sub">{`Day ends ${formatTime(endOf(last.h))}`}</T> : null}
            </View>
          </div>

          {stops.map((s, i) => (
            <Card key={`c${s.h.id}`} s={s} x={geo.xs[i]!} y={curveY(geo.xs[i]!, off)} above={i % 2 === 0} off={off} height={height + 12} hot={hot === s} nowMin={nowMin}
              onOpen={() => onOpen(s.h.id)} onHold={onHold ? () => onHold(s.h.id) : undefined} onTick={() => onTick(s.h.id)} />
          ))}
          {stops.map((s, i) => <Pin key={`p${s.h.id}`} s={s} x={geo.xs[i]!} y={curveY(geo.xs[i]!, off)} hot={hot === s} mark={mark} onTick={() => onTick(s.h.id)} />)}

          {/* The time of day and the traveler ride the curve as one piece, tilting with the road. */}
          <div className={glide || reduce ? 'rw-glide' : undefined} style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: `translate3d(${travelerX}px,${curveY(travelerX, off)}px,0)` }}>
            <div style={{ position: 'absolute', left: -52, top: -52, width: 104, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
              <View style={{ paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10, backgroundColor: INK, borderWidth: 1, borderColor: 'rgba(255,255,255,.35)' }}>
                <T size={12} lh={16} w={700} color="#fbf8f1" maxFontSizeMultiplier={1.2}>{`Now ${formatTime(nowMin)}`}</T>
              </View>
            </div>
            <div style={{ position: 'absolute', left: -1, top: -34, width: 2, height: 8, background: 'rgba(255,255,255,.7)', borderRadius: 1 }} />
            {game?.blueFlame && !game.quiet ? (
              <div role="img" aria-label="Blue flame. Three on time in a row." style={{ position: 'absolute', left: 16, top: -52 }}><Art xml={BLUE_FLAME} w={24} h={28} viewBox="0 0 24 28" /></div>
            ) : null}
            <div style={{ position: 'absolute', left: -30, top: -30, width: 60, height: 60, pointerEvents: 'auto' }}>
              <Pressable onPress={onTraveler} accessibilityRole="button" accessibilityLabel={`Now ${formatTime(nowMin)}`} accessibilityHint="Says where your day stands." style={{ width: 60, height: 60, alignItems: 'center', justifyContent: 'center' }}>
                <div className={traveler === 'runner' || traveler === 'flick' ? 'rw-hop' : 'rw-hum'} style={{ width: 56, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.35))' }}>
                  <Rider kind={traveler} deg={curveDeg(travelerX)} />
                </div>
              </Pressable>
            </div>
          </div>
        </div>
      </ScrollView>
    </View>
  );
}

/** The chosen traveler, seen from above and turned to follow the road, or the runner in a round badge. */
function Rider({ kind, deg }: { kind: RoadProps['traveler']; deg: number }) {
  const { c } = useTheme();
  const above = FROM_ABOVE[kind];
  if (kind === 'flick') return <BrandMark size={48} />;
  if (above) return <div style={{ transform: `rotate(${deg - 90}deg)`, display: 'flex' }}><Art xml={above} w={28} h={42} viewBox="0 0 40 60" /></div>;
  return (
    <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.card, borderWidth: 2.5, borderColor: INK, alignItems: 'center', justifyContent: 'center' }}>
      <Art xml={RUNNER} w={24} h={28} viewBox="0 0 60 70" />
    </View>
  );
}

export type { WideGeo };
