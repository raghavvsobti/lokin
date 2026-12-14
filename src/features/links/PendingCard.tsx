import { useStat } from '@/lib/stats';
import { Card } from '@/ui';

import { AskBody } from './AskTick';
import './selectors';

/**
 * Today's fallback: when a Zen session or a gym day finished and a linked habit is still not ticked,
 * ask about it here. Renders nothing when nothing is pending. Mount it once, near the top of Today.
 */
export function PendingCard() {
  const list = useStat('links.pending');
  const habit = list?.[0] ?? null;
  if (!habit) return null;
  return (
    <Card style={{ gap: 12, alignItems: 'stretch' }}>
      <AskBody habit={habit} />
    </Card>
  );
}
