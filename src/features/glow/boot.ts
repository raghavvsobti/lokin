/**
 * Keeps the lock screen's copy of the emergency card (GLOW Emergency R7) in step with the card and
 * the medicine cabinet, whichever screen changed them. An empty card and cabinet delete the copy,
 * so erase and demo off leave nothing readable on the lock screen.
 */
import * as SecureStore from 'expo-secure-store';

import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';

import { currentLine } from '../medicine/logic';
import { MIRROR_KEY, mirrorOf, writeMirror } from './emergency';
import { useGlow, type EmergencyCard } from './store';

const blank = (c: EmergencyCard): boolean =>
  !c.blood && c.allergies.length === 0 && c.conditions.length === 0 && !c.otherMeds.trim() && !c.numberOverride
  && Object.values(c.contacts).every((x) => !x.name.trim() && !x.phone.trim());

/** Unknown at launch, so the first sync after hydration always writes or deletes. */
let last: string | null = null;
let pending: Promise<unknown> = Promise.resolve();

function sync(): void {
  // Never act on the empty state a store has before it has read the phone (it would delete a real card).
  if (!useGlow.persist.hasHydrated() || !registry.get('medicine')?.hydrated()) return;
  const card = useGlow.getState().card;
  const lines = (stat('medicine.current') ?? []).map(currentLine);
  const next = blank(card) && lines.length === 0 ? '' : JSON.stringify(mirrorOf(card, lines));
  if (next === last) return;
  last = next;
  pending = pending.then(async () => { if (next) await writeMirror(JSON.parse(next)); else await SecureStore.deleteItemAsync(MIRROR_KEY).catch(() => undefined); });
}

/** Waits for the last write. Tests use it. */
export async function flushMirror(): Promise<void> {
  sync();
  await pending;
}

useGlow.subscribe(sync);
useGlow.persist.onFinishHydration(sync);
// The medicine store registers itself on import (features/index loads it before this file).
const med = registry.get('medicine');
med?.subscribe(sync);
void med?.whenHydrated().then(sync);
