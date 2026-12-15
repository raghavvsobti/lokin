import { View } from 'react-native';

import { go } from '@/lib/routes';
import { Btn, Card, T, Track } from '@/ui';

import { dayLabel } from './seasons';
import { itemOf } from './items';
import type { SeasonState } from './state';

/** A season that is on: its quest, how far along it is, and the one look sold only now. */
export function SeasonCard({ s }: { s: SeasonState }) {
  const look = itemOf(s.look);
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <T w={700} style={{ flexShrink: 1 }}>{`${s.name} season`}</T>
        <T size={15} lh={20} w={700} color="tint">{`+${s.reward}`}</T>
      </View>
      <T size={14} lh={19} color="sub">{`${s.label}. Ends ${dayLabel(s.to)}.`}</T>
      <Track pct={Math.min(100, Math.round((s.ticks / s.quest) * 100))} h={10} />
      <T size={15} lh={20} w={600}>{s.claimed ? 'Quest done. Reward paid.' : `${Math.min(s.ticks, s.quest)} of ${s.quest} habits`}</T>
      {look ? <Btn kind="s" label={`${look.name}, ${look.cost} Spark`} onPress={() => go('SparkShop')} /> : null}
    </Card>
  );
}
