import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { DAY_NAMES } from '@/features/glow/dates';
import { CycleRow, EditRow, GLOW_ICONS, RowsCard } from '@/features/glow/parts';
import { SPLITS, useGym } from '@/features/gym/store';
import { back, go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Header, Icon, Labeled, NavBtn, Note, Pills, Row, Screen, T } from '@/ui';

/** Artboard: design/screens/GymPlanEdit.dc.html. Cancel puts the plan back as it was. */

export default function GymPlanEdit() {
  const { c } = useTheme();
  const g = useGym();
  const snap = useRef({ days: g.days, split: g.split, rest: g.rest, units: g.units });
  const [rest, setRest] = useState(String(g.rest));
  useEffect(() => setRest(String(g.rest)), [g.rest]);

  const cancel = () => {
    const s = snap.current;
    g.setDays(s.days, s.split);
    g.setRest(s.rest);
    g.setUnits(s.units);
    back('GymPlan');
  };
  const saveRest = () => { const v = parseInt(rest, 10); g.setRest(Number.isFinite(v) && v > 0 ? Math.min(600, v) : 90); };

  return (
    <Screen gap={12}
      header={<Header title="Edit plan" sub="Tap a day to pick its exercises" back={{ label: 'Cancel', to: 'GymPlan' }} onBack={cancel} right={<NavBtn label="Save" onPress={() => { saveRest(); back('GymPlan'); }} />} />}>
      <Labeled label="Start from">
        <Pills options={SPLITS} value={g.split} onChange={g.setSplit} />
      </Labeled>
      <RowsCard>
        {g.days.map((d, i) => (
          <Pressable key={i} onPress={() => go('ExercisePick', { day: String(i) })} onLongPress={() => g.cycleType(i)} delayLongPress={350}
            accessibilityRole="button" accessibilityLabel={`${DAY_NAMES[i]}, ${d.type}, ${d.ex.length} exercises`} accessibilityHint="Opens the library. Long press to change the day type"
            style={({ pressed }) => ({ minHeight: 50, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22}>{DAY_NAMES[i]}</T>
              <T size={14} lh={19} color="sub">{d.type}</T>
            </View>
            {d.type !== 'Rest' ? <T size={15} lh={20} color="sub">{String(d.ex.length)}</T> : null}
            <Icon name="go" size={18} color="sub" />
          </Pressable>
        ))}
      </RowsCard>
      <Note>Long press a day to change it to push, pull, legs, upper, lower, full body or rest.</Note>
      <RowsCard>
        <Row first lead={<Icon d={GLOW_ICONS.bell} size={22} />} title="Gym alarm" trail={g.alarm} to="AlarmEdit" />
        <EditRow title="Default rest" value={rest} onChangeText={(s) => setRest(s.replace(/[^0-9]/g, ''))} onBlur={saveRest} suffix=" s" placeholder="90" keyboardType="number-pad" />
        <CycleRow title="Units" value={g.units} onPress={() => g.setUnits(g.units === 'kg' ? 'lb' : 'kg')} />
      </RowsCard>
    </Screen>
  );
}
