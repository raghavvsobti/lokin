import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { findAction } from '@/features/quick/actions';
import { canPin, pinWidget, widgetCount } from '@/features/quick/pin';
import { perform } from '@/features/quick/useQuick';
import { WIDGET_COLORS, WIDGETS, cellsOf, rowsOf, type WidgetDef } from '@/features/quick/widgets';
import { useTheme } from '@/theme';
import { Btn, Card, Header, Icon, Note, Press, Screen, Section, T, toast } from '@/ui';

/** Artboard: design/screens/Widget.dc.html ("Home screen widgets") */

const STEPS = ['Hold an empty spot on your home screen', 'Tap Widgets', 'Find Betterish and drag one out'];

const WORDS: Record<string, string> = {
  LokinShortcuts: 'Eight one tap cells: water, coffee, mood, a note, a task, a reminder, Zen and manifest.',
  LokinQuickLog: 'Water, coffee, haircut and beard trim log when you tap. Alcohol opens Sip check.',
};

/** The widget as it looks on the home screen. Each cell runs the same quick action the real one links to. */
function Preview({ def }: { def: WidgetDef }) {
  const { dark } = useTheme();
  const k = dark ? WIDGET_COLORS.dark : WIDGET_COLORS.light;
  const rows = rowsOf(cellsOf(def), def.cols);
  return (
    <View style={{ backgroundColor: k.paper, borderRadius: 24, padding: 8, gap: 8, borderWidth: 1, borderColor: k.line }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 8 }}>
          {row.map((cell) => (
            <Press key={cell.id} onPress={() => { const a = findAction(cell.id); if (a) perform(a); }} accessibilityRole="button" accessibilityLabel={cell.label}
              style={{ flex: 1, minHeight: 64 }}>
              <View style={{ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8, borderRadius: 18, backgroundColor: k.cell, borderWidth: 1, borderColor: k.line }}>
                <View style={{ width: 36, height: 36, borderRadius: 13, backgroundColor: cell.tone, borderWidth: 2, borderColor: '#17140f', alignItems: 'center', justifyContent: 'center' }}>
                  {cell.d ? <Icon d={cell.d} size={20} color="#17140f" sw={2} /> : <Icon name={cell.icon} size={20} color="#17140f" sw={2} />}
                </View>
                <T size={12} lh={15} w={600} center color={k.ink} maxFontSizeMultiplier={1.2}>{cell.short}</T>
              </View>
            </Press>
          ))}
        </View>
      ))}
    </View>
  );
}

/** "Add to home screen": asks the launcher to place it. Shows how many are already out. */
function AddButton({ def }: { def: WidgetDef }) {
  const [count, setCount] = useState(() => widgetCount(def.name));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setCount(widgetCount(def.name)); });
    return () => sub.remove();
  }, [def.name]);
  const add = () => {
    if (pinWidget(def.name)) toast('Confirm on the card to place it.');
    else toast('Your launcher cannot add it from here. Use the steps below.');
  };
  return (
    <View style={{ gap: 8 }}>
      <Btn label={count > 0 ? 'Add another' : 'Add to home screen'} onPress={add} />
      {count > 0 ? <Note>{count === 1 ? 'One is on your home screen.' : `${count} are on your home screen.`}</Note> : null}
    </View>
  );
}

export default function Widget() {
  const { c } = useTheme();
  const android = Platform.OS === 'android';
  const pin = canPin();
  return (
    <Screen header={<Header title="Home screen widgets" sub="One tap from your home screen." back={{ label: 'Settings', to: 'Settings' }} />} gap={16}>
      {android ? null : (
        <Card>
          <T accessibilityLiveRegion="polite">Home screen widgets are Android only for now. Here is what they do. Tap a cell to try it.</T>
        </Card>
      )}
      {WIDGETS.map((def) => (
        <View key={def.name} style={{ gap: 12 }}>
          <Section title={def.label} />
          <Note>{WORDS[def.name] ?? def.description}</Note>
          <Preview def={def} />
          {pin ? <AddButton def={def} /> : null}
        </View>
      ))}
      {android ? (
        <>
          <Section title={pin ? 'Or add one by hand' : 'Add one'} />
          <Card>
            {STEPS.map((s, i) => (
              <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingVertical: 4 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
                  <T size={15} lh={20} w={700}>{i + 1}</T>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}><T>{s}</T></View>
              </View>
            ))}
          </Card>
          <Note>Drag it as wide as you like. The cells grow with it.</Note>
        </>
      ) : null}
      <Note>The same quick actions are on the More tab.</Note>
    </Screen>
  );
}
