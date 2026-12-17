import { useState, type ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { DayScene } from '@/features/today/DayScene';
import type { SkyBody } from '@/features/today/sky';
import { count, formatTime, litres, plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { HERO, useTheme } from '@/theme';
import { Avatar, DayRing, Hero, Icon, Press, T } from '@/ui';

/** The wide-web "Bento" tiles on Today. Pure display: Today computes everything and passes it in. */

const INK = '#17140f';
const CREAM = '#fbf8f1';
const MUTED = '#bdb3a0';
const SUB_ON_COLOR = 'rgba(23,20,15,0.72)';
const R = 28;

/** A tile: radius 28. `bg` makes it a colored tile with a 2px ink border; without it, it is a theme card. */
export function Tile({ bg, ink, children, style, pad = 22, label }: { bg?: string; ink?: boolean; children: ReactNode; style?: StyleProp<ViewStyle>; pad?: number; label?: string }) {
  const { c, dark, pro } = useTheme();
  const edge = dark ? 'rgba(246,240,228,0.25)' : INK;
  const base: ViewStyle = bg
    ? { backgroundColor: bg, borderWidth: pro ? 1 : 2, borderColor: pro ? 'rgba(17,24,39,0.06)' : edge }
    : ink
      ? { backgroundColor: INK, borderWidth: dark ? 1.5 : 0, borderColor: 'rgba(246,240,228,0.25)' }
      : { backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line };
  return <View accessibilityLabel={label} style={[{ flex: 1, borderRadius: pro ? 18 : R, padding: pad, gap: 10, ...base }, style]}>{children}</View>;
}

function Head({ title, link, to, color, sub }: { title: string; link?: string; to?: string; color?: string; sub?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12, minHeight: 28 }}>
      <T size={20} lh={26} w={700} title color={color ?? 'ink'}>{title}</T>
      {link && to ? (
        <Pressable onPress={() => go(to)} accessibilityRole="link" accessibilityLabel={`${link}, ${title}`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end', marginVertical: -8 }}>
          <T size={14} lh={20} w={600} color={color ?? 'sub'} style={{ textDecorationLine: 'underline' }}>{link}</T>
        </Pressable>
      ) : sub ? <T size={13} lh={18} color={color ?? 'sub'}>{sub}</T> : null}
    </View>
  );
}

/* ---------- day card ---------- */

export type DayCardProps = {
  bg: string; sky: SkyBody; nowMin: number; width: number;
  done: number; total: number; shown: number; story: string; up: string | null;
  modeChip: string | null; streak: number; ringRef: React.Ref<any>;
};

export function DayCard(p: DayCardProps) {
  const [w, setW] = useState(p.width);
  const { pro } = useTheme();
  return (
    <Hero bg={p.bg} pad={0} style={{ flex: 1, minHeight: 270 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        <DayScene body={p.sky.body} t={p.sky.t} nowMin={p.nowMin} width={w} height={84} ground={p.bg} />
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 26, padding: 28, paddingTop: pro ? 34 : 92, paddingBottom: 34 }}>
        <Pressable ref={p.ringRef} onPress={() => go('Routine')} accessibilityRole="link" accessibilityLabel={`${p.done} of ${p.total} done, open routine`} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View>
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 150, height: 150, borderRadius: 75, borderWidth: 16, borderColor: 'rgba(23,20,15,0.16)' }} />
            <DayRing size={150} stroke={16} done={p.done} total={p.total}>
              <T size={52} lh={56} w={800} title em={-0.03}>{String(p.shown)}</T>
              <T size={14} lh={18} color="sub">{`of ${p.total}`}</T>
            </DayRing>
          </View>
        </Pressable>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 260, minWidth: 0, gap: 8 }}>
          <T size={32} lh={36} w={800} title em={-0.01}>{p.story}</T>
          {p.up ? <T size={16} lh={22} w={600} accessibilityLabel={p.up}>{p.up}</T> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
            {p.modeChip ? (
              <Pressable onPress={() => go('Modes')} accessibilityRole="link" accessibilityLabel={`Day mode, ${p.modeChip}`} style={{ minHeight: 44, justifyContent: 'center' }}>
                <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: INK }}><T size={13} lh={18} w={700} color={CREAM}>{p.modeChip}</T></View>
              </Pressable>
            ) : null}
            <Pressable onPress={() => go('Streak')} accessibilityRole="link" accessibilityLabel={`Streak, ${plural(p.streak, 'day')}`} style={{ minHeight: 44, justifyContent: 'center' }}>
              <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 1.5, borderColor: INK }}><T size={13} lh={18} w={700}>{`${p.streak} day streak`}</T></View>
            </Pressable>
          </View>
        </View>
      </View>
    </Hero>
  );
}

/* ---------- spark ---------- */

export type SparkTileProps = { level: number; tier: string; balance: number; pct: number; left: number; golden: string | null };

export function SparkTile(p: SparkTileProps) {
  return (
    <Tile ink pad={24} style={{ minHeight: 250, gap: 14 }} label="Spark">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', columnGap: 10 }}>
        <T size={16} lh={22} w={700} color={HERO.butter}>Spark</T>
        <T size={13} lh={18} color={MUTED}>{`Level ${p.level}, ${p.tier}`}</T>
      </View>
      <T size={54} lh={58} w={800} title em={-0.02} color={CREAM}>{count(p.balance)}</T>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(251,248,241,0.15)', overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(4, p.pct)}%`, height: '100%', backgroundColor: HERO.butter }} />
      </View>
      <T size={14} lh={20} color={MUTED}>{[`${count(p.left)} to go.`, p.golden].filter(Boolean).join(' ')}</T>
      <View style={{ flex: 1 }} />
      <Press onPress={() => go('SparkShop')} accessibilityRole="button" accessibilityLabel="Open the shop" to={0.97}
        style={{ alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: HERO.butter, alignItems: 'center', justifyContent: 'center' }}>
        <T size={14} lh={20} w={700} color={INK}>Open the shop</T>
      </Press>
    </Tile>
  );
}

