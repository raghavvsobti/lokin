import { View } from 'react-native';

import { useTheme } from '@/theme';
import { Icon, Press, T } from '@/ui';

import { QUICK_ACTIONS, type QuickAction } from './actions';
import { perform } from './useQuick';

/** One button: icon and label. Wraps its words and never gets shorter than 44. */
function Cell({ a, onRun }: { a: QuickAction; onRun: (a: QuickAction) => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={() => onRun(a)} accessibilityRole="button" accessibilityLabel={a.label}
      accessibilityHint={a.kind === 'log' ? 'Logs it now.' : undefined}
      style={{ flexGrow: 1, flexBasis: 140, minWidth: 130, minHeight: 48 }}>
      <View style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 24, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line }}>
        <Icon name={a.icon} size={22} />
        <View style={{ flex: 1, minWidth: 0 }}><T w={600} lh={20} maxFontSizeMultiplier={1.3}>{a.label}</T></View>
      </View>
    </Press>
  );
}

/** Every quick action as a wrapping set of buttons. Pressing one runs it and goes where it lands. */
export function QuickGrid({ onRun = perform }: { onRun?: (a: QuickAction) => void }) {
  return (
    <View accessibilityRole="menu" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {QUICK_ACTIONS.map((a) => <Cell key={a.id} a={a} onRun={onRun} />)}
    </View>
  );
}
