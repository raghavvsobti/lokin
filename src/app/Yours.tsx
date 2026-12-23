import { View } from 'react-native';

import { AREAS, FEATURES } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { useSparkStore } from '@/features/spark/store';
import { Btn, Header, Note, Screen, Section, Toggles } from '@/ui';

/** Artboard: design/screens/Yours.dc.html. One switch per place a person can hide. */

const SHOWN = AREAS.filter((a) => a.key !== 'app');

export default function Yours() {
  const off = useDiscover((s) => s.off);
  const tips = useDiscover((s) => s.tips);
  const setOn = useDiscover((s) => s.setOn);
  const setOff = useDiscover((s) => s.setOff);
  const setTips = useDiscover((s) => s.setTips);
  const quiet = useSparkStore((s) => s.quiet === true);
  const setQuiet = useSparkStore((s) => s.setQuiet);

  return (
    <Screen gap={16} header={<Header title="Your Betterish" sub="Switch off what you do not use." back={{ label: 'Settings', to: 'Settings' }} />}>
      <Note>Switched-off places hide from the tabs, More, search and tips. Your data stays. Switch them back on any time.</Note>
      <Toggles rows={[{ title: 'Daily tip', sub: 'One place you have not tried, on Today.', on: tips, onChange: setTips }, { title: 'Quiet mode', sub: 'Hides the Spark badge, pops, level ups and shop prompts. Spark still adds up.', on: quiet, onChange: setQuiet }]} />
      {SHOWN.map((a) => {
        const places = FEATURES.filter((f) => f.area === a.key && !f.core);
        if (places.length === 0) return null;
        return (
          <View key={a.key} style={{ gap: 16 }}>
            <Section title={a.label} />
            <Toggles rows={places.map((f) => ({ title: f.name, sub: f.line, on: !off.includes(f.id), onChange: (v: boolean) => setOn(f.id, v) }))} />
          </View>
        );
      })}
      {off.length > 0 ? <Btn label="Switch everything on" kind="s" onPress={() => setOff([])} /> : null}
    </Screen>
  );
}
