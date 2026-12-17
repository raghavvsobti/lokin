import { View } from 'react-native';

import { useTheme } from '@/theme';
import { useBp } from '@/features/bento/Grid';
import { Icon, Press, T } from '@/ui';

import { QUICK_ACTIONS, type QuickAction } from './actions';
import { perform } from './useQuick';

const INK = '#17140f';

/**
 * One launcher tile: a coloured sticker with the icon, the label under it.
 * Actions that log in one tap carry a small bolt.
 */
function Tile({ a, onRun }: { a: QuickAction; onRun: (a: QuickAction) => void }) {
  const { c, pro } = useTheme();
  const bp = useBp();
  return (
    <Press onPress={() => onRun(a)} accessibilityRole="button" accessibilityLabel={a.label}
      accessibilityHint={a.kind === 'log' ? 'Logs it now.' : undefined}
      style={{ width: bp === 'phone' ? '25%' : bp === 'tablet' ? '16.6667%' : bp === 'desktop' ? '12.5%' : '10%', minWidth: 72, paddingHorizontal: 3, paddingVertical: 6, alignItems: 'center', gap: 6 }}>
      <View style={{ width: 58, height: 58 }}>
        {pro ? null : <View style={{ position: 'absolute', left: 3, top: 3, width: 56, height: 56, borderRadius: 20, backgroundColor: c.ink }} />}
        <View style={{ width: 56, height: 56, borderRadius: pro ? 14 : 20, backgroundColor: pro ? c.fill : a.tone, borderWidth: pro ? 1 : 2, borderColor: pro ? c.line : c.ink, alignItems: 'center', justifyContent: 'center' }}>
          {a.d ? <Icon d={a.d} size={pro ? 24 : 26} color={pro ? c.ink : INK} sw={pro ? 1.75 : 2} /> : <Icon name={a.icon} size={pro ? 24 : 26} color={pro ? c.ink : INK} sw={pro ? 1.75 : 2} />}
        </View>
        {a.kind === 'log' ? (
          <View style={{ position: 'absolute', right: -6, top: -6, width: pro ? 18 : 22, height: pro ? 18 : 22, borderRadius: 11, backgroundColor: pro ? c.pop : c.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Icon d='<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>' size={13} color={c.onink} sw={2.2} />
          </View>
        ) : null}
      </View>
      <T size={13} lh={17} w={600} center maxFontSizeMultiplier={1.25}>{a.label}</T>
    </Press>
  );
}

function Row({ title, items, onRun }: { title: string; items: readonly QuickAction[]; onRun: (a: QuickAction) => void }) {
  return (
    <View style={{ gap: 4 }}>
      <T size={13} lh={18} w={700} color="sub">{title}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {items.map((a) => <Tile key={a.id} a={a} onRun={onRun} />)}
      </View>
    </View>
  );
}

/** Every quick action as launcher tiles, one-tap logs first. Pressing one runs it and goes where it lands. */
export function QuickGrid({ onRun = perform }: { onRun?: (a: QuickAction) => void }) {
  const { c } = useTheme();
  const logs = QUICK_ACTIONS.filter((a) => a.kind === 'log');
  const opens = QUICK_ACTIONS.filter((a) => a.kind === 'open');
  return (
    <View accessibilityRole="menu" style={{ gap: 12, padding: 12, borderRadius: 26, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.line }}>
      <Row title="One tap logs it" items={logs} onRun={onRun} />
      <Row title="Jump in" items={opens} onRun={onRun} />
    </View>
  );
}
