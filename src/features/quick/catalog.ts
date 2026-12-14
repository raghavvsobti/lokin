import type { IconName } from '@/ui/icon-paths';

/**
 * What each quick action is, with nothing that runs. The widgets render in a background task that
 * should not load the stores, so they read this file and never `actions.ts`.
 */
export type QuickMeta = {
  /** Used in `lokin://Do?a=<id>`. Never changes. */
  id: string;
  label: string;
  /** At most 10 characters, for one cell of a home screen widget. */
  short: string;
  icon: IconName;
  /** `open` goes to a screen. `log` writes a record first. */
  kind: 'open' | 'log';
};

export const QUICK_META: readonly QuickMeta[] = [
  { id: 'note', label: 'Write a note', short: 'Note', icon: 'pen', kind: 'open' },
  { id: 'task', label: 'Add a task', short: 'Task', icon: 'check', kind: 'open' },
  { id: 'reminder', label: 'Add a reminder', short: 'Reminder', icon: 'bell', kind: 'open' },
  { id: 'manifest', label: 'Manifest', short: 'Manifest', icon: 'grow', kind: 'open' },
  { id: 'zen', label: 'Start Zen', short: 'Zen', icon: 'moon', kind: 'open' },
  { id: 'water', label: 'Log water', short: 'Water', icon: 'cup', kind: 'log' },
  { id: 'mood', label: 'Log mood', short: 'Mood', icon: 'face', kind: 'open' },
  { id: 'coffee', label: 'Log a coffee', short: 'Coffee', icon: 'cup', kind: 'log' },
  // Alcohol is not tracked yet. Sips is where a drink is logged, so this opens it.
  { id: 'alcohol', label: 'Log a drink', short: 'Alcohol', icon: 'cup', kind: 'open' },
  { id: 'haircut', label: 'Log a haircut', short: 'Haircut', icon: 'face', kind: 'log' },
  { id: 'beard', label: 'Log a beard trim', short: 'Beard', icon: 'face', kind: 'log' },
  { id: 'checkin', label: 'Check-in', short: 'Check-in', icon: 'check', kind: 'open' },
  { id: 'habit', label: 'The grind', short: 'Grind', icon: 'today', kind: 'open' },
  { id: 'search', label: 'Search', short: 'Search', icon: 'find', kind: 'open' },
];

/** The deep link a widget cell or shortcut opens. */
export const linkFor = (id: string): string => `lokin://Do?a=${id}`;
