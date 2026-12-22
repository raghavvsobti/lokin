/** Every ping kind that ships in P1 (D12). */
export type PingKind =
  | 'habit' | 'alarm' | 'task' | 'brief' | 'water' | 'medicine' | 'sip' | 'gym' | 'salon'
  | 'wish' | 'squad' | 'calendar' | 'manifest' | 'zen' | 'learn' | 'cards' | 'words'
  | 'reading' | 'goal' | 'screentime' | 'refill' | 'gadget' | 'car' | 'home' | 'vault'
  | 'wardrobe' | 'packing' | 'recap' | 'checkin' | 'boost' | 'capsule' | 'journal' | 'coach';

/** Android channel families. The OS id is `<id>_v1` (D15). */
export type ChannelId = 'alarm' | 'alarm_novib' | 'reminder' | 'silent' | 'medicine' | 'digest' | 'water';

/** The rows on the Pings screen that switch kinds. The Daily brief row switches `briefOn` instead. */
export type PingRowId = 'manifest' | 'wish' | 'medicine' | 'water' | 'habits' | 'refill' | 'sip' | 'recap' | 'squad' | 'cards' | 'headsUp' | 'checkin' | 'boost' | 'journal' | 'words' | 'coach';

/** What the engine knows about a kind. */
export type KindInfo = {
  owner: 'TODAY' | 'GLOW' | 'SQUAD' | 'LEARN' | 'GROW' | 'DRIP' | 'STASH';
  defaultOn: boolean;
  channel: ChannelId;
  quiet: 'respect' | 'bypass';
  digest: boolean;
  exact: boolean;
  /** 1 is kept first when the budget is full (D16). */
  priority: number;
  /** `null` means per item switches only, or the Daily brief row. */
  row: PingRowId | null;
};

const k = (owner: KindInfo['owner'], channel: ChannelId, row: PingRowId | null, priority: number, o: Partial<KindInfo> = {}): KindInfo => ({
  owner, defaultOn: true, channel, quiet: 'respect', digest: false, exact: false, priority, row, ...o,
});

/** The kind table from D12 to D16. */
export const KINDS: Record<PingKind, KindInfo> = {
  medicine: k('GLOW', 'medicine', 'medicine', 1, { quiet: 'bypass', exact: true }),
  wish: k('SQUAD', 'medicine', 'wish', 2, { quiet: 'bypass', exact: true }),
  alarm: k('TODAY', 'alarm', null, 3, { exact: true }),
  task: k('TODAY', 'reminder', null, 4, { exact: true }),
  habit: k('TODAY', 'reminder', 'habits', 5),
  calendar: k('SQUAD', 'reminder', null, 6),
  manifest: k('GROW', 'reminder', 'manifest', 7, { exact: true }),
  // Its own loud channel with a pouring sound, so you know it is water before you look.
  water: k('GLOW', 'water', 'water', 8),
  brief: k('TODAY', 'digest', null, 9),
  sip: k('GLOW', 'reminder', 'sip', 9),
  gym: k('GLOW', 'reminder', 'habits', 9),
  zen: k('GROW', 'reminder', 'manifest', 9),
  screentime: k('LEARN', 'reminder', 'habits', 9),
  recap: k('LEARN', 'digest', 'recap', 9),
  squad: k('SQUAD', 'reminder', 'squad', 10, { digest: true }),
  reading: k('LEARN', 'reminder', 'habits', 10, { digest: true }),
  goal: k('LEARN', 'reminder', 'habits', 10, { digest: true }),
  learn: k('GROW', 'reminder', 'cards', 10, { digest: true, defaultOn: false }),
  cards: k('LEARN', 'reminder', 'cards', 10, { digest: true, defaultOn: false }),
  words: k('LEARN', 'reminder', 'words', 10),
  refill: k('STASH', 'silent', 'refill', 10, { digest: true }),
  gadget: k('STASH', 'silent', 'headsUp', 10, { digest: true }),
  car: k('STASH', 'silent', 'headsUp', 10, { digest: true }),
  home: k('STASH', 'silent', 'headsUp', 10, { digest: true }),
  vault: k('DRIP', 'reminder', 'headsUp', 10, { digest: true }),
  wardrobe: k('DRIP', 'silent', 'headsUp', 10, { digest: true }),
  packing: k('DRIP', 'reminder', 'headsUp', 10, { digest: true }),
  salon: k('GLOW', 'silent', 'headsUp', 10, { digest: true }),
  checkin: k('GLOW', 'reminder', 'checkin', 9),
  boost: k('GROW', 'digest', 'boost', 10),
  capsule: k('GROW', 'reminder', 'headsUp', 6),
  journal: k('LEARN', 'reminder', 'journal', 10),
  coach: k('TODAY', 'reminder', 'coach', 9),
};

/** All kinds, in table order. */
export const ALL_KINDS = Object.keys(KINDS) as PingKind[];

/** One switch on the Pings screen. */
export type PingRow = { id: PingRowId; title: string; kinds: PingKind[] };

const rowKinds = (id: PingRowId): PingKind[] => ALL_KINDS.filter((kind) => KINDS[kind].row === id);

const ROW_TITLES: readonly { id: PingRowId; title: string }[] = [
  { id: 'manifest', title: 'Manifest sessions' },
  { id: 'wish', title: 'Midnight wishes' },
  { id: 'medicine', title: 'Medicine' },
  { id: 'water', title: 'Water' },
  { id: 'checkin', title: 'Daily check-in' },
  { id: 'boost', title: 'Daily boost' },
  { id: 'coach', title: 'lokinAi check-ins' },
  { id: 'habits', title: 'Habits and streak at risk' },
  { id: 'journal', title: 'Journal' },
  { id: 'words', title: 'Word drop' },
  { id: 'refill', title: 'Refill radar' },
  { id: 'sip', title: 'Sip check' },
  { id: 'recap', title: 'The recap' },
  { id: 'squad', title: 'Squad check-ins' },
  { id: 'cards', title: 'Flash cards' },
  { id: 'headsUp', title: 'Heads-ups' },
];

/** Pings rows in artboard order, then Heads-ups (Q-N3). */
export const PING_ROWS: readonly PingRow[] = ROW_TITLES.map((r) => ({ ...r, kinds: rowKinds(r.id) }));

/** True when `s` is a ping kind. */
export function isKind(s: unknown): s is PingKind {
  return typeof s === 'string' && Object.prototype.hasOwnProperty.call(KINDS, s);
}
