import type { BaseRecord } from '@/lib/record';
import type { Day, Min, Ms } from '@/lib/time';

export const DOC_TYPES = ['ID', 'Ticket', 'Insurance', 'Bill'] as const;
export type DocType = (typeof DOC_TYPES)[number];

/** How long before the date the reminder rings. */
export type RemindKey = '1d' | '1w' | '1m' | '3m' | '6m';

export type VaultFile = {
  /** Relative path of the encrypted file under the document folder. */
  path: string;
  /** Original name, only ever stored inside the encrypted list. */
  name: string;
  mime: string;
  bytes: number;
  pages: number | null;
};

/** One document with everything private about it. Lives encrypted, and in memory while unlocked. */
export type VaultDoc = {
  id: string;
  name: string;
  type: DocType;
  /** Expiry, renewal or travel day. Tickets keep the time in `time`. */
  expires: Day | null;
  /** False when only the month was known and `expires` holds the 1st. */
  dayKnown: boolean;
  time: Min | null;
  remind: RemindKey;
  file: VaultFile | null;
  car: boolean;
  route: { from: string; to: string } | null;
  /** A document of an older build whose file was already gone. Shows `File missing. Add it again.` */
  fileMissing?: boolean;
  createdAt: Ms;
  updatedAt: Ms;
};

/** What the plain index keeps: nothing a stranger could use. Stash, stats and pings read only this. */
export type VaultIndexEntry = BaseRecord & {
  type: DocType;
  expires: Day | null;
  remind: RemindKey;
  car: boolean;
  /** Hidden from Handle this until the expiry changes. */
  dismissedAt: Ms | null;
  /** Encrypted file, random name, no content. */
  blob: { path: string; bytes: number } | null;
  /** Kept only while "Show names in alerts" is on. */
  name?: string;
  /**
   * A document an older build kept in plain JSON, waiting for the first unlock to encrypt it.
   * Removed by `adoptLegacy` once the encrypted list is saved.
   */
  plain?: import('./legacy').LegacyDoc;
};

export type AutoLock = 'now' | '1m' | '5m';

export type VaultSettings = {
  autoLock: AutoLock;
  blockScreenshots: boolean;
  showNamesInAlerts: boolean;
  lastBackup: Ms | null;
  lastBackupVerified: boolean;
};
