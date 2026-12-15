/** One evening ping when today has no journal page. With no memory saved today either, it also offers a memory. */
import { live } from '@/lib/record';
import { registerPlanner, type PingRequest, type Snap } from '@/lib/notify';
import { journal } from '@/features/nudges/tone';
import { toneOf } from '@/features/nudges/read';
import { dayKey, type Ms } from '@/lib/time';
import type { JournalData } from './store';

/** What the planner reads of the memories store. It cannot import that feature (D10). */
type MemoriesSnap = { memories: { day: string; deletedAt: number | null }[] };

export function planJournal(snap: Snap, at: Ms): PingRequest[] {
  const j = snap.journal as JournalData | undefined;
  const nudges = snap.nudges as { journalAt: number | null } | undefined;
  const mem = snap.memories as MemoriesSnap | undefined;
  const min = nudges ? nudges.journalAt : 1260;
  if (!j || min === null) return [];
  const today = dayKey(at);
  const written = live(j.entries).some((e) => e.day === today);
  const kept = !!mem && mem.memories.some((m) => m.deletedAt === null && m.day === today);
  const text = journal(toneOf(snap), { offerMemory: !written && !kept });
  return [{
    key: 'journal:evening', kind: 'journal', ownerId: 'evening', when: { type: 'daily', min },
    ...(written ? { skip: [today] } : {}),
    title: text.title, body: text.body, to: 'Journal',
  }];
}

registerPlanner('journal', ['journal', 'nudges', 'memories'], planJournal);
