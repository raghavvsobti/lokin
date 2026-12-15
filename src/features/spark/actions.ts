import { addBoughtFreeze, addRepair, addRestPass, boughtFreezesInHand, repairableDay, restPassDays } from '@/features/habits/actions';
import { newId } from '@/lib/id';
import { stat } from '@/lib/stats';
import { addDays, dayKey, now, type Day } from '@/lib/time';

import { earnedOver, windowOf, WINDOW } from './earn';
import { mysteryPick } from './hooks';
import { FREEZE_CAP, itemOf, type Item } from './items';
import { isSeasonOn, SEASONS } from './seasons';
import { boostDaysOf, ownedOf, useSparkStore } from './store';
import { sparkInput } from './selectors';

/** `got` is the look a mystery box gave. */
export type Buy = { ok: true; item: Item; got?: Item } | { ok: false; reason: string };

/** Days ahead a rest day pass can plan. */
export const REST_AHEAD = 60;

const refuse = (reason: string): Buy => ({ ok: false, reason });

/** Everything owned right now, worked out from what was bought and won. */
export const ownedNow = (): string[] => ownedOf(useSparkStore.getState());

/** Spark in hand right now. */
export const balanceNow = (): number => stat('spark.summary')?.balance ?? 0;

/** Why an item cannot be bought now, or null when it can. Reads the balance and what is in hand. `day` is the day a rest pass is for. */
export function whyNot(id: string, day?: Day): string | null {
  const item = itemOf(id);
  if (!item) return 'That is not for sale.';
  const st = useSparkStore.getState();
  const today = dayKey();
  const owned = ownedOf(st);
  if (item.kind === 'unlock' && owned.includes(item.id)) return 'You already have it.';
  if (item.kind === 'unlock' && item.season && !isSeasonOn(item.season, today)) return `Only on sale in the ${SEASONS[item.season as keyof typeof SEASONS]?.name ?? 'season'} season.`;
  if (item.kind === 'repair' && repairableDay() === null) return 'There is no broken streak to repair.';
  if (item.kind === 'rest' && day !== undefined) {
    if (day <= today) return 'Pick a day after today.';
    if (day > addDays(today, REST_AHEAD)) return 'Pick a day within the next 60 days.';
    if (restPassDays().includes(day)) return 'That day is already a day off.';
  }
  if (item.kind === 'mystery' && mysteryPick('probe', owned) === null) return 'You own every look.';
  const have = balanceNow();
  if (have < item.cost) return `You need ${item.cost - have} more Spark.`;
  if (item.kind === 'freeze' && boughtFreezesInHand() >= FREEZE_CAP) return `You already hold ${FREEZE_CAP} bought freezes.`;
  if (item.kind === 'boost' && st.boostDay !== null && st.boostDay >= today) return 'A double Spark day is already lined up.';
  return null;
}

/** Buy one thing. Takes the Spark and gives the thing, or refuses with a line that says why. `day` is the day a rest pass is for. */
export function buy(id: string, day?: Day): Buy {
  const item = itemOf(id);
  const why = whyNot(id, day);
  if (!item || why) return refuse(why ?? 'That is not for sale.');
  if (item.kind === 'rest' && day === undefined) return refuse('Pick a day first.');
  const st = useSparkStore.getState();
  const at = now();
  if (item.kind === 'freeze') {
    addBoughtFreeze();
    st.spend(item.id, item.cost, at);
  } else if (item.kind === 'repair') {
    addRepair();
    st.spend(item.id, item.cost, at);
  } else if (item.kind === 'rest') {
    addRestPass(day as Day);
    st.spend(item.id, item.cost, at, day);
  } else if (item.kind === 'boost') {
    const next = addDays(dayKey(at), 1);
    st.spend(item.id, item.cost, at, next);
    st.setBoostDay(next);
  } else if (item.kind === 'mystery') {
    // The look comes from the purchase id, so every phone that sees the purchase agrees on it.
    const pid = newId();
    const pick = mysteryPick(pid, ownedOf(st));
    const got = pick ? itemOf(pick) : undefined;
    if (!got) return refuse('You own every look.');
    // The look is written on the purchase, so it is owned the moment the purchase is, on every phone.
    st.spend(item.id, item.cost, at, undefined, pid, got.id);
    return { ok: true, item, got };
  } else {
    // An unlock is owned because it was bought: `ownedOf` reads it from the purchase.
    st.spend(item.id, item.cost, at);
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
