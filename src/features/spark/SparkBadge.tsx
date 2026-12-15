import { View } from 'react-native';

import { count } from '@/lib/format';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { HERO, ON_HERO, useTheme } from '@/theme';
import { Icon, Press, T } from '@/ui';

const BOLT = '<path d="M13 2 5 13h6l-1 9 8-11h-6z" fill="currentColor"/>';

/**
 * A small pill in the sub line of Today's header: the level and the Spark in hand. It opens the Spark screen.
 */
export function SparkBadge() {
  const { dark } = useTheme();
  const s = useStat('spark.summary');
  // Quiet mode hides the badge.
  if (!s || s.quiet) return null;
  return (
    <Press onPress={() => go('Spark')} accessibilityRole="button" accessibilityLabel={`Spark. Level ${s.level.level}. ${count(s.balance)} Spark.`} to={0.95}
      style={{ minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 22, backgroundColor: HERO.butter, borderWidth: 1.5, borderColor: dark ? 'rgba(246,240,228,0.25)' : '#17140f' }}>
      <T size={14} lh={18} w={700} color={ON_HERO}>{`Lv ${s.level.level}`}</T>
      <View style={{ width: 1.5, height: 16, backgroundColor: ON_HERO, opacity: 0.35 }} />
      <Icon d={BOLT.replace('currentColor', ON_HERO)} size={14} color={ON_HERO} sw={1.5} />
      <T size={14} lh={18} w={700} color={ON_HERO}>{count(s.balance)}</T>
    </Press>
  );
}
