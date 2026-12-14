import { useEffect } from 'react';
import { View } from 'react-native';

import { useStat } from '@/lib/stats';
import { Btn, Sheet, T } from '@/ui';

import { notNow, tickLinked } from './actions';
import { question, type Pending } from './logic';
import './selectors';

/** The question and its two buttons. Used by the sheet and by the card. */
export function AskBody({ habit, asking = true }: { habit: Pending; asking?: boolean }) {
  return (
    <View style={{ gap: 12, alignSelf: 'stretch' }}>
      {asking ? <T size={16} lh={22} accessibilityLiveRegion="polite">{question(habit.link, habit.name)}</T> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn kind="s" label="Not now" style={{ flex: 1 }} onPress={() => notNow(habit.id)} />
        <Btn label="Tick it" style={{ flex: 1 }} onPress={() => tickLinked(habit.id, habit.name)} />
      </View>
    </View>
  );
}

/**
 * Right after a Zen session or a gym day ends: asks whether to tick the habit linked to it.
 * Nothing is ticked without a press. Closing the sheet leaves the question for the card on Today. It asks about one habit at a time and calls `onClose` when none is left.
 */
export function AskTick({ kind, open, onClose }: { kind: 'zen' | 'gym'; open: boolean; onClose: () => void }) {
  const list = useStat('links.pending');
  const habit = list?.find((h) => h.link === kind) ?? null;
  useEffect(() => { if (open && !habit) onClose(); }, [open, habit, onClose]);
  return (
    <Sheet open={open && habit !== null} onClose={onClose} title={habit ? question(habit.link, habit.name) : ''}>
      {habit ? <AskBody habit={habit} asking={false} /> : null}
    </Sheet>
  );
}

