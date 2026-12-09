import { Pressable, View } from 'react-native';

import { Bottle } from '@/features/water/Bottle';
import { BOTTLE_SIZES, GLASS_SIZES, litres, sizeOf, useWater, useWaterToday, type WaterMode } from '@/features/water/store';
import { tapHaptic } from '@/features/glow/parts';
import { useTheme } from '@/theme';
import { Btn, Card, Header, Pills, Screen, Seg, T } from '@/ui';

/** Artboard: design/screens/Water.dc.html */

const MODES: WaterMode[] = ['Bottle', 'Glass'];

function AddBtn({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Add ${label}`}
      style={({ pressed }) => ({ flex: 1, minHeight: 46, paddingHorizontal: 2, borderRadius: 23, backgroundColor: c.water, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
      <T size={15} w={600} color={c.onwater} center>{label}</T>
    </Pressable>
  );
}

function StepBtn({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
      <T size={24} lh={28}>{label}</T>
    </Pressable>
  );
}

export default function Water() {
  const { c } = useTheme();
  const w = useWater();
  const ml = useWaterToday();
  const bottle = w.mode === 'Bottle';
  const size = sizeOf(w);
  const rest = Math.max(0, w.goal - ml);
  const k = Math.ceil((rest / size) * 4) / 4;
  const unit = bottle ? 'bottle' : 'glass';
  const many = bottle ? 'bottles' : 'glasses';
  const p = Math.min(1, ml / w.goal);
  const marks: number[] = [];
  if (bottle) for (let v = size; v < w.goal; v += size) marks.push(v / w.goal);
  const add = (f: number) => { tapHaptic(); w.add(size * f); };
  const adds: [string, number][] = bottle ? [['¼ bottle', 0.25], ['½ bottle', 0.5], ['Full bottle', 1]] : [['Half glass', 0.5], ['1 glass', 1], ['2 glasses', 2]];
  const sizes = bottle ? BOTTLE_SIZES : GLASS_SIZES;
  const label = (v: number) => (bottle ? `${v / 1000} L` : `${v} ml`);

  return (
    <Screen tab="health" gap={10} header={<Header title="Hydration check" back={{ label: 'Glow', to: 'Health' }} />}>
      <Seg options={MODES} value={w.mode} onChange={w.setMode} />
      <Card padH={16} padV={14}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Bottle pct={p} w={112} h={243} marks={marks} label={`Water bottle, ${Math.round(p * 100)}% full`} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={44} lh={48} w={700} title em={-0.03}>{litres(ml)}</T>
            <T color="sub">of {litres(w.goal)}</T>
            <T w={600} lh={22} style={{ marginTop: 14, marginBottom: 16 }}>{rest ? `${k} ${k === 1 ? unit : many} to go` : 'Hydrated. Iconic.'}</T>
            <Btn label="Undo" kind="s" onPress={w.undo} style={{ alignSelf: 'flex-start' }} />
          </View>
        </View>
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {adds.map(([l, f]) => <AddBtn key={l} label={l} onPress={() => add(f)} />)}
      </View>
      <Card padH={16} padV={14}>
        <T w={600} lh={22} style={{ marginBottom: 10 }}>{`How big is your ${unit}?`}</T>
        <Pills options={sizes.map(label)} value={label(size)} onChange={(v) => w.setSize(sizes[sizes.map(label).indexOf(v)])} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line }}>
          <T w={600} style={{ flex: 1 }}>Daily goal</T>
          <StepBtn label="−" a11y="Lower goal" onPress={() => w.setGoal(w.goal - 250)} />
          <T w={600} center style={{ width: 58 }}>{litres(w.goal)}</T>
          <StepBtn label="+" a11y="Raise goal" onPress={() => w.setGoal(w.goal + 250)} />
        </View>
      </Card>
    </Screen>
  );
}
