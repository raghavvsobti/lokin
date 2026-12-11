/**
 * Rows in a card that reorder by drag. Hold a row to pick the list up, then drag
 * rows into place; tap Done to put it down. Screen readers get Move up / Move down.
 */
import { rowMain, rowTrail, rowWrap } from '@/features/fx/rowfit';
import { useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, View, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/theme';
import { Card, Icon, T } from '@/ui';

const GRIP = '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>';

type Item = { key: string; title: string; sub?: string; trail?: string; dim?: boolean; onPress: () => void; label: string };

function DragRow({ it, i, count, editing, offset, onStart, onMove, onEnd, onLong, onStep, first }: {
  it: Item; i: number; count: number; editing: boolean; offset: number; first: boolean;
  onStart: (i: number) => void; onMove: (dy: number) => void; onEnd: () => void; onLong: () => void; onStep: (d: number) => void;
}) {
  const { c } = useTheme();
  const y = useRef(new Animated.Value(0)).current;
  const [drag, setDrag] = useState(false);
  const live = useRef({ i, onStart, onMove, onEnd });
  live.current = { i, onStart, onMove, onEnd };
  const stop = () => { y.setValue(0); setDrag(false); live.current.onEnd(); };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { setDrag(true); live.current.onStart(live.current.i); },
    onPanResponderMove: (_, g) => { y.setValue(g.dy); live.current.onMove(g.dy); },
    onPanResponderRelease: stop,
    onPanResponderTerminate: stop,
    onPanResponderTerminationRequest: () => false,
  })).current;
  const body = (
    <>
      <View style={{ ...rowMain, opacity: it.dim ? 0.55 : 1 }}>
        <T lh={22}>{it.title}</T>
        {it.sub ? <T size={14} lh={19} color="sub">{it.sub}</T> : null}
      </View>
      <View style={rowTrail}>
        {it.trail ? <T size={15} lh={20} color="sub" style={{ flexShrink: 1, textAlign: 'right', opacity: it.dim ? 0.55 : 1 }}>{it.trail}</T> : null}
        <Icon d={editing ? GRIP : undefined} name={editing ? undefined : 'go'} size={18} color="sub" sw={editing ? 3 : 1.7} />
      </View>
    </>
  );
  const row = { ...rowWrap, minHeight: 50, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.line };
  return (
    <Animated.View
      style={{ transform: [{ translateY: drag ? y : offset }], zIndex: drag ? 2 : 0, backgroundColor: drag ? c.card : 'transparent', elevation: drag ? 6 : 0, shadowColor: '#140a32', shadowOpacity: drag ? 0.15 : 0, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}
      accessibilityActions={[{ name: 'moveUp', label: 'Move up' }, { name: 'moveDown', label: 'Move down' }]}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'moveUp' && i > 0) onStep(-1); if (e.nativeEvent.actionName === 'moveDown' && i < count - 1) onStep(1); }}>
      {editing ? (
        <View {...pan.panHandlers} style={row} accessibilityLabel={`${it.label}, drag to reorder`}>{body}</View>
      ) : (
        <Pressable onPress={it.onPress} onLongPress={onLong} delayLongPress={350} accessibilityRole="button" accessibilityLabel={it.label} style={({ pressed }) => [row, pressed && { opacity: 0.6 }]}>{body}</Pressable>
      )}
    </Animated.View>
  );
}

export function DragRows({ items, onMove, footer }: { items: Item[]; onMove: (from: number, to: number) => void; footer: (editing: boolean, done: () => void) => ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const heights = useRef<number[]>([]);
  const state = useRef({ active: -1, target: -1 });

  const start = (i: number) => { state.current = { active: i, target: i }; setActive(i); setTarget(i); };
  const move = (dy: number) => {
    const { active: a } = state.current;
    if (a < 0) return;
    const h = heights.current;
    let t = a;
    let acc = dy;
    while (acc > 0 && t < items.length - 1 && acc > (h[t + 1] ?? 50) / 2) { acc -= h[t + 1] ?? 50; t++; }
    while (acc < 0 && t > 0 && -acc > (h[t - 1] ?? 50) / 2) { acc += h[t - 1] ?? 50; t--; }
    if (t !== state.current.target) { state.current.target = t; setTarget(t); }
  };
  const end = () => {
    const { active: a, target: t } = state.current;
    if (a >= 0 && t >= 0 && a !== t) onMove(a, t);
    state.current = { active: -1, target: -1 };
    setActive(null);
    setTarget(null);
  };
  const offsetOf = (i: number) => {
    if (active == null || target == null || i === active) return 0;
    const h = heights.current[active] ?? 50;
    if (active < target && i > active && i <= target) return -h;
    if (active > target && i < active && i >= target) return h;
    return 0;
  };

  return (
    <>
      <Card padH={16} padV={2}>
        {items.map((it, i) => (
          <View key={it.key} onLayout={(e: LayoutChangeEvent) => { heights.current[i] = e.nativeEvent.layout.height; }} style={{ zIndex: active === i ? 2 : 0 }}>
            <DragRow it={it} i={i} count={items.length} editing={editing} offset={offsetOf(i)} first={i === 0}
              onStart={start} onMove={move} onEnd={end} onLong={() => setEditing(true)} onStep={(d) => onMove(i, i + d)} />
          </View>
        ))}
      </Card>
      {footer(editing, () => setEditing(false))}
    </>
  );
}
