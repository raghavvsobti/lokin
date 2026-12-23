import { Canvas, Circle, Group, LinearGradient, Path, RadialGradient, Rect, Skia, SweepGradient, vec, type SkPath } from '@shopify/react-native-skia';
import { memo, useMemo, type ComponentProps } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { BEAT, ease, seg, swell, type ArtProps } from './beats';
import { BODY, BOLD, CROWN, FINE, FLAME, FLAME_CORE, GAPS, GLINTS, HAIR, HEART, JEWEL, LEAF, LOTUS, OUTLINE, PETAL, SAGE, SHADE, SHEEN, TINY, TOUCH, URNA, flames, glint, land, mandala, moon, pearls, place, rays, ringOf, ripples, stars, tree } from './shapes';

const TAU = Math.PI * 2;
const GOLD = '#ffcf6b';
const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
const MOTES = Array.from({ length: 12 }, (_, i) => ({ x: 0.06 + ((i * 0.618) % 1) * 0.88, r: 1.2 + (i % 3) * 0.6, ms: 7000 + (i % 5) * 1300, p: (i * 0.37) % 1 }));
// What the tree lets go as it catches the light: lotus petals, and every third one a leaf of its own.
const PETALS = Array.from({ length: 18 }, (_, i) => ({ x: 0.04 + rnd(i, 1) * 0.92, sway: 14 + rnd(i, 2) * 26, at: rnd(i, 3), spin: (rnd(i, 4) - 0.5) * 16, s: 0.75 + rnd(i, 5) * 0.6, pink: i % 4 !== 0, leaf: i % 3 === 1 }));
/** The five colours the old texts give the light that came from him: blue, yellow, red, white, orange. */
const FIVE = ['#5b8cff', '#ffe066', '#ff6161', '#ffffff', '#ff9d3c'] as const;

type SV = SharedValue<number>;

// Every shape is parsed once into a Skia path. A string would be parsed again on every frame.
// A shape Skia cannot read becomes an empty path: a missing petal, never a crash on the lock screen.
const P = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
let fixed: ReturnType<typeof makeFixed> | null = null;
const makeFixed = () => ({
  body: P(BODY), edges: P(`${OUTLINE} ${GAPS}`), hair: P(HAIR), fine: P(FINE), bold: P(BOLD), tiny: P(TINY), flame: P(FLAME), core: P(FLAME_CORE),
  top: P(LOTUS.top), back: P(LOTUS.back.d), up2: P(LOTUS.up2.d), up: P(LOTUS.up.d), down: P(LOTUS.down.d), beads: P(LOTUS.pearls), stamens: P(LOTUS.stamens), veins: P(LOTUS.veins),
  petal: P(PETAL), leaf: P(place(LEAF, { x: 0, y: -9, s: 0.5 })), glint: P(glint(17)), spark: P(glint(9)), moon: P(moon(15)),
  touchRing: P('M34 0 A34 7 0 1 1 -34 0 A34 7 0 1 1 34 0 Z'),
});
/** The figure's own shapes: the same on every screen, so made once for the life of the app. */
const shapes = () => (fixed ??= makeFixed());

/** A mote of light drifting up: it grows in, sways, and thins out. One transform, nothing else. */
function Mote({ x, r, ms, p, from, rise, clock }: { x: number; r: number; ms: number; p: number; from: number; rise: number; clock: SV }) {
  const t = useDerivedValue(() => {
    const q = ((clock.value * 120000) / ms + p) % 1;
    return [{ translateX: x + Math.sin(q * 12.56 + p * 6) * 10 }, { translateY: from - q * rise }, { scale: Math.sin(q * Math.PI) }];
  });
  return (
    <Group transform={t}>
      <Circle cx={0} cy={0} r={r * 3.2} color="#ffcf6b33" />
      <Circle cx={0} cy={0} r={r} color="#ffe9a8" />
    </Group>
  );
}

/** A petal let go by the tree: it falls, sways and turns. */
function Fall({ x, sway, at, spin, s, pink, leaf, from, drop, wake }: { x: number; sway: number; at: number; spin: number; s: number; pink: boolean; leaf: boolean; from: number; drop: number; wake: SV }) {
  const a = BEAT.petals[0] + at * (BEAT.petals[1] - BEAT.petals[0]) * 0.55;
  const t = useDerivedValue(() => {
    const q = seg(wake.value, a, a + 0.36);
    const show = q > 0 ? Math.min(1, q * 6) * (1 - q * q * 0.4) : 0;
    return [{ translateX: x + Math.sin(q * 7 + at * 9) * sway }, { translateY: from + q * drop }, { rotate: q * spin }, { scaleX: (0.45 + 0.55 * Math.cos(q * 11 + at * 5)) * s * show }, { scaleY: s * show }];
  });
  return <Group transform={t}><Path path={leaf ? shapes().leaf : shapes().petal} color={leaf ? '#ffd15c' : pink ? '#ffc2d4' : '#fff3c0'} /></Group>;
}

/** A glint on the polished gold: it comes with the gold and twinkles after. */
function Glint({ x, y, s, p, wake, clock }: { x: number; y: number; s: number; p: number; wake: SV; clock: SV }) {
  const t = useDerivedValue(() => {
    const on = ease(wake.value, BEAT.gold[1] - 0.14, BEAT.gold[1] + 0.12);
    return [{ translateX: x }, { translateY: y }, { scale: s * on * (0.55 + 0.45 * Math.sin(clock.value * 5200 + p)) }, { rotate: clock.value * 60 + p }];
  });
  return <Group transform={t}><Path path={shapes().spark} color="#ffffff" /></Group>;
}

