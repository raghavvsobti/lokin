import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, diffDays, type Day } from '@/lib/time';
import { backupAgeDays } from './logic';
import type { VaultIndexEntry } from './types';

declare module '@/lib/stats' {
  interface StatMap {
    'vault.docs': { arg: void; value: number };
    'vault.expiringSoon': { arg: number; value: number };
    'vault.expired': { arg: void; value: number };
    'vault.nextTicketDate': { arg: void; value: Day };
    'vault.lastBackupAgeDays': { arg: void; value: number };
    'vault.carPapers': { arg: void; value: { id: string; expires: Day | null; expired: boolean }[] };
  }
}

/** Documents that count for Handle this: not tickets, not dismissed. */
const watched = (docs: readonly VaultIndexEntry[]) => live(docs).filter((d) => d.type !== 'Ticket' && d.expires && d.dismissedAt === null);

/** All of these read the plain index, so they work while the vault is locked. */
registerStats([
  defineStat({ id: 'vault.docs', needs: ['vault'], daily: false, fn: (s) => live(s.vault.docs).length }),
  defineStat({
    id: 'vault.expiringSoon',
    needs: ['vault'],
    fn: (s, at, days) => watched(s.vault.docs).filter((d) => { const n = diffDays(dayKey(at), d.expires!); return n >= 0 && n <= days; }).length,
  }),
  defineStat({ id: 'vault.expired', needs: ['vault'], fn: (s, at) => watched(s.vault.docs).filter((d) => d.expires! < dayKey(at)).length }),
  defineStat({
    id: 'vault.nextTicketDate',
    needs: ['vault'],
    fn: (s, at) => live(s.vault.docs).filter((d) => d.type === 'Ticket' && d.expires && d.expires >= dayKey(at)).map((d) => d.expires!).sort()[0] ?? null,
  }),
  defineStat({ id: 'vault.lastBackupAgeDays', needs: ['vault'], fn: (s, at) => backupAgeDays(s.vault.settings.lastBackup, at) }),
  defineStat({
    id: 'vault.carPapers',
    needs: ['vault'],
    fn: (s, at) => live(s.vault.docs).filter((d) => d.car).map((d) => ({ id: d.id, expires: d.expires, expired: !!d.expires && d.expires < dayKey(at) })),
  }),
]);
