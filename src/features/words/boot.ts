import { registry } from '@/lib/registry';
import { useWords } from './store';

/**
 * At launch, once the store has loaded: for someone who uses Word drop, save the next 7 days of
 * drops so each dated ping names the words that day will show. Someone who never opened Word drop
 * gets nothing, and Brain keeps saying "Set up".
 */
export async function bootWords(): Promise<void> {
  await registry.whenHydrated(['words'], 2000);
  const s = useWords.getState();
  if (s.prefs.askedPing || s.drops.some((d) => d.deletedAt === null)) s.planAhead();
}

if (typeof jest === 'undefined') void bootWords();
