import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { go } from '@/lib/routes';
import { buzz } from '@/features/cards/srs';
import { scheduleRecaps } from '@/features/recap/schedule';
import { forAI, useRecap, type Line, type Period } from '@/features/recap/store';
import { FLAME, HERO, useTheme } from '@/theme';
import { Card, Header, Hero, IconBtn, Screen, Section, Seg, T } from '@/ui';

/** Artboard: design/screens/Report.dc.html */

const PERIODS: readonly Period[] = ['Week', 'Month'];

function Lines({ rows, dot, plan }: { rows: Line[]; dot: string; plan?: { done: string[]; onPlan: (t: string) => void } }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2}>
      {rows.map((r, i) => {
        const planned = plan?.done.includes(r.t);
        return (
          <View key={r.t} style={{ minHeight: 54, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.line }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T lh={22} w={600}>{r.t}</T>
              <T size={14} lh={19} color="sub">{r.s}</T>
            </View>
            {plan ? (
              <Pressable onPress={() => plan.onPlan(r.t)} accessibilityRole="button" accessibilityLabel={`Plan it: ${r.t}`} hitSlop={4}
                style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: c.fill, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
                <T size={15} lh={20} w={600}>{planned ? 'Planned' : 'Plan it'}</T>
              </Pressable>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

export default function Report() {
  const { c } = useTheme();
  const recaps = useRecap((s) => s.recaps);
  const planned = useRecap((s) => s.planned);
  const plan = useRecap((s) => s.plan);
  const markSeen = useRecap((s) => s.markSeen);
  const [period, setPeriod] = useState<Period>('Week');
  const [copied, setCopied] = useState(false);
  const r = recaps[period];

  useEffect(() => {
    markSeen();
    scheduleRecaps().catch(() => {});
  }, [markSeen]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    await Clipboard.setStringAsync(forAI(r, period));
    buzz('done');
    setCopied(true);
  };

  // Plan it makes a task: the task editor opens with the focus line filled in.
  const onPlan = (t: string) => {
    plan(t);
    buzz('tap');
    go('TodoEdit', { title: t, from: 'Report' });
  };

  return (
    <Screen gap={12} header={
      <Header title={r.title} sub={copied ? 'Copied for AI. Paste it into any agent.' : r.range} back={{ label: 'Close', to: 'Main' }}
        right={<IconBtn icon={copied ? 'check' : 'send'} label="Copy for AI" onPress={copy} />} />
    }>
      <Seg options={PERIODS} value={period} onChange={setPeriod} />
      <Hero bg={HERO.lime} pad={0} style={{ paddingVertical: 18, paddingHorizontal: 20 }}>
        <T size={26} lh={31} w={800} title em={-0.02}>{r.big}</T>
        <T lh={22} style={{ marginTop: 6, marginBottom: 14 }}>{r.sub}</T>
        <View style={{ flexDirection: 'row', gap: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.15)' }}>
          {r.stats.map((x) => (
            <View key={x.t} style={{ flex: 1, minWidth: 0 }}>
              <T size={22} lh={27} w={800}>{x.n}</T>
              <T size={14} lh={19} color="sub">{x.t}</T>
            </View>
          ))}
        </View>
      </Hero>
      <Section title="Take care" />
      <Lines rows={r.care} dot={FLAME.outer} />
      <Section title="Focus next" />
      <Lines rows={r.focus} dot={c.tint} plan={{ done: planned, onPlan }} />
    </Screen>
  );
}
