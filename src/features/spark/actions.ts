import { addBoughtFreeze, boughtFreezesInHand } from '@/features/habits/actions';
import { stat } from '@/lib/stats';
import { addDays, dayKey, now, type Day } from '@/lib/time';

import { earnedOver, windowOf, WINDOW } from './earn';
import { FREEZE_CAP, itemOf, type Item } from './items';
import { boostDaysOf, useSparkStore } from './store';
import { sparkInput } from './selectors';

export type Buy = { ok: true; item: Item } | { ok: false; reason: string };

const refuse = (reason: string): Buy => ({ ok: false, reason });

/** Spark in hand right now. */
export const balanceNow = (): number => stat('spark.summary')?.balance ?? 0;

/** Why an item cannot be bought now, or null when it can. Reads the balance and what is in hand. */
export function whyNot(id: string): string | null {
  const item = itemOf(id);
  if (!item) return 'That is not for sale.';
  const st = useSparkStore.getState();
  if (item.kind === 'unlock' && st.owned.includes(item.id)) return 'You already have it.';
  const have = balanceNow();
  if (have < item.cost) return `You need ${item.cost - have} more Spark.`;
  if (item.kind === 'freeze' && boughtFreezesInHand() >= FREEZE_CAP) return `You already hold ${FREEZE_CAP} bought freezes.`;
  if (item.kind === 'boost' && st.boostDay !== null && st.boostDay >= dayKey()) return 'A double Spark day is already lined up.';
  return null;
}

/** Buy one thing. Takes the Spark and gives the thing, or refuses with a line that says why. */
export function buy(id: string): Buy {
  const item = itemOf(id);
  const why = whyNot(id);
  if (!item || why) return refuse(why ?? 'That is not for sale.');
  const st = useSparkStore.getState();
  const at = now();
  if (item.kind === 'freeze') {
    addBoughtFreeze();
    st.spend(item.id, item.cost, at);
  } else if (item.kind === 'boost') {
    const day = addDays(dayKey(at), 1);
    st.spend(item.id, item.cost, at, day);
    st.setBoostDay(day);
  } else {
    st.spend(item.id, item.cost, at);
    st.unlock(item.id);
  }
  return { ok: true, item };
}

/**
 * Once a day, on app open: days that fell out of the 365 day window move into `before`, so a
 * person's lifetime Spark never drops when old days leave. The first open only marks where the
 * window stood. Safe to run any number of times.
 * @returns the Spark rolled over
 */
export function rollWindow(today: Day = dayKey()): number {
  const st = useSparkStore.getState();
  const last = addDays(today, -WINDOW);
  if (st.rolled === '') {
    // Nothing earned yet: leave the store untouched, so a phone with no data still reads as empty and
    // sample data stays on offer. The days that leave the window before anything is earned are empty.
    const win = windowOf(today);
    if (earnedOver(sparkInput(win, now(), boostDaysOf(st)), win).total === 0 && st.spent.length === 0) return 0;
    st.roll(last, st.before);
    return 0;
  }
  if (st.rolled >= last) return 0;
  const range = { from: addDays(st.rolled, 1), to: last };
  const got = earnedOver(sparkInput(range, now(), boostDaysOf(st)), range).total;
  st.roll(last, st.before + got);
  return got;
}
