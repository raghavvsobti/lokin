import { go } from '@/lib/routes';
import { ProgressItem } from '@/features/cards/parts';
import { AREAS, useGoals, type Goal } from '@/features/goals/store';
import { finishedThisYear, useReading } from '@/features/reading/store';
import { useTheme } from '@/theme';
import { Card, Fragment, Header, IconBtn, Note, Screen, Section } from '@/ui';

/** Artboard: design/screens/Goals.dc.html */

export default function Goals() {
  const { c } = useTheme();
  const goals = useGoals((s) => s.goals);
  const books = useReading((s) => finishedThisYear(s.books));
  const done = (g: Goal) => (g.link === 'books' ? books : g.done);
  const first = goals[0]?.id;

  return (
    <Screen tab="learn" header={<Header title="Big W’s" back={{ label: 'Brain', to: 'Cards' }} right={<IconBtn icon="plus" label="Add goal" to="GoalAdd" />} />}>
      {AREAS.map((area) => {
        const list = goals.filter((g) => g.area === area);
        if (!list.length) return null;
        return (
          <Fragment key={area}>
            <Section title={area} />
            <Card padH={16} padV={6}>
              {list.map((g, i) => (
                <ProgressItem key={g.id} first={i === 0} title={g.name}
                  value={`${done(g)} of ${g.target}${g.unit ? ` ${g.unit}` : ''}`}
                  sub={g.next ? `Next: ${g.next}` : undefined}
                  pct={g.target ? (done(g) / g.target) * 100 : 0}
                  color={g.id === first ? c.tint : c.ink}
                  onPress={() => go('GoalAdd', { id: g.id })} />
              ))}
            </Card>
          </Fragment>
        );
      })}
      <Note>Pick one next step. Then go.</Note>
    </Screen>
  );
}
