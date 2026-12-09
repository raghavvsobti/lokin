import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { back } from '@/lib/routes';
import { buzz } from '@/features/cards/srs';
import { TrailInput } from '@/features/cards/parts';
import { AREAS, numberOf, useGoals, type Area } from '@/features/goals/store';
import { useReading } from '@/features/reading/store';
import { HERO } from '@/theme';
import { Btn, Group, Header, Icon, NameCard, NavBtn, Note, Screen, Seg, type RowSpec } from '@/ui';

/** Artboard: design/screens/GoalAdd.dc.html. Doubles as the edit screen: GoalAdd?id=... */

type Kind = 'Goal' | 'Skill' | 'Book';
const KINDS: readonly Kind[] = ['Goal', 'Skill', 'Book'];

/** Sample values from the artboard, shown as hints. [name, a, a value, b, b value, next, nudge] */
const HINT: Record<Kind, [string, string, string, string, string, string, string]> = {
  Goal: ['Run 10 km', 'Area', 'Body', 'By', 'March', 'Run 6 km Saturday', 'Saturday, 7 am'],
  Skill: ['Guitar', 'Target', '20 hours', 'Practice', '4 times a week', 'Learn the F chord', 'Daily, 8 pm'],
  Book: ['A book on running', 'Pages', '280', 'Finish by', '31 January', 'Read 20 pages', 'Daily, 9:30 pm'],
};

export default function GoalAdd() {
  const { id, seg } = useLocalSearchParams<{ id?: string; seg?: string }>();
  const existing = useGoals((s) => s.goals.find((g) => g.id === id));
  const upsert = useGoals((s) => s.upsert);
  const remove = useGoals((s) => s.remove);
  const addBook = useReading((s) => s.addBook);

  const [kind, setKind] = useState<Kind>(existing?.kind ?? (KINDS.includes(seg as Kind) ? (seg as Kind) : 'Goal'));
  const [name, setName] = useState(existing?.name ?? '');
  const [area, setArea] = useState<Area>(existing?.area ?? 'Body');
  const [a, setA] = useState(existing?.kind === 'Skill' ? `${existing.target} ${existing.unit}`.trim() : '');
  const [b, setB] = useState(existing?.by ?? '');
  const [done, setDone] = useState(existing ? String(existing.done) : '');
  const [next, setNext] = useState(existing?.next ?? '');
  const [nudge, setNudge] = useState(existing?.nudge ?? '');
  const h = HINT[kind];

  const save = () => {
    const nm = name.trim();
    if (!nm) { buzz('warn'); return; }
    if (kind === 'Book') {
      addBook({ title: nm, pages: Number(a) || 280, finishBy: b.trim(), daily: next.trim(), nudge: nudge.trim() });
    } else {
      const num = kind === 'Skill' ? numberOf(a) : numberOf(nm);
      const keepTarget = existing && existing.kind === kind && kind === 'Goal' && existing.name === nm;
      upsert({
        id: existing?.id,
        kind,
        name: nm,
        area: kind === 'Skill' ? 'Me' : area,
        done: Number(done) || 0,
        target: keepTarget ? existing.target : num?.n ?? 1,
        unit: keepTarget ? existing.unit : kind === 'Skill' ? num?.unit ?? 'hours' : num?.unit === 'days' ? '' : num?.unit ?? '',
        by: b.trim(),
        next: next.trim(),
        nudge: nudge.trim(),
        link: existing?.link,
      });
    }
    buzz('done');
    back('Goals');
  };

  const input = (v: string, set: (s: string) => void, hint: string, label: string, numeric?: boolean) => (
    <TrailInput value={v} onChangeText={set} placeholder={hint} accessibilityLabel={label} keyboardType={numeric ? 'number-pad' : 'default'} />
  );

  const rows: RowSpec[] = [
    kind === 'Goal'
      ? { key: 'a', title: h[1], trail: area, onPress: () => setArea(AREAS[(AREAS.indexOf(area) + 1) % AREAS.length]) }
      : { key: 'a', title: h[1], trail: input(a, setA, h[2], h[1], kind === 'Book') },
    { key: 'b', title: h[3], trail: input(b, setB, h[4], h[3]) },
    ...(existing && !existing.link ? [{ key: 'd', title: 'Done so far', trail: input(done, setDone, '0', 'Done so far', true) }] : []),
    { key: 'n', title: 'Next step', trail: input(next, setNext, h[5], 'Next step') },
    { key: 'z', lead: <Icon name="bell" size={22} />, title: 'Nudge me', trail: input(nudge, setNudge, h[6], 'Nudge me') },
  ];

  return (
    <Screen tab="learn" gap={12} header={
      <Header title={existing ? 'Edit goal' : 'Add to Brain'} back={{ label: 'Cancel', to: 'Goals' }} right={<NavBtn label="Save" onPress={save} />} />
    }>
      {existing ? null : <Seg options={KINDS} value={kind} onChange={setKind} />}
      <NameCard label={kind} value={name} onChangeText={setName} placeholder={h[0]} bg={HERO.lav} size={26} />
      <Group rows={rows} />
      <Note>Pick one next step. Then go.</Note>
      {existing && !existing.link ? <Btn label="Remove goal" kind="s" onPress={() => { remove(existing.id); back('Goals'); }} /> : null}
    </Screen>
  );
}