/**
 * The Awakening cover drawn on one Skia canvas: nothing is a view, nothing is laid out, and the
 * phone's GPU paints the whole picture each frame from three clocks. That is what keeps it smooth.
 */
export const AwakenArt = memo(function AwakenArt({ W, H, left, top, size, breath, clock, wake }: ArtProps) {
  const k = size / SAGE.w;
  const cx = left + size / 2;
  const headY = top + CROWN.y * k;
  const heartY = top + HEART.y * k;
  const groundY = top + 466 * k;
  const bodyY = top + 220 * k;
  // Where his fingers meet the seat, on the screen: the light on the ground starts under it.
  const touchX = left + TOUCH.x * k;
  const far = Math.hypot(Math.max(cx, W - cx), Math.max(headY, H - headY)) + 40;
  const waveR = Math.max(W, size) * 1.05;
  const morning = { x: W * 0.13, y: Math.max(top - 10, groundY - size * 0.66) };
  const sunX = W * 0.86;

  const f = shapes();
  const g = useMemo(() => {
    const t = tree(W, cx, headY, groundY, size * 1.12);
    const l = land(W, H, groundY, size);
    const ring = (r: number, n: number, depth: number, beads: boolean) => { const m = mandala(r, n, depth, beads); return { line: P(m.line), beads: m.beads ? P(m.beads) : null }; };
    const [s0, s1, s2] = stars(W, H);
    return {
      stars: [P(s0), P(s1), P(s2)] as const,
      tree: { trunk: P(t.trunk), leaves: P(t.leaves), stems: P(t.stems), ribs: P(t.ribs), from: t.from, reach: t.reach },
      land: { far: P(l.far), mid: P(l.mid), rise: P(l.rise), crest: P(l.crest), sky: P(l.sky), grass: P(l.grass), buds: P(l.buds) },
      rings: [ring(size * 0.34, 12, 0.44, false), ring(size * 0.5, 24, 0.26, true), ring(size * 0.74, 48, 0.14, true), ring(size * 1.06, 32, 0.2, false), ring(size * 1.5, 48, 0.14, true)] as const,
      // The nimbus behind the head: two fine rims with a string of pearls between, and a fringe of flame on the aureole.
      nimbus: P(`${ringOf(size * 0.205)} ${ringOf(size * 0.25)}`),
      nimbusBeads: P(pearls(size * 0.2275, 44, Math.max(1, size * 0.006))),
      fringe: P(flames(size * 0.515, 40, size * 0.06)),
      rays: P(rays(size * 1.05, 44)),
      rays2: P(rays(size * 1.3, 30, 7)),
      ripples: P(ripples(waveR)),
      seat: P(ripples(size * 0.78)),
    };
  }, [W, H, cx, headY, groundY, size, waveR]);

  // The camera leans in a little through the story, and more as the light takes over.
  // The earth answers his touch: the picture trembles a hair, once, and is still again.
  const camera = useDerivedValue(() => {
    const q = seg(wake.value, BEAT.quake[0], BEAT.quake[1]);
    const shake = q > 0 && q < 1 ? (1 - q) * (1 - q) : 0;
    return [{ translateX: Math.sin(q * 46) * 2.6 * shake }, { translateY: Math.cos(q * 38) * 1.6 * shake }, { scale: 1 + 0.05 * ease(wake.value, 0, 0.88) + 0.1 * ease(wake.value, BEAT.swell[0], 1) }];
  });
  // Mist lies along the hills and drifts.
  const mistA = useDerivedValue(() => [{ translateX: W * 0.3 + Math.sin(clock.value * 40) * W * 0.18 }, { translateY: groundY - size * 0.2 }, { scaleX: 3.4 }, { scaleY: 0.34 }]);
  const mistB = useDerivedValue(() => [{ translateX: W * 0.74 + Math.sin(clock.value * 31 + 2) * W * 0.16 }, { translateY: groundY - size * 0.08 }, { scaleX: 4 }, { scaleY: 0.3 }]);
  const dawn = useDerivedValue(() => ease(wake.value, BEAT.dawn[0], BEAT.dawn[1]));
  const tw0 = useDerivedValue(() => (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(clock.value * 260))) * (1 - ease(wake.value, BEAT.dawn[0], BEAT.dawn[1])));
  const tw1 = useDerivedValue(() => (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(clock.value * 310 + 2.1))) * (1 - ease(wake.value, BEAT.dawn[0], BEAT.dawn[1])));
  const tw2 = useDerivedValue(() => (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(clock.value * 220 + 4.2))) * (1 - ease(wake.value, BEAT.dawn[0], BEAT.dawn[1])));
  const starT = useDerivedValue(() => { const t = ease(wake.value, BEAT.star[0], BEAT.star[1]); return [{ translateX: morning.x }, { translateY: morning.y }, { scale: (0.3 + 0.7 * t) * (1 + 0.14 * Math.sin(clock.value * 2600)) }, { rotate: clock.value * 30 }]; });
  const starO = useDerivedValue(() => ease(wake.value, BEAT.star[0], BEAT.star[1]) * (1 - 0.7 * ease(wake.value, 0.8, 1)));
  const sunT = useDerivedValue(() => [{ translateX: sunX }, { translateY: groundY - size * 0.02 - ease(wake.value, BEAT.sun[0], BEAT.sun[1]) * size * 0.3 }]);
  const sunO = useDerivedValue(() => ease(wake.value, BEAT.sun[0], BEAT.sun[0] + 0.2));
  const treeDark = useDerivedValue(() => 1 - 0.7 * ease(wake.value, BEAT.tree[0], BEAT.tree[1]));
  const treeR = useDerivedValue(() => Math.max(1, g.tree.reach * 1.25 * ease(wake.value, BEAT.tree[0], BEAT.tree[1])));
  const treeO = useDerivedValue(() => Math.min(1, ease(wake.value, BEAT.tree[0], BEAT.tree[1]) * 12));

  const auraT = useDerivedValue(() => [{ translateX: cx }, { translateY: headY }, { scale: 0.4 + 0.9 * ease(wake.value, BEAT.aura[0], BEAT.aura[1]) }]);
  const auraO = useDerivedValue(() => ease(wake.value, BEAT.aura[0], BEAT.aura[1]) * (0.85 + 0.15 * Math.sin(clock.value * 1200)));
  // Two fans of fine rays turn against each other, so the light shimmers where they cross.
  const raysT = useDerivedValue(() => { const t = ease(wake.value, BEAT.aura[0], BEAT.aura[1]); return [{ translateX: cx }, { translateY: headY }, { rotate: clock.value * TAU + t * 0.5 }, { scale: 1 + 0.9 * t }]; });
  const rays2T = useDerivedValue(() => { const t = ease(wake.value, BEAT.aura[0], BEAT.aura[1]); return [{ translateX: cx }, { translateY: headY }, { rotate: -clock.value * TAU * 1.6 - t * 0.4 }, { scale: 1 + 1.1 * t }]; });
  const raysO = useDerivedValue(() => 0.14 + 0.08 * swell(breath.value) + 0.62 * ease(wake.value, BEAT.aura[0], BEAT.aura[1]));
  const rays2O = useDerivedValue(() => 0.08 + 0.05 * swell(breath.value) + 0.5 * ease(wake.value, BEAT.aura[0], BEAT.aura[1]));
  // The five colours roll out from the body as one thin ring, and are gone.
  const bandsT = useDerivedValue(() => { const t = seg(wake.value, BEAT.bands[0], BEAT.bands[1]); return [{ translateX: cx }, { translateY: bodyY }, { scale: 0.3 + 1.5 * (1 - (1 - t) * (1 - t)) }]; });
  const bandsO = useDerivedValue(() => { const t = seg(wake.value, BEAT.bands[0], BEAT.bands[1]); return t > 0 && t < 1 ? 0.5 * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * (1 - t) * (1 - t) : 0; });
  const fiveO = useDerivedValue(() => ease(wake.value, BEAT.urna[0], BEAT.bands[1]));
  // His fingers on the seat: a spark, and a small ring that runs out over the top of the throne.
  const touchT = useDerivedValue(() => { const t = seg(wake.value, BEAT.touch[0], BEAT.touch[1]); return [{ translateX: TOUCH.x }, { translateY: TOUCH.y }, { scale: 0.3 + 1.1 * Math.sin(t * Math.PI) }, { rotate: t * 0.9 }]; });
  const touchO = useDerivedValue(() => { const t = seg(wake.value, BEAT.touch[0], BEAT.touch[1]); return t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0; });
  const touchRT = useDerivedValue(() => { const t = seg(wake.value, BEAT.touch[0], BEAT.touch[1] + 0.12); return [{ translateX: TOUCH.x }, { translateY: TOUCH.y + 2 }, { scale: 0.2 + 2.4 * (1 - (1 - t) * (1 - t)) }]; });
  const touchRO = useDerivedValue(() => { const t = seg(wake.value, BEAT.touch[0], BEAT.touch[1] + 0.12); return t > 0 && t < 1 ? 1 - t : 0; });
  const haloT = useDerivedValue(() => [{ translateX: cx }, { translateY: headY }, { scale: 0.92 + 0.12 * swell(breath.value) + 0.5 * ease(wake.value, BEAT.heart[0], BEAT.aura[1]) }]);
  const haloO = useDerivedValue(() => 0.6 + 0.25 * swell(breath.value) + 0.15 * ease(wake.value, BEAT.heart[0], BEAT.gold[1]));

  // The mandala: two rings always turning, three more that draw themselves as he wakes.
  const r0T = useDerivedValue(() => [{ translateX: cx }, { translateY: headY }, { rotate: -clock.value * TAU * 2 }, { scale: 1 + 0.02 * swell(breath.value) }]);
  const r0O = useDerivedValue(() => 0.38 + 0.16 * swell(breath.value) + 0.4 * ease(wake.value, BEAT.heart[0], BEAT.gold[1]));
  const r1T = useDerivedValue(() => [{ translateX: cx }, { translateY: headY }, { rotate: clock.value * TAU * 3 }]);
  // While he sits the wheel is quiet, so the face stays the centre. It brightens as he wakes.
  const r1O = useDerivedValue(() => 0.2 + 0.1 * swell(breath.value) + 0.6 * ease(wake.value, BEAT.heart[1], BEAT.gold[1]));
  const fringeLineO = useDerivedValue(() => 0.16 + 0.06 * swell(breath.value) + 0.3 * ease(wake.value, BEAT.heart[1], BEAT.gold[1]));
  const r2T = useDerivedValue(() => { const t = ease(wake.value, BEAT.ring2[0], BEAT.ring2[1]); return [{ translateX: cx }, { translateY: headY }, { rotate: -clock.value * TAU * 2.5 - (1 - t) * 0.9 }, { scale: 0.7 + 0.3 * t }]; });
  const r2E = useDerivedValue(() => (wake.value <= BEAT.ring2[0] ? 1 : ease(wake.value, BEAT.ring2[0], BEAT.ring2[1])));
  const r2O = useDerivedValue(() => 0.85 * Math.min(1, ease(wake.value, BEAT.ring2[0], BEAT.ring2[1]) * 6));
  const r3T = useDerivedValue(() => { const t = ease(wake.value, BEAT.ring3[0], BEAT.ring3[1]); return [{ translateX: cx }, { translateY: headY }, { rotate: clock.value * TAU * 2 + (1 - t) * 0.9 }, { scale: 0.7 + 0.3 * t }]; });
  const r3E = useDerivedValue(() => (wake.value <= BEAT.ring3[0] ? 1 : ease(wake.value, BEAT.ring3[0], BEAT.ring3[1])));
  const r3O = useDerivedValue(() => 0.75 * Math.min(1, ease(wake.value, BEAT.ring3[0], BEAT.ring3[1]) * 6));
  const r4T = useDerivedValue(() => { const t = ease(wake.value, BEAT.ring4[0], BEAT.ring4[1]); return [{ translateX: cx }, { translateY: headY }, { rotate: -clock.value * TAU * 1.4 - (1 - t) * 0.7 }, { scale: 0.7 + 0.3 * t }]; });
  const r4E = useDerivedValue(() => (wake.value <= BEAT.ring4[0] ? 1 : ease(wake.value, BEAT.ring4[0], BEAT.ring4[1])));
  const r4O = useDerivedValue(() => 0.6 * Math.min(1, ease(wake.value, BEAT.ring4[0], BEAT.ring4[1]) * 6));

  const poolT = useDerivedValue(() => [{ translateX: cx }, { translateY: groundY + 2 }, { scaleX: 1 + 0.9 * ease(wake.value, BEAT.wave[0], BEAT.wave[1]) }, { scaleY: 0.13 + 0.09 * ease(wake.value, BEAT.gold[0], BEAT.aura[1]) }]);
  const poolO = useDerivedValue(() => 0.4 + 0.2 * swell(breath.value) + 0.4 * ease(wake.value, BEAT.heart[0], BEAT.wave[1]));
  const waveT = useDerivedValue(() => { const t = seg(wake.value, BEAT.wave[0], BEAT.wave[1]); return [{ translateX: touchX }, { translateY: groundY + 4 }, { scale: 0.03 + 1.2 * (1 - (1 - t) * (1 - t) * (1 - t)) }]; });
  const crestO = useDerivedValue(() => 0.35 + 0.65 * Math.sin(seg(wake.value, BEAT.wave[0], BEAT.wave[1]) * Math.PI));
  const waveO = useDerivedValue(() => { const t = seg(wake.value, BEAT.wave[0], BEAT.wave[1]); return t > 0 ? 1 - t * t : 0; });

  const bodyT = useDerivedValue(() => [{ scale: 1 + 0.014 * swell(breath.value) }]);
  const lotusT = useDerivedValue(() => { const t = ease(wake.value, BEAT.lotus[0], BEAT.lotus[1]); return [{ scaleX: 1 + 0.05 * t }, { scaleY: 1 + 0.09 * t }]; });
  const lotusO = useDerivedValue(() => ease(wake.value, BEAT.lotus[0], BEAT.lotus[1]));
  // The gold: a light that starts at the heart and grows until it is the whole body.
  const heartT = useDerivedValue(() => [{ translateX: HEART.x }, { translateY: HEART.y }, { scale: 0.2 + 0.8 * ease(wake.value, BEAT.heart[0], BEAT.heart[1]) + 0.06 * Math.sin(clock.value * 2400) }]);
  const heartO = useDerivedValue(() => ease(wake.value, BEAT.heart[0], BEAT.heart[1]) * (1 - ease(wake.value, BEAT.gold[0] + 0.12, BEAT.gold[1])));
  const goldR = useDerivedValue(() => Math.max(1, 300 * ease(wake.value, BEAT.gold[0], BEAT.gold[1])));
  const goldO = useDerivedValue(() => Math.min(1, ease(wake.value, BEAT.gold[0], BEAT.gold[1]) * 14));
  const goldEdgeO = useDerivedValue(() => 1 - ease(wake.value, BEAT.gold[1] - 0.12, BEAT.gold[1]));

  // The dot between the brows flares first, then the flame of wisdom stands up on the crown.
  const urnaT = useDerivedValue(() => { const t = seg(wake.value, BEAT.urna[0], BEAT.urna[1]); return [{ translateX: URNA.x }, { translateY: URNA.y }, { scale: 0.2 + 1.3 * Math.sin(t * Math.PI) + 0.5 * t }, { rotate: t * 0.8 }]; });
  const urnaO = useDerivedValue(() => Math.min(1, seg(wake.value, BEAT.urna[0], BEAT.urna[1]) * 5));
  const flameT = useDerivedValue(() => { const t = ease(wake.value, BEAT.flame[0], BEAT.flame[1]); return [{ translateX: JEWEL.x }, { translateY: JEWEL.y }, { scaleX: t * (1 + 0.07 * Math.sin(clock.value * 9000 + 1)) }, { scaleY: t * (1.05 + 0.12 * Math.sin(clock.value * 7000)) }]; });
  const flameO = useDerivedValue(() => Math.min(1, ease(wake.value, BEAT.flame[0], BEAT.flame[1]) * 4));
  // The pearls of the throne catch the light with each breath.
  const pearlO = useDerivedValue(() => 0.7 * swell(breath.value));
  const urnaIdleO = useDerivedValue(() => 0.35 + 0.65 * swell(breath.value));
  const sheenO = useDerivedValue(() => ease(wake.value, BEAT.gold[0] + 0.14, BEAT.gold[1] + 0.1));
  const fringeO = useDerivedValue(() => 0.9 * ease(wake.value, BEAT.heart[1], BEAT.gold[1]) * (0.85 + 0.15 * Math.sin(clock.value * 6000)));
  const nimbusO = useDerivedValue(() => 0.55 + 0.15 * swell(breath.value) + 0.3 * ease(wake.value, BEAT.heart[0], BEAT.gold[1]));

  const bloomT = useDerivedValue(() => [{ translateX: cx }, { translateY: headY }, { scale: 0.08 + 1.1 * ease(wake.value, BEAT.swell[0], BEAT.swell[1]) }]);
  const bloomO = useDerivedValue(() => Math.min(1, ease(wake.value, BEAT.swell[0], BEAT.swell[1]) * 2.2));

  const ring = (i: number, t: ComponentProps<typeof Group>['transform'], o: SV | number, end?: SV) => (
    <Group transform={t} opacity={o}>
      <Path path={g.rings[i]!.line} style="stroke" strokeWidth={i === 0 ? 1.1 : 1} color="#ffdf9a" start={0} end={end ?? 1} />
      {g.rings[i]!.beads ? <Path path={g.rings[i]!.beads!} color="#ffe7b0" opacity={end ?? 1} /> : null}
    </Group>
  );

  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, width: W, height: H }}>
      <Group transform={camera} origin={vec(cx, heartY)}>
        {/* Night, with the dawn laid over it as he wakes. */}
        <Rect x={-60} y={-60} width={W + 120} height={H + 120}><LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['#0a0820', '#1e1650', '#47296c', '#8a4a6e']} positions={[0, 0.42, 0.68, 1]} /></Rect>
        <Rect x={-60} y={-60} width={W + 120} height={H + 120} opacity={dawn}><LinearGradient start={vec(0, 0)} end={vec(0, H)} colors={['#f39a62', '#ffc487', '#ffe2ab', '#fff4d8']} positions={[0, 0.42, 0.68, 1]} /></Rect>
        <Path path={g.stars[0]} color="#fff8dc" opacity={tw0} />
        <Path path={g.stars[1]} color="#fff8dc" opacity={tw1} />
        <Path path={g.stars[2]} color="#e9e4ff" opacity={tw2} />
        <Group transform={starT} opacity={starO}>
          <Circle cx={0} cy={0} r={22}><RadialGradient c={vec(0, 0)} r={22} colors={['#ffffffcc', '#fff3c055', '#ffcf6b00']} positions={[0, 0.35, 1]} /></Circle>
          <Path path={f.glint} color="#ffffff" />
        </Group>

        <Group transform={[{ translateX: W * 0.87 }, { translateY: Math.max(64, headY - size * 0.66) }, { rotate: -0.5 }]} opacity={tw1}>
          <Circle cx={0} cy={0} r={34}><RadialGradient c={vec(0, 0)} r={34} colors={['#dfe5ff40', '#dfe5ff00']} /></Circle>
          <Path path={f.moon} color="#f4f1ff" />
        </Group>

        {/* The sun comes up behind the hills. */}
        <Group transform={sunT} opacity={sunO}>
          <Circle cx={0} cy={0} r={size * 0.8}><RadialGradient c={vec(0, 0)} r={size * 0.8} colors={['#fffbe8', '#fff1bcd9', '#ffd27a66', '#ff9a4d00']} positions={[0, 0.1, 0.4, 1]} /></Circle>
        </Group>
        <Path path={g.land.far} color="#3a2a78" opacity={0.8} />
        <Path path={g.land.far} color="#f0b07a" opacity={dawn} />
        <Path path={g.land.mid} color="#2b1f62" />
        <Path path={g.land.mid} color="#dc8f60" opacity={dawn} />
        <Group transform={mistA} opacity={0.5}><Circle cx={0} cy={0} r={size * 0.3}><RadialGradient c={vec(0, 0)} r={size * 0.3} colors={['#cdb8ff59', '#cdb8ff00']} /></Circle></Group>
        <Group transform={mistB} opacity={0.5}><Circle cx={0} cy={0} r={size * 0.3}><RadialGradient c={vec(0, 0)} r={size * 0.3} colors={['#ffc9e04d', '#ffc9e000']} /></Circle></Group>
        <Path path={g.land.rise}><LinearGradient start={vec(0, groundY)} end={vec(0, H)} colors={['#2a1d5e', '#120c2e']} /></Path>
        <Path path={g.land.rise} opacity={dawn}><LinearGradient start={vec(0, groundY)} end={vec(0, H)} colors={['#e2a06a', '#b06a52', '#7a4038']} positions={[0, 0.4, 1]} /></Path>
        <Path path={g.land.crest} style="stroke" strokeWidth={1.2} color="#ffe9a8" opacity={crestO} />
        <Path path={g.land.grass} style="stroke" strokeWidth={1} strokeCap="round" color="#5a48a8" />
        <Path path={g.land.grass} style="stroke" strokeWidth={1} strokeCap="round" color="#7a4a3a" opacity={dawn} />
        <Path path={g.land.buds} color="#ff9fc0" opacity={0.9} />

        {/* The bodhi tree: dark while he sits, and the light runs out along it leaf by leaf. */}
        <Group opacity={treeDark}>
          <Path path={g.tree.trunk} color="#1e144ab8" />
          <Path path={g.tree.stems} style="stroke" strokeWidth={1} strokeCap="round" color="#1e144ab8" />
          <Path path={g.tree.leaves} color="#1e144ab8" />
          <Path path={g.tree.ribs} style="stroke" strokeWidth={0.6} color="#4a3a9040" />
        </Group>
        <Group opacity={treeO}>
          <Path path={g.tree.trunk}><RadialGradient c={vec(g.tree.from.x, g.tree.from.y)} r={treeR} colors={['#c98a2e73', '#c98a2e40', '#c98a2e00']} positions={[0, 0.8, 1]} /></Path>
          <Path path={g.tree.leaves}><RadialGradient c={vec(g.tree.from.x, g.tree.from.y)} r={treeR} colors={['#fff6c8', '#ffd76e', '#f2aa32', '#f2aa3200']} positions={[0, 0.45, 0.8, 1]} /></Path>
          <Path path={g.tree.leaves} style="stroke" strokeWidth={0.8}><RadialGradient c={vec(g.tree.from.x, g.tree.from.y)} r={treeR} colors={['#fffbe0cc', '#fffbe0cc', '#fffbe000']} positions={[0, 0.8, 1]} /></Path>
          <Path path={g.tree.stems} style="stroke" strokeWidth={1} strokeCap="round"><RadialGradient c={vec(g.tree.from.x, g.tree.from.y)} r={treeR} colors={['#c98a2e', '#c98a2e', '#c98a2e00']} positions={[0, 0.8, 1]} /></Path>
          <Path path={g.tree.ribs} style="stroke" strokeWidth={0.6}><RadialGradient c={vec(g.tree.from.x, g.tree.from.y)} r={treeR} colors={['#b9741a99', '#b9741a99', '#b9741a00']} positions={[0, 0.8, 1]} /></Path>
        </Group>
        {MOTES.map((m, i) => <Mote key={i} x={m.x * W} r={m.r} ms={m.ms} p={m.p} from={groundY + 10} rise={size * 1.5} clock={clock} />)}

        {/* Behind the head: the wide light, the rays, and the mandala, ring inside ring. */}
        <Group transform={auraT} opacity={auraO}>
          <Circle cx={0} cy={0} r={size * 1.2}><RadialGradient c={vec(0, 0)} r={size * 1.2} colors={['#fff6d6bf', '#ffe08a80', '#ffb85c33', '#ff9a4d00']} positions={[0, 0.28, 0.6, 1]} /></Circle>
        </Group>
        <Group transform={rays2T} opacity={rays2O} blendMode="screen">
          <Path path={g.rays2}><RadialGradient c={vec(0, 0)} r={size * 1.3} colors={['#fff8dcd9', '#ffd98a59', '#ffcf6b00']} positions={[0, 0.5, 1]} /></Path>
        </Group>
        <Group transform={raysT} opacity={raysO} blendMode="screen">
          <Path path={g.rays}><RadialGradient c={vec(0, 0)} r={size * 1.05} colors={['#fffbe6f2', '#ffe08f66', '#ffcf6b00']} positions={[0, 0.55, 1]} /></Path>
        </Group>
        {/* The five colours of his light, rolling out once. */}
        <Group transform={bandsT} opacity={bandsO}>
          <Circle cx={0} cy={0} r={size}><RadialGradient c={vec(0, 0)} r={size} colors={[`${FIVE[0]}00`, FIVE[0], FIVE[1], FIVE[2], FIVE[3], FIVE[4], `${FIVE[4]}00`]} positions={[0.8, 0.84, 0.875, 0.91, 0.94, 0.97, 1]} /></Circle>
        </Group>
        {/* The widest rings set behind the rise he sits on. */}
        <Group clip={g.land.sky}>
          {ring(4, r4T, r4O, r4E)}
          {ring(3, r3T, r3O, r3E)}
        </Group>
        {ring(2, r2T, r2O, r2E)}
        {ring(1, r1T, r1O)}
        <Group transform={r1T}>
          <Path path={g.fringe} style="stroke" strokeWidth={0.9} strokeJoin="round" color="#ffdf9a" opacity={fringeLineO} />
          <Path path={g.fringe} opacity={fringeO}><RadialGradient c={vec(0, 0)} r={size * 0.58} colors={['#fff3c4', '#fff3c4', '#ffb84d']} positions={[0, 0.88, 1]} /></Path>
        </Group>
        {ring(0, r0T, r0O)}
        <Group transform={haloT} opacity={haloO}>
          <Circle cx={0} cy={0} r={size * 0.5}><RadialGradient c={vec(0, 0)} r={size * 0.5} colors={['#fff6d6', '#ffe08ad9', '#ffb85c4d', '#ff9a4d00']} positions={[0, 0.28, 0.6, 1]} /></Circle>
        </Group>
        <Group transform={[{ translateX: cx }, { translateY: headY }]} opacity={nimbusO}>
          <Path path={g.nimbus} style="stroke" strokeWidth={1.1} color="#ffe2a0" />
          <Path path={g.nimbusBeads} color="#fff0c4" />
          <Path path={g.nimbusBeads} opacity={fiveO}><SweepGradient c={vec(0, 0)} colors={[...FIVE, FIVE[0]]} /></Path>
        </Group>

        {/* The ground under him: a pool of light, and the rings that roll out when he touches it. */}
        <Group transform={poolT} opacity={poolO}>
          <Circle cx={0} cy={0} r={size * 0.7}><RadialGradient c={vec(0, 0)} r={size * 0.7} colors={['#ffe7a6e6', '#ffb86b59', '#ff9f6b00']} positions={[0, 0.5, 1]} /></Circle>
        </Group>
        <Group transform={[{ translateX: cx }, { translateY: groundY + 4 }]}>
          <Path path={g.seat} style="stroke" strokeWidth={1} color="#ffcf6b" opacity={0.16} />
        </Group>
        <Group transform={waveT} opacity={waveO}>
          <Path path={g.ripples} style="stroke" strokeWidth={2.4} color="#fff3c4" />
        </Group>

        {/* The figure on his lotus throne, in his own 400 by 478 box. */}
        <Group transform={[{ translateX: left }, { translateY: top }, { scale: k }]}>
          <Group transform={lotusT} origin={vec(LOTUS.root.x, LOTUS.root.y)}>
            <Path path={f.back}><LinearGradient start={vec(0, LOTUS.back.base)} end={vec(0, LOTUS.back.tip)} colors={['#8f2a55', '#e87fa2']} /></Path>
            <Path path={f.back} style="stroke" strokeWidth={1} color="#ffd0dc" opacity={0.55} />
            <Path path={f.top}><LinearGradient start={vec(0, 383)} end={vec(0, 419)} colors={['#3b1c58', '#7a3a78']} /></Path>
            <Path path={f.top} opacity={lotusO}><LinearGradient start={vec(0, 383)} end={vec(0, 419)} colors={['#ffe9a8', '#ffc46b']} /></Path>
            <Path path={f.top} style="stroke" strokeWidth={1} color={GOLD} opacity={0.45} />
          </Group>
          <Group transform={bodyT} origin={vec(LOTUS.root.x, 398)}>
            <Path path={f.body}><LinearGradient start={vec(0, 36)} end={vec(0, 396)} colors={['#2a1f5c', '#191241', '#0d0926']} /></Path>
            <Circle cx={HEART.x} cy={HEART.y} r={96}><RadialGradient c={vec(HEART.x, HEART.y)} r={96} colors={['#ffcf6b2e', '#ffcf6b00']} /></Circle>
            <Path path={f.body}><RadialGradient c={vec(150, 170)} r={190} colors={['#8a76e04d', '#8a76e000']} /></Path>
            <Path path={f.edges} style="stroke" strokeWidth={7} strokeJoin="round" color={GOLD} opacity={0.1} />
            <Path path={f.edges} style="stroke" strokeWidth={2} strokeJoin="round" color={GOLD} opacity={0.85} />
            <Path path={f.tiny} style="stroke" strokeWidth={0.8} strokeCap="round" color={GOLD} opacity={0.4} />
            <Path path={f.fine} style="stroke" strokeWidth={1.2} strokeCap="round" color={GOLD} opacity={0.55} />
            <Path path={f.bold} style="stroke" strokeWidth={1.7} strokeCap="round" strokeJoin="round" color={GOLD} opacity={0.85} />
            {/* The thin moon is up on his left: its light runs along that side of him. */}
            <Path path={f.edges} style="stroke" strokeWidth={1.4} strokeJoin="round"><LinearGradient start={vec(150, 0)} end={vec(390, 0)} colors={['#e6ebff00', '#e6ebffb3']} /></Path>
            <Circle cx={URNA.x} cy={URNA.y} r={9} opacity={urnaIdleO}><RadialGradient c={vec(URNA.x, URNA.y)} r={9} colors={['#ffe9a8b3', '#ffe9a800']} /></Circle>
            <Circle cx={URNA.x} cy={URNA.y} r={URNA.r} color="#ffe9a8" />

            <Group opacity={goldO}>
              <Path path={f.body}><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#ffedb0', '#fbc75a', '#eda637', '#d98a24', '#d98a2400']} positions={[0, 0.24, 0.56, 0.8, 1]} /></Path>
              {/* The edge of the spreading gold is a line of light. */}
              <Path path={f.body} opacity={goldEdgeO}><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#fff8d800', '#fff8d800', '#fff8d8e6', '#fff8d800']} positions={[0, 0.62, 0.79, 0.81]} /></Path>
              <Path path={f.hair}><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#a8600e66', '#a8600e66', '#a8600e00']} positions={[0, 0.8, 1]} /></Path>
              {/* The gold has form: it darkens where the body turns away and shines where it faces the light. */}
              <Group clip={f.body} opacity={sheenO}>
                {SHADE.map((h, i) => <Circle key={`d${i}`} cx={h.x} cy={h.y} r={h.r} opacity={h.a}><RadialGradient c={vec(h.x, h.y)} r={h.r} colors={['#a3560c', '#a3560c00']} /></Circle>)}
                {SHEEN.map((h, i) => <Circle key={`l${i}`} cx={h.x} cy={h.y} r={h.r} opacity={h.a}><RadialGradient c={vec(h.x, h.y)} r={h.r} colors={['#fffdf0', '#fffdf000']} /></Circle>)}
              </Group>
              <Path path={f.edges} style="stroke" strokeWidth={8} strokeJoin="round"><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#fff3c44d', '#fff3c44d', '#fff3c400']} positions={[0, 0.8, 1]} /></Path>
              <Path path={f.edges} style="stroke" strokeWidth={2} strokeJoin="round"><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#fffdf0', '#fffdf0', '#fffdf000']} positions={[0, 0.8, 1]} /></Path>
              <Path path={f.tiny} style="stroke" strokeWidth={0.8} strokeCap="round"><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#8a4a0899', '#8a4a0899', '#8a4a0800']} positions={[0, 0.8, 1]} /></Path>
              <Path path={f.fine} style="stroke" strokeWidth={1.2} strokeCap="round"><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#8a4a08b3', '#8a4a08b3', '#8a4a0800']} positions={[0, 0.8, 1]} /></Path>
              <Path path={f.bold} style="stroke" strokeWidth={1.7} strokeCap="round" strokeJoin="round"><RadialGradient c={vec(HEART.x, HEART.y)} r={goldR} colors={['#8a4a08e6', '#8a4a08e6', '#8a4a0800']} positions={[0, 0.8, 1]} /></Path>
            </Group>
            {GLINTS.map((h, i) => <Glint key={i} {...h} wake={wake} clock={clock} />)}
            <Group transform={heartT} opacity={heartO}>
              <Circle cx={0} cy={0} r={70}><RadialGradient c={vec(0, 0)} r={70} colors={['#ffffff', '#fff6d6d9', '#ffcf6b4d', '#ffcf6b00']} positions={[0, 0.25, 0.6, 1]} /></Circle>
            </Group>
            {/* The dot between the brows, and the flame on the crown. */}
            <Group transform={urnaT} opacity={urnaO}>
              <Circle cx={0} cy={0} r={15}><RadialGradient c={vec(0, 0)} r={15} colors={['#ffffff', '#fff3c099', '#ffcf6b00']} positions={[0, 0.3, 1]} /></Circle>
              <Path path={f.spark} color="#ffffff" />
            </Group>
            <Group transform={touchRT} opacity={touchRO}><Path path={f.touchRing} style="stroke" strokeWidth={1.6} color="#fff3c4" /></Group>
            <Group transform={touchT} opacity={touchO}>
              <Circle cx={0} cy={0} r={22}><RadialGradient c={vec(0, 0)} r={22} colors={['#ffffff', '#fff3c0b3', '#ffcf6b00']} positions={[0, 0.3, 1]} /></Circle>
              <Path path={f.spark} color="#ffffff" />
            </Group>
            <Group transform={flameT} opacity={flameO}>
              <Circle cx={0} cy={-14} r={26}><RadialGradient c={vec(0, -14)} r={26} colors={['#fff3c0b3', '#ffcf6b33', '#ffcf6b00']} positions={[0, 0.5, 1]} /></Circle>
              <Path path={f.flame}><LinearGradient start={vec(0, 0)} end={vec(0, -33)} colors={['#ffb84d', '#ffe08f', '#fffbe2']} /></Path>
              <Path path={f.flame} style="stroke" strokeWidth={0.9} color="#fffdf0" />
              <Path path={f.core} color="#ffffff" />
            </Group>
          </Group>

          <Group transform={lotusT} origin={vec(LOTUS.root.x, LOTUS.root.y)}>
            <Path path={f.stamens} color="#ffe9a8" opacity={0.85} />
            <Circle cx={200} cy={430} r={150} opacity={lotusO}><RadialGradient c={vec(200, 430)} r={150} colors={['#ffe9a880', '#ffd98a00']} /></Circle>
            <Path path={f.down}><LinearGradient start={vec(0, LOTUS.down.base)} end={vec(0, LOTUS.down.tip)} colors={['#6e1b44', '#c44b78']} /></Path>
            <Path path={f.down} style="stroke" strokeWidth={0.9} color="#ffd0dc" opacity={0.5} />
            <Path path={f.up2}><LinearGradient start={vec(0, LOTUS.up2.base)} end={vec(0, LOTUS.up2.tip)} colors={['#a8386a', '#f29ab6']} /></Path>
            <Path path={f.up2} style="stroke" strokeWidth={1} color="#ffe3ec" opacity={0.6} />
            <Path path={f.up}><LinearGradient start={vec(0, LOTUS.up.base)} end={vec(0, LOTUS.up.tip)} colors={['#ee7fa0', '#ffd9e4', '#fff4f7']} positions={[0, 0.7, 1]} /></Path>
            <Path path={f.up} style="stroke" strokeWidth={1} color="#ffffff" opacity={0.8} />
            <Path path={f.veins} style="stroke" strokeWidth={0.7} strokeCap="round" color="#c2487a" opacity={0.4} />
            <Path path={f.beads} color="#fff3c0" />
            <Path path={f.beads} color="#ffffff" opacity={pearlO} />
          </Group>
        </Group>

        {PETALS.map((f, i) => <Fall key={i} {...f} x={f.x * W} from={headY - size * 0.8} drop={groundY - headY + size * 1.1} wake={wake} />)}
        <Group transform={bloomT} opacity={bloomO}>
          <Circle cx={0} cy={0} r={far}><RadialGradient c={vec(0, 0)} r={far} colors={['#ffffff', '#fff6dc', '#ffe08ad9', '#ffb85c00']} positions={[0, 0.45, 0.75, 1]} /></Circle>
        </Group>
      </Group>
    </Canvas>
  );
});
