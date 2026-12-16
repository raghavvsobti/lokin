import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { useBp } from '@/features/bento/Grid';
import { Icon, Press, Section, T } from '@/ui';
import type { IconName } from '@/ui/icon';
import { shortcuts } from './catalog';
import { useDiscover } from './store';

function Chip({ icon, name, to }: { icon: IconName; name: string; to: string }) {
  const { c } = useTheme();
  return (
    <Press onPress={() => go(to)} accessibilityRole="link" accessibilityLabel={`Shortcut, ${name}`} to={0.94}
      style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 24, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name={icon} size={20} />
      <T size={15} lh={20} w={600}>{name}</T>
    </Press>
  );
}

/** A scrolling row of the places a person pins or opens most, ending in More. Nothing when there are none. */
export function Shortcuts() {
  const off = useDiscover((s) => s.off);
  const pins = useDiscover((s) => s.pins);
  const opened = useDiscover((s) => s.opened);
  const list = useMemo(() => shortcuts({ off, pins, opened }), [off, pins, opened]);
  const bp = useBp();
  if (list.length === 0) return null;
  const chips = (
    <>
      {list.map((f) => <Chip key={f.id} icon={f.icon} name={f.name} to={f.id} />)}
      <Chip icon="list" name="More" to="More" />
    </>
  );
  // Big web windows have room: the chips wrap instead of scrolling off the edge.
  if (bp !== 'phone') {
    return (
      <View style={{ gap: 12 }}>
        <Section title="Your shortcuts" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 2 }}>{chips}</View>
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Section title="Your shortcuts" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 2, paddingVertical: 2 }}>
        {chips}
      </ScrollView>
    </View>
  );
}
