import type { IconName } from '@/ui/icon-paths';

/**
 * What each quick action is, with nothing that runs. The widgets render in a background task that
 * should not load the stores, so they read this file and never `actions.ts`.
 */
export type QuickMeta = {
  /** Used in `betterish://Do?a=<id>`. Never changes. */
  id: string;
  label: string;
  /** At most 10 characters, for one cell of a home screen widget. */
  short: string;
  icon: IconName;
  /** `open` goes to a screen. `log` writes a record first. */
  kind: 'open' | 'log';
  /** The tile colour. Ink sits on all of them. */
  tone: string;
  /** A drawing of its own, when the app's icon set has none that fits. 24 by 24, line style. */
  d?: string;
};

const DROP = '<path d="M12 3s6 6.2 6 10.5a6 6 0 01-12 0C6 9.2 12 3 12 3z"/>';
const MUG = '<path d="M5 9h11v6a4 4 0 01-4 4H9a4 4 0 01-4-4z"/><path d="M16 10.5h1.2a2.4 2.4 0 010 4.8H16"/><path d="M8.5 3v2.5M12.5 3v2.5"/>';
const GLASS = '<path d="M6 4h12l-1.4 7.5a4.7 4.7 0 01-9.2 0z"/><path d="M12 16v4.5M8.5 20.5h7"/>';
const SCISSORS = '<circle cx="6" cy="7" r="2.6"/><circle cx="6" cy="17" r="2.6"/><path d="M8.2 8.6 20 18M8.2 15.4 20 6"/>';
const RAZOR = '<rect x="5" y="3" width="14" height="6.5" rx="2"/><path d="M8 6.2h8M12 9.5V21"/>';

export const QUICK_META: readonly QuickMeta[] = [
  { id: 'note', label: 'Write a note', short: 'Note', icon: 'pen', kind: 'open', tone: '#ffd447' },
  { id: 'task', label: 'Add a task', short: 'Task', icon: 'check', kind: 'open', tone: '#8fe0b0' },
  { id: 'reminder', label: 'Add a reminder', short: 'Reminder', icon: 'bell', kind: 'open', tone: '#f6a9bd' },
  { id: 'memory', label: 'Save a memory', short: 'Memory', icon: 'heart', kind: 'open', tone: '#d9c2f0' },
  { id: 'story', label: 'Write a story', short: 'Story', icon: 'pen', kind: 'open', tone: '#92c7ff' },
  { id: 'manifest', label: 'Manifest', short: 'Manifest', icon: 'grow', kind: 'open', tone: '#f0c892' },
  { id: 'zen', label: 'Start Zen', short: 'Zen', icon: 'moon', kind: 'open', tone: '#b9e3a1' },
  { id: 'water', label: 'Log water', short: 'Water', icon: 'cup', kind: 'log', tone: '#92c7ff', d: DROP },
  { id: 'mood', label: 'Log mood', short: 'Mood', icon: 'face', kind: 'open', tone: '#ffd447' },
  { id: 'coffee', label: 'Log a coffee', short: 'Coffee', icon: 'cup', kind: 'log', tone: '#f0c892', d: MUG },
  // Alcohol is not tracked yet. Sips is where a drink is logged, so this opens it.
  { id: 'alcohol', label: 'Log a drink', short: 'Alcohol', icon: 'cup', kind: 'open', tone: '#f6a9bd', d: GLASS },
  { id: 'haircut', label: 'Log a haircut', short: 'Haircut', icon: 'face', kind: 'log', tone: '#8fe0b0', d: SCISSORS },
  { id: 'beard', label: 'Log a beard trim', short: 'Beard', icon: 'face', kind: 'log', tone: '#92c7ff', d: RAZOR },
  { id: 'checkin', label: 'Check-in', short: 'Check-in', icon: 'check', kind: 'open', tone: '#ff9a7a' },
  { id: 'habit', label: 'The grind', short: 'Grind', icon: 'today', kind: 'open', tone: '#ff9a7a' },
  { id: 'ai', label: 'Ask Flick', short: 'Flick', icon: 'send', kind: 'open', tone: '#ff9a7a', d: '<path d="M5 15C5 12.7 5.9 11.3 7 10.2C7 11.6 7.7 12.5 8.6 12.5C8.1 9.1 10.2 4.1 15.6 1.8C14.3 3.9 14.5 5.9 15.9 7.9C17.4 10.2 19 12.2 19 15A7 7 0 0 1 5 15Z"/>' },
  { id: 'search', label: 'Search', short: 'Search', icon: 'find', kind: 'open', tone: '#e4dccb' },
];

/** The deep link a widget cell or shortcut opens. */
export const linkFor = (id: string): string => `betterish://Do?a=${id}`;