/* ---------- the grind ---------- */

export type GrindStop = { id: string; name: string; sub: string; done: boolean; next: boolean };

export function GrindTile({ stops, onTick, onOpen }: { stops: GrindStop[]; onTick: (id: string) => void; onOpen: (id: string) => void }) {
  const { c } = useTheme();
  return (
    <Tile style={{ gap: 12 }} pad={24}>
      <Head title="The grind" link="Open road" to="Routine" />
      {stops.length === 0 ? <T color="sub">Nothing planned today.</T> : null}
      <View style={{ gap: 4 }}>
        {stops.map((s) => (
          <Pressable key={s.id} onPress={() => onOpen(s.id)} accessibilityRole="button" accessibilityLabel={`${s.name}, ${s.sub}${s.done ? ', done' : ''}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: s.next ? 64 : 52, paddingVertical: s.next ? 8 : 4, paddingHorizontal: s.next ? 12 : 0, marginHorizontal: s.next ? -12 : 0, marginVertical: s.next ? 4 : 0, borderRadius: 18, backgroundColor: s.next ? HERO.butter : 'transparent', borderWidth: s.next ? 2 : 0, borderColor: INK }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: s.done ? HERO.mint : s.next ? CREAM : 'transparent', borderWidth: 2, borderColor: s.done || s.next ? INK : c.sub, borderStyle: s.done || s.next ? 'solid' : 'dashed' }}>
              {s.done ? <Icon name="check" size={16} color={INK} sw={2.6} /> : null}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T size={16} lh={21} w={s.next ? 700 : 600} color={s.next ? INK : 'ink'}>{s.name}</T>
              <T size={13} lh={18} color={s.next ? INK : 'sub'}>{s.sub}</T>
            </View>
            {s.next ? (
              <Press onPress={() => onTick(s.id)} accessibilityRole="button" accessibilityLabel={`Tick ${s.name}`} to={0.96}
                style={{ minHeight: 44, minWidth: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }}>
                <T size={13} lh={18} w={700} color={CREAM}>Tick it</T>
              </Press>
            ) : null}
          </Pressable>
        ))}
      </View>
    </Tile>
  );
}

/* ---------- water, recovery, squad, word ---------- */

function Pill({ label, onPress }: { label: string; onPress: () => void }) {
  const { c, pro } = useTheme();
  if (pro) {
    return (
      <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${label.replace('+', '')}`} to={0.96}
        style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <T size={14} lh={20} w={600}>{label}</T>
      </Press>
    );
  }
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${label.replace('+', '')}`} to={0.96}
      style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 2, borderColor: INK, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center' }}>
      <T size={14} lh={20} w={700} color={INK}>{label}</T>
    </Press>
  );
}

export function WaterTile({ ml, goal, onAdd }: { ml: number; goal: number; onAdd: (ml: number) => void }) {
  const { pro } = useTheme();
  const INK = pro ? 'ink' : '#17140f';
  return (
    <Tile bg={pro ? undefined : HERO.sky}>
      <Head title="Water" link="Open" to="Water" color={pro ? undefined : INK} />
      <T size={38} lh={44} w={800} title color={INK}>{litres(ml).replace(' L', '')}<T size={20} lh={26} w={700} title color={INK}>{` of ${litres(goal)}`}</T></T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
        <Pill label="+250 ml" onPress={() => onAdd(250)} />
        <Pill label="+500 ml" onPress={() => onAdd(500)} />
      </View>
    </Tile>
  );
}

export function RecoveryTile({ score, level, line }: { score: number; level: string; line: string }) {
  const { pro } = useTheme();
  const INK = pro ? 'ink' : '#17140f';
  return (
    <Tile bg={pro ? undefined : HERO.mint}>
      <Head title="Recovery" link="Open" to="Body" color={pro ? undefined : INK} />
      <T size={38} lh={44} w={800} title color={INK}>{String(score)}<T size={20} lh={26} w={700} title color={INK}>{` ${level}`}</T></T>
      <T size={14} lh={20} color={pro ? 'sub' : SUB_ON_COLOR}>{line}</T>
    </Tile>
  );
}

export type SquadLine = { key: string; initial: string; bg: string; title: string; sub: string; to: string; params?: Record<string, string> };

export function SquadTile({ lines }: { lines: SquadLine[] }) {
  return (
    <Tile>
      <Head title="Squad" link="All" to="People" />
      {lines.length === 0 ? <T size={14} lh={20} color="sub">Nobody to call today.</T> : null}
      {lines.map((l) => (
        <Pressable key={l.key} onPress={() => go(l.to, l.params)} accessibilityRole="link" accessibilityLabel={`${l.title}. ${l.sub}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
          <View style={{ borderRadius: 21, borderWidth: 2, borderColor: INK }}><Avatar initial={l.initial} size={38} bg={l.bg} color={INK} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={15} lh={20} w={600}>{l.title}</T>
            <T size={13} lh={18} color="sub">{l.sub}</T>
          </View>
        </Pressable>
      ))}
    </Tile>
  );
}

export function WordTile({ word }: { word: string }) {
  return (
    <Tile>
      <Head title="Word of the day" link="Open" to="Words" />
      <T size={30} lh={36} w={800} title em={-0.01}>{word}</T>
      <T size={14} lh={20} color="sub">Today's drop is waiting.</T>
    </Tile>
  );
}

export const goldenLine = (startMin: number): string => `Golden hour at ${formatTime(startMin)} pays double.`;
