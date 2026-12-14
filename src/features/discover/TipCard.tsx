import { useMemo } from 'react';
import { View } from 'react-native';

import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { Btn, Card, T } from '@/ui';
import { tipFor } from './catalog';
import { useDiscover } from './store';

/** One place to try today. "Not for me" never suggests it again. Nothing when tips are off or used up. */
export function TipCard() {
  const day = useDayKey();
  const off = useDiscover((s) => s.off);
  const opened = useDiscover((s) => s.opened);
  const skipped = useDiscover((s) => s.skipped);
  const tips = useDiscover((s) => s.tips);
  const skipTip = useDiscover((s) => s.skipTip);
  const tip = useMemo(() => tipFor({ off, opened, skipped, tips }, day), [off, opened, skipped, tips, day]);
  if (!tip) return null;
  return (
    <Card style={{ gap: 6 }}>
      <T size={14} lh={18} w={600} color="sub">Try this</T>
      <T size={19} lh={24} w={700} title>{tip.name}</T>
      <T color="sub">{tip.line}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
        <Btn label="Open" onPress={() => go(tip.id)} style={{ minHeight: 44 }} />
        <Btn label="Not for me" kind="s" onPress={() => skipTip(tip.id)} style={{ minHeight: 44 }} />
      </View>
    </Card>
  );
}
