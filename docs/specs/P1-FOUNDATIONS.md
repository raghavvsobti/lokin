# P1 foundations

The contract for the shared code the lead engineer builds before any group starts Phase 1 (README D1). Every group spec builds on these exports. Where a group spec disagrees with this file, this file wins.

Test prefix `FOUND`. Levels follow `docs/TESTING.md`. Unit tests live in `src/lib/__tests__/` or `src/ui/__tests__/`. Every test that touches time uses the F12 test clock. Date suites run in the four TZ projects (F12).

Conventions: `Ms` is epoch milliseconds, `Day` is a local `YYYY-MM-DD` string, `Min` is minutes after local midnight (0 to 1439), `Weekday` 0 is Monday. Prose avoids semicolons and em dashes. Code follows the repo style.

## F0. Scope and packages

| Section | File | Replaces |
| --- | --- | --- |
| F1 | `src/lib/id.ts`, `record.ts`, `storage.ts`, `store.ts`, `registry.ts`, `store-versions.json`, `erase.ts` | `persisted()` and `uid()` in `src/lib/store.ts:9-19`, hand reset list in `Settings.tsx:29-38` |
| F2 | `src/lib/settings.ts`, `src/lib/demo.ts` | `src/lib/settings.ts:1-25`, `account.travelTime`, `account.briefTime` |
| F3 | `src/lib/time.ts` | `today/dates.ts`, `glow/dates.ts`, `home/dates.ts`, `stash/dates.ts`, `manifest/time.ts`, date bits of `cards/srs.ts`, `parseTime` in `notify.ts:28-36` |
| F4 | `src/lib/format.ts` | `ago` in `account/store.ts:43-51`, rupee helpers in `home/dates.ts:109-115` and `glow/dates.ts` |
| F5 | `src/lib/stats.ts`, `src/features/index.ts` | per screen counts and literals (`brain.tsx:79-81`, `Settings.tsx:83`, `Sips.tsx:128`) |
| F6 | `src/lib/notify/` (`index.ts`, `kinds.ts`, `engine.ts`, `expand.ts`, `quiet.ts`, `triggers.ts`, `ledger.ts`, `channels.ts`, `permissions.ts`, `handler.ts`, `open.ts`) | `src/lib/notify.ts`, `alarms/schedule.ts` scheduling, `recap/schedule.ts`, `vault/store.ts:57`, `home/device.ts:54`, `squad/logic.ts:134-154`, `calendar/remind.ts:21` |
| F7 | `src/lib/inbox.ts` | `src/lib/inbox.ts:1-41` |
| F8 | `src/lib/media.ts` | nine `launchImageLibraryAsync` copies, `home/device.ts:21`, recorder cache paths |
| F9 | `src/lib/haptics.ts` | nine `expo-haptics` imports |
| F10 | `src/ui/pickers.tsx` (+ `pickers.web.tsx`) | `DateSheet` steppers (`home/form.tsx:64-83`), +15/-15 time steppers |
| F11 | `src/ui/feedback.tsx` | ad hoc toasts, armed delete taps |
| F12 | `test/setup.ts`, `test/clock.ts`, `test/factories.ts`, `jest.config.js`, `e2e/web/fixtures.ts` | the two mocks file and the `signedIn: true` fixture |
| F13 | `eslint.config.js`, `scripts/no-fixed-numbers.mjs`, `scripts/spec-coverage.mjs`, `.github/workflows/ci.yml` | none |

Install with `npx expo install`: `@react-native-community/datetimepicker`, `expo-localization`, `expo-file-system`, `expo-image-manipulator`, `expo-sharing`, `expo-screen-capture`, `expo-background-task`, `expo-task-manager`. Dev: `fast-check`. Read each package's SDK 58 docs before use (AGENTS.md). If an API named here differs in SDK 58, keep the exported Betterish signature and adapt the inside.

Layering rules. `src/lib` imports nothing from `src/features` or `src/app`. `src/ui` imports `src/lib` and `src/theme` only. A feature imports `src/lib`, `src/ui` and its own folder. A feature reads another feature's numbers only through `useStat` or `stat`, and writes to another feature only through that feature's exported `actions.ts`.

## F1. Records, ids, stores, registry, erase

### F1.1 `src/lib/id.ts`

```ts
export type Id = string
export function newId(): Id // Crypto.randomUUID(), lower case UUID v4
export function seedId(store: string, slug: string): Id // `seed:${store}:${slug}`
```

### F1.2 `src/lib/record.ts`

```ts
import type { Ms } from './time'
export type BaseRecord = { id: Id, createdAt: Ms, updatedAt: Ms, deletedAt: Ms | null }
export type New<T extends BaseRecord> = Omit<T, keyof BaseRecord> & Partial<Pick<T, 'id'>>

export function create<T extends BaseRecord>(data: New<T>, at?: Ms): T
export function touch<T extends BaseRecord>(rec: T, patch?: Partial<Omit<T, keyof BaseRecord>>, at?: Ms): T
export function remove<T extends BaseRecord>(rec: T, at?: Ms): T // sets deletedAt and updatedAt
export function unremove<T extends BaseRecord>(rec: T, at?: Ms): T // undo window
export function live<T extends BaseRecord>(list: readonly T[]): T[] // deletedAt === null, same order
export function upsert<T extends BaseRecord>(list: readonly T[], rec: T): T[] // replace by id or append
export function purgeTombstones<T extends BaseRecord>(list: readonly T[], at: Ms, keepMs = 30 * 864e5): T[]
```

Behaviour: `at` defaults to `now()` (F3). `touch` never changes `id`, `createdAt` or `deletedAt`. All functions return new objects and never mutate.

### F1.3 `src/lib/storage.ts`

```ts
export type Storage = {
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void> // debounced 300 ms per key
  remove(key: string): Promise<void>
  keys(prefix: string): Promise<string[]>
  flush(): Promise<void> // writes every pending value now
}
export const storage: Storage
export function onStorageError(fn: (key: string, err: unknown) => void): () => void
```

Behaviour: AsyncStorage underneath. Pending writes flush on `AppState` `background` and `inactive`. A failed write calls the error listeners once per key per minute and the root shows the toast "Couldn't save. Your phone may be full." P2 swaps the inside for SQLite without changing this type.

### F1.4 `src/lib/store.ts`

```ts
export type StoreName = keyof StoreDataMap // declaration merged by each feature store
export interface StoreDataMap {} // e.g. habits: HabitsData

export type MigrateCtx = {
  now: Ms
  // drops v1 seed rows that the user never changed: same id and deep equal content
  dropSeed<T extends { id: string }>(list: readonly T[], v1Seed: readonly T[]): T[]
}

export type StoreSpec<D extends object, A extends object> = {
  version: number // 2 for every converted store, must equal store-versions.json
  empty: () => D // pure, no dates before now, no people, counts 0
  seed?: (now: Ms) => D // artboard sample data, relative dates, required unless sync is 'local'
  migrations?: Record<number, (old: any, ctx: MigrateCtx) => any> // key n turns version n-1 into n
  local?: readonly (keyof D)[] // device-only keys: not in snapshot, export or sync
  media?: (d: D) => MediaRef[] // every MediaRef the data holds, tombstoned records included
  sync?: 'records' | 'doc' | 'local' // read in P2, default 'records'
  actions: (set: (patch: Partial<D> | ((d: D) => Partial<D>)) => void, get: () => D & A) => A
}

export function persisted<N extends StoreName, A extends object>(
  name: N,
  spec: StoreSpec<StoreDataMap[N], A>,
): UseBoundStore<StoreApi<StoreDataMap[N] & A>>
```

Behaviour:
1. Key `lokin.<name>`. Value `{ state, version }` as zustand persist writes it.
2. A missing key hydrates to `empty()`.
3. Merge is `deepMergeDefaults(saved, empty())`: plain objects merge key by key, arrays and primitives come from `saved`. A new key in `empty()` appears for old users.
4. Migration: before the first step runs, the raw value is copied to `lokin.<name>.bak`. Steps run in order from the saved version to `spec.version`. A thrown step leaves the store read-only on the pre-migration data (writes are dropped), marks health `readonly`, logs `MIGRATE_FAIL` with the store name and version only, and the root shows "Something went wrong with your data. Nothing was deleted." with "Try again".
5. A saved version above `spec.version` loads read-only with health `readonly` and the message "This data came from a newer Betterish. Update the app."
6. Corrupt JSON: the raw string moves to `lokin.<name>.corrupt.<ms>`, the store starts from `empty()`, health is `recovered`, and Settings shows "A saved section could not be read. A copy is kept."
7. Only data keys persist. Functions never persist. `local` keys persist but are skipped by `snapshot` and `restore`.
8. In dev, `persisted` throws if `spec.version` differs from `store-versions.json[name]` or if `name` registers twice.
9. The old `persisted(name, init)` overload stays until the last group converts. It registers the store with `version: 1`, `seed` absent. FOUND-Registry-02 fails until every store is converted, which is the Step 1 gate.

### F1.5 `src/lib/registry.ts`

```ts
export type StoreHealth = 'ok' | 'recovered' | 'readonly'
export type StoreEntry = {
  name: StoreName
  version: number
  sync: 'records' | 'doc' | 'local'
  hasSeed: boolean
  hydrated(): boolean
  whenHydrated(): Promise<void>
  isEmpty(): boolean // data minus local keys deep equals empty()
  reset(): void // to empty(), local keys too
  applySeed(now: Ms): void
  snapshot(): unknown // data without actions and local keys
  restore(data: unknown): void // replaces data, keeps local keys, runs no migration
  mediaRefs(): MediaRef[]
  health(): StoreHealth
}
export const registry: {
  register(e: StoreEntry): void // called by persisted()
  list(): StoreEntry[]
  get(name: StoreName): StoreEntry | undefined
  hasUserData(): boolean // any store not isEmpty(), ignoring settings identity keys (name, mode, onboarded, onboarding, createdAt) and pings and inbox
  seedAll(now: Ms): void
  resetAll(): void
  snapshotAll(): Record<string, unknown>
  whenHydrated(names?: StoreName[], capMs?: number): Promise<'ok' | 'timeout'> // cap 2000 by default (D33)
}
export function useStoreHealth(): Record<string, StoreHealth>
```

### F1.6 `src/lib/erase.ts`

```ts
export type EraseReport = { stores: number, notifications: number, files: number }
export function eraseThisPhone(opts?: { keepIdentity?: boolean }): Promise<EraseReport>
```

Order: `notify.cancelAll()` and clear the ledger, `registry.resetAll()`, `wipeMedia()`, delete SecureStore keys `lokin.*`, remove every AsyncStorage key with prefix `lokin.`, flush storage, then settings to `empty()`. With `keepIdentity` the settings keys `name`, `mode`, `onboarded`, `createdAt`, `homeTz` and `wakeMin` survive. A change made to any store after the erase never brings old data back (stores are reset in memory, not only on disk).

### F1 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Id-01 | unit | Node crypto behind the `expo-crypto` mock | `newId()` 10,000 times | All unique, all match `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/` |
| FOUND-Id-02 | unit | `seedId('account', 'mira')` | Call | `seed:account:mira` |
| FOUND-Record-01 | unit | Test clock at 1000 | `create({ title: 'a' })` | `createdAt` and `updatedAt` 1000, `deletedAt` null, `id` a UUID |
| FOUND-Record-02 | unit | Record created at 1000, clock 2000 | `touch(rec, { title: 'b' })` | `updatedAt` 2000, `createdAt` 1000, title b, input object unchanged |
| FOUND-Record-03 | unit | Record | `remove` then `live([rec])` | `deletedAt` set, `live` returns [] |
| FOUND-Record-04 | unit | Removed record | `unremove` | `deletedAt` null, `updatedAt` moved |
| FOUND-Record-05 | unit | Tombstones at day 0 and day 29, clock day 31 | `purgeTombstones` | Day 0 gone, day 29 kept, live records kept |
| FOUND-Storage-01 | unit | Five `set` calls on one key in 100 ms | Advance 400 ms | One AsyncStorage write with the last value |
| FOUND-Storage-02 | unit | A pending write | `AppState` goes `background` | Written at once |
| FOUND-Storage-03 | unit | AsyncStorage `setItem` rejects | Two failed writes in 10 s | Error listener called once |
| FOUND-Store-01 | unit | Empty AsyncStorage | Store hydrates | State equals `empty()` |
| FOUND-Store-02 | unit | Saved v2 state missing a key that `empty()` has | Hydrate | The key holds its `empty()` value and saved keys win |
| FOUND-Store-03 | unit | Saved v1 state and a v2 migration | Hydrate | Data is v2 and `lokin.<name>.bak` holds the v1 string |
| FOUND-Store-04 | unit | A migration that throws | Hydrate, then call an action | Health `readonly`, no write reaches AsyncStorage, log has `MIGRATE_FAIL` and no data |
| FOUND-Store-05 | unit | Saved version 9, code version 2 | Hydrate | Health `readonly` and state equals the saved data |
| FOUND-Store-06 | unit | Saved value `{not json` | Hydrate | State `empty()`, raw value under `lokin.<name>.corrupt.<ms>`, health `recovered` |
| FOUND-Store-07 | unit | Store with `local: ['scheduled']` | `snapshot()` then `restore(other)` | Snapshot lacks `scheduled`, restore keeps the current `scheduled` |
| FOUND-Store-08 | unit | `dropSeed` with a v1 seed row unchanged, one edited, one user row | Migrate | Unchanged seed row gone, edited and user rows kept |
| FOUND-Store-09 | unit | Spec version 3, versions file says 2 | `persisted()` in dev | Throws naming the store |
| FOUND-Store-10 | unit | Saved state | Hydrate | No action function is in the persisted JSON after the next write |
| FOUND-Registry-01 | unit | Two stores registered | `list()` | Both present once |
| FOUND-Registry-02 | unit | All feature stores imported via `src/features/index.ts` | Compare with `src/features/*/store.ts` and `src/lib` stores | Every store file registers exactly once, every non-local store has `seed`, every version is 2 or more |
| FOUND-Registry-03 | unit | Every registered store | Call `empty()` twice and `seed(now)` | Two `empty()` results deep equal, `seed` differs from `empty`, `isEmpty()` true after `reset()` |
| FOUND-Registry-04 | unit | Every registered store reset | Inspect `empty()` | Every array is empty, no string matches the artboard name list (Raghhav, Asha, Kabir, Rohan, Mira, Nani, Davidoff, Kut Kings), no `Day` or `Ms` before the test clock |
| FOUND-Registry-05 | unit | One habit added | `hasUserData()` | true. After `resetAll()` false. Name set alone gives false |
| FOUND-Registry-06 | unit | Stores slow to hydrate | `whenHydrated(undefined, 2000)` at 2,500 ms | Resolves `timeout` at 2,000 ms |
| FOUND-Erase-01 | unit | Data in every store, 3 scheduled pings, 2 media files, a SecureStore key | `eraseThisPhone()` | All stores `isEmpty()`, OS fake has 0 scheduled, media dir empty, SecureStore empty, no `lokin.` key, report counts 3 and 2 |
| FOUND-Erase-02 | unit | After erase | An action writes to the habits store | Storage holds only the new data, nothing from before |
| FOUND-Erase-03 | unit | Name "Sam", onboarded | `eraseThisPhone({ keepIdentity: true })` | Name Sam, onboarded true, demo false, every other store empty |

## F2. Settings and demo

### F2.1 `src/lib/settings.ts`

```ts
export type Appearance = 'system' | 'light' | 'dark'
export type OnboardingStep = 'name' | 'wake' | 'habits' | 'water' | 'birthdays' | 'lock' | 'perms'
export type OnboardingState = {
  step: OnboardingStep | null
  answers: { wakeMin: Min | null, habitKeys: string[], customHabits: string[], waterGoalMl: number | null, wantsLock: boolean | null }
  startedAt: Ms
  finishedAt: Ms | null
}
export type SettingsData = {
  name: string // '' by default, 1 or more chars when set
  mode: 'none' | 'local' | 'google'
  onboarded: boolean
  onboarding: OnboardingState | null
  createdAt: Ms | null // first "Start on this phone"
  demo: boolean
  demoLoadedAt: Ms | null
  appLock: boolean // default false (D29)
  lockAfterSec: 0 | 60 | 300
  hidePreviews: boolean
  appearance: Appearance
  timeFormat: 'system' | '12h' | '24h'
  weekStart: 'system' | 'mon' | 'sun'
  region: string | null // ISO 3166 alpha-2 override, null means device region
  currency: string | null // ISO 4217 override, null means the region's currency
  distanceUnit: 'system' | 'km' | 'mi'
  quietOn: boolean // true
  quietFromMin: Min // 1320
  quietToMin: Min // 360
  wakeMin: Min | null
  homeTz: string | null // IANA, set when onboarding finishes
  travelTime: boolean // true, reminders follow the phone zone (D35)
  haptics: boolean // true
  emergencyOnLock: boolean // false, GLOW Emergency
  crashReports: boolean // PLATFORM S10, default per Q-P8
  lastExportAt: Ms | null
}
export const useSettings: UseBoundStore<StoreApi<SettingsData & { set(p: Partial<SettingsData>): void }>>
export function setSettings(p: Partial<SettingsData>): void // validates
export function isSignedIn(s: SettingsData): boolean // mode !== 'none' in P1
export type LocalePrefs = { locale: string, region: string, currency: string, hour12: boolean, weekStart: Weekday, distanceUnit: 'km' | 'mi', decimal: string }
export function localePrefs(s?: SettingsData): LocalePrefs // resolves 'system' and null from expo-localization
export function useLocalePrefs(): LocalePrefs
```

Validation: name trimmed, control characters removed, at least 1 character, no upper limit, minutes integers 0 to 1439, enums checked, `region` two upper case letters, `currency` three. Invalid input throws in dev and is ignored with a `log.warn('SETTINGS_INVALID')` in release.

Version 2 migration from today's shape (`src/lib/settings.ts:7-25`): `quietFrom` and `quietTo` strings to minutes with `parseClock` (fallback 1320 and 360), `signedIn: true` becomes `mode: 'local'` and `onboarded: true`, name `'Raghhav'` with empty email becomes `''`, `account.travelTime` and `account.briefTime` move in (brief time goes to `pings.briefMin`), `appLock` keeps its saved value.

`local` keys: `demo`, `demoLoadedAt`, `appLock`, `lockAfterSec`, `hidePreviews`, `onboarding`, `lastExportAt`.

### F2.2 `src/lib/demo.ts`

```ts
export type DemoResult = { ok: true } | { ok: false, reason: 'has-data' }
export function applyDemo(on: true, now?: Ms): DemoResult
export function applyDemo(on: false): Promise<EraseReport>
export function demoFromBuild(): boolean // EXPO_PUBLIC_DEMO === '1'
```

Behaviour (D7): on requires `!registry.hasUserData()`, then `registry.seedAll(now)`, `demo: true`, `demoLoadedAt: now`, `mode` becomes `'local'` and `onboarded` true if they were not. Off calls `eraseThisPhone({ keepIdentity: true })` and sets `demo: false`. With `demoFromBuild()` the first launch applies demo on. The notify engine schedules nothing while `demo` is true.

### F2 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Settings-01 | unit | Fresh install | Read settings | `name ''`, `mode 'none'`, `onboarded false`, `demo false`, `appLock false`, `quietFromMin 1320`, `quietToMin 360`, `travelTime true` |
| FOUND-Settings-02 | unit | v1 `{ name: 'Raghhav', email: '', signedIn: true, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: true }` | Migrate | `name ''`, `mode 'local'`, `onboarded true`, 1320, 360, `appLock true` |
| FOUND-Settings-03 | unit | v1 `quietFrom: 'garbage'` | Migrate | 1320, no throw |
| FOUND-Settings-04 | unit | `setSettings({ name: '  Sam 🙂  ' })` | Call | Name `Sam 🙂` |
| FOUND-Settings-05 | unit | `setSettings({ name: 'x'.repeat(41) })`, `{ quietFromMin: 1440 }`, `{ currency: 'rupee' }` | Each call in release mode | State unchanged each time |
| FOUND-Settings-06 | unit | `mode` none, local, google | `isSignedIn` | false, true, true |
| FOUND-Settings-07 | unit | Device `en-IN`, region IN, 12 hour | `localePrefs()` | currency INR, hour12 true, distanceUnit km, weekStart 0 |
| FOUND-Settings-08 | unit | Device `en-US`, `settings.currency 'EUR'`, `distanceUnit 'system'` | `localePrefs()` | currency EUR, distanceUnit mi |
| FOUND-Settings-09 | unit | Settings store | `snapshot()` | No `demo`, `appLock` or `onboarding` key |
| FOUND-Demo-01 | unit | All stores empty | `applyDemo(true, now)` | Every store with a seed equals `seed(now)`, `demo` true, `mode 'local'` |
| FOUND-Demo-02 | unit | One user habit | `applyDemo(true)` | `{ ok: false, reason: 'has-data' }` and nothing changed |
| FOUND-Demo-03 | unit | Demo on, user added a note | `applyDemo(false)` | Every store `isEmpty()`, `demo` false, name kept |
| FOUND-Demo-04 | unit | Demo on and a planner returning requests | `reconcile()` | Nothing scheduled, `problems` includes `demo` |
| FOUND-Demo-05 | unit | `EXPO_PUBLIC_DEMO=1`, fresh storage | Boot | `demo` true and stores seeded |

## F3. Time: `src/lib/time.ts`

```ts
export type Ms = number
export type Day = string // 'YYYY-MM-DD', local calendar day
export type Min = number // 0..1439
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6 // 0 = Monday
export type DayRange = { from: Day, to: Day } // inclusive

export const clock: { now(): Ms, set(at: Ms | null): void } // set() only in tests and E2E builds
export function now(): Ms
export function deviceTz(): string // Intl resolvedOptions().timeZone, 'UTC' fallback
export function activeTz(): string // settings.travelTime ? deviceTz() : settings.homeTz ?? deviceTz()

export function dayKey(at?: Ms, tz?: string): Day // tz defaults to activeTz()
export function isDay(s: unknown): s is Day // valid calendar date, rejects 2027-02-29
export function parseDay(d: Day): { y: number, m: number, d: number } // m 1..12, throws on invalid
export function addDays(d: Day, n: number): Day // calendar arithmetic, never 86,400,000 ms
export function addMonths(d: Day, n: number): Day // clamps: 2027-01-31 + 1 = 2027-02-28
export function diffDays(a: Day, b: Day): number // b minus a
export function weekday(d: Day): Weekday
export function isLeap(y: number): boolean
export function daysInMonth(y: number, m: number): number // m 1..12
export function startOfWeek(d: Day, weekStart?: Weekday): Day
export function weekRange(d: Day, weekStart?: Weekday): DayRange
export function monthRange(d: Day): DayRange
export function eachDay(r: DayRange): Day[]
export function atMin(d: Day, min: Min, tz?: string): Ms // wall clock to instant, see rules
export function minOf(at: Ms, tz?: string): Min
export function inWindow(min: Min, from: Min, to: Min): boolean // half open [from, to), may wrap midnight, from === to is empty
export function yearlyDay(y: number, month: number, day: number, feb29?: 'feb28' | 'mar1'): Day
export function parseClock(text: string): Min | null // '6:30 am', '6 pm', '18:30', '0630' gives null
export function useDayKey(): Day // re-renders at local midnight, on AppState active, on zone change
export function useNow(everyMs?: number): Ms // default 60,000
```

Rules:
1. `atMin` in a DST gap returns the first valid instant after the gap (02:30 on a spring forward day gives 03:30). In an overlap it returns the first occurrence. With a `tz` other than the device zone it uses `Intl.DateTimeFormat(..., { timeZone })` offsets, solved in at most two passes.
2. No function in `src/lib` or `src/features` calls `Date.now()` or `new Date()` without arguments. They call `now()`. ESLint enforces this (F13).
3. `useDayKey` schedules one timer to the next local midnight plus 1 s and recomputes on resume and on `deviceTz()` change.
4. Hermes must support `Intl.DateTimeFormat` with `timeZone`. A Maestro check (FOUND-Time-17) proves it on the device. If it fails, `atMin` with a foreign `tz` throws `TZ_UNSUPPORTED` and callers fall back to the device zone.

### F3 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Time-01 | unit | Clock 2026-12-10 23:59:59 Asia/Kolkata | `dayKey()` then advance 2 s | `2026-12-10` then `2026-12-11` |
| FOUND-Time-02 | unit | `2028-02-28` | `addDays(+1)`, `addDays(+2)` | `2028-02-29`, `2028-03-01` |
| FOUND-Time-03 | unit | `2027-01-31` and `2028-01-31` | `addMonths(+1)` | `2027-02-28`, `2028-02-29` |
| FOUND-Time-04 | unit | `2026-12-31` | `addDays(+1)`, `diffDays('2026-12-25', '2027-01-01')` | `2027-01-01`, 7 |
| FOUND-Time-05 | unit | America/Los_Angeles, `2027-03-14` | `addDays(+1)` and `diffDays` across it | `2027-03-15`, 1, no skipped or doubled key |
| FOUND-Time-06 | unit | America/Los_Angeles | `atMin('2027-03-14', 150)` | Instant is 03:30 local |
| FOUND-Time-07 | unit | America/Los_Angeles | `atMin('2027-11-07', 90)` | First 01:30 (PDT) |
| FOUND-Time-08 | unit | Pacific/Auckland | `atMin('2027-09-26', 150)` | 03:30 local (southern spring forward) |
| FOUND-Time-09 | unit | Device Asia/Kolkata | `atMin('2026-12-10', 0, 'Asia/Dubai')` | Equals 2026-12-10 00:00 in Dubai (01:30 Kolkata) |
| FOUND-Time-10 | unit | `2026-12-07` (a Monday) | `weekday`, `startOfWeek(d, 6)` | 0, `2026-12-06` |
| FOUND-Time-11 | unit | Windows 1320 to 360 and 480 to 1020 | `inWindow` at 1319, 1320, 0, 359, 360, 480, 1019, 1020 | false, true, true, true, false, true, true, false |
| FOUND-Time-12 | unit | from 600 to 600 | `inWindow` for all 1,440 minutes | Always false |
| FOUND-Time-13 | unit | `yearlyDay(2027, 2, 29, 'feb28')`, `'mar1'`, and 2028 | Call | `2027-02-28`, `2027-03-01`, `2028-02-29` |
| FOUND-Time-14 | unit | '6:30 am', '6 PM', '18:30', '12:00 am', '12 pm', '25:00', '6:75', '' | `parseClock` | 390, 1080, 1110, 0, 720, null, null, null |
| FOUND-Time-15 | component | `useDayKey` mounted at 23:59:30 (fake timers) | Advance 31 s | Rendered value changes once |
| FOUND-Time-16 | unit | fast-check: any Day in 1970 to 2100 and n in -1000 to 1000 | `diffDays(d, addDays(d, n))` | Equals n |
| FOUND-Time-17 | e2e (Maestro) | E2E build, device zone Asia/Kolkata | Open the `__e2e/tz` debug screen | Shows Dubai midnight as 01:30, proving Hermes `Intl` time zones |
| FOUND-Time-18 | unit | `isDay` on `2027-02-29`, `2028-02-29`, `2026-13-01`, `26-1-1` | Call | false, true, false, false |

## F4. Format: `src/lib/format.ts`

```ts
export type Money = { minor: number, currency: string } // integer minor units, ISO 4217
export type DistanceUnit = 'km' | 'mi'

export function plural(n: number, one: string, many?: string): string // '0 days', '1 day', '1,000 days'
export function count(n: number): string // locale grouping
export function percent(ratio: number): string // 0.914 gives '91%'
export function formatTime(min: Min, fmt?: 'system' | '12h' | '24h'): string // '6:30 am', '06:30'
export function formatTimeRange(from: Min, to: Min): string // '10 pm to 6 am', '22:00 to 06:00'
export function formatDay(d: Day, style: 'short' | 'long' | 'weekday' | 'monthYear'): string // '8 Dec', 'Tuesday, 8 December', 'Tue', 'December 2026' (en-IN)
export function relDay(d: Day, today: Day): string // 'Today', 'Yesterday', 'Tomorrow', 'in 3 days', '3 days ago', then formatDay short
export function ago(at: Ms, nowMs: Ms): string // 'just now', '5 min ago', '2 hours ago', '3 days ago', then formatDay
export function duration(min: number): string // '7h 5m', '45m', '0m'
export function litres(ml: number): string // '1.2 L', '0 L', '2.25 L' rounded to 0.05
export function fractionDigits(currency: string): number // JPY 0, INR 2, KWD 3
export function money(amount: number, currency: string): Money // from major units
export function formatMoney(m: Money, opts?: { keepZeros?: boolean }): string // '₹2,450' in en-IN, '$24.50' in en-US
export function parseMoney(text: string, currency: string): Money | null // locale decimal separator, max fraction digits
export function sumMoney(list: readonly Money[]): Money[] // one total per currency, sorted by code
export function formatDistance(n: number, unit: DistanceUnit): string // '6,000 km', '5,000 mi'
export function convertDistance(n: number, from: DistanceUnit, to: DistanceUnit): number // 1 mi = 1.609344 km
export function possessive(name: string): string // "Asha's", "Charles'"
export function initialOf(name: string): string | null // first grapheme upper case, null when empty
export function joinNames(names: readonly string[], show?: number): string // 'Maya', 'Maya and Sam', 'Maya and 2 more'
```

Rules: every function reads `localePrefs()` (F2). Times print lower case `am` and `pm` to match the artboards. Whole currency amounts drop `.00`, other amounts keep the currency's digits. `formatMoney` never shows a float error (2.3 stays 2.30). Hermes `Intl` with `style: 'unit'` is checked once at startup. If missing, `formatDistance` falls back to `${count(n)} km`.

### F4 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Format-01 | unit | en-IN | `plural(0,'day')`, `(1,'day')`, `(2,'day')`, `(1000,'day')`, `(1,'person','people')` | '0 days', '1 day', '2 days', '1,000 days', '1 person' |
| FOUND-Format-02 | unit | en-IN and de-DE | `count(1234567)` | '12,34,567' and '1.234.567' |
| FOUND-Format-03 | unit | 12 hour | `formatTime` 0, 390, 720, 1320 | '12:00 am', '6:30 am', '12:00 pm', '10:00 pm' |
| FOUND-Format-04 | unit | 24 hour | `formatTime` 0, 390 | '00:00', '06:30' |
| FOUND-Format-05 | unit | 12 hour | `formatTimeRange(1320, 360)`, `(1350, 390)` | '10 pm to 6 am', '10:30 pm to 6:30 am' |
| FOUND-Format-06 | unit | Today `2026-12-10` | `relDay` for -1, 0, 1, 3, -3, 40 days | 'Yesterday', 'Today', 'Tomorrow', 'in 3 days', '3 days ago', '19 Jan' |
| FOUND-Format-07 | unit | now 0 | `ago` at -30 s, -5 min, -2 h, -3 d, -40 d | 'just now', '5 min ago', '2 hours ago', '3 days ago', a short date |
| FOUND-Format-08 | unit | Minutes 425, 45, 0 | `duration` | '7h 5m', '45m', '0m' |
| FOUND-Format-09 | unit | ml 1200, 0, 2250, 1234 | `litres` | '1.2 L', '0 L', '2.25 L', '1.25 L' |
| FOUND-Format-10 | unit | `{ 245000, INR }` en-IN, `{ 2450, USD }` en-US, `{ 1500, JPY }` ja-JP, `{ 1234, KWD }` en-US | `formatMoney` | '₹2,450', '$24.50', '¥1,500', 'KWD 1.234' |
| FOUND-Format-11 | unit | de-DE | `parseMoney('1.234,5', 'EUR')`, `parseMoney('2,345', 'EUR')`, `parseMoney('abc', 'EUR')` | `{123450,EUR}`, null (3 fraction digits), null |
| FOUND-Format-12 | unit | INR 100, USD 5, INR 50 | `sumMoney` | `[{15000 INR}, {500 USD}]` order INR, USD |
| FOUND-Format-13 | unit | 6000 km | `convertDistance` to mi, round trip | 3728.23 within 0.01, back to 6000 within 0.01 |
| FOUND-Format-14 | unit | 'Asha', 'Charles', '', '🙂 Sam', ' sam' | `possessive` and `initialOf` | "Asha's", "Charles'", null, '🙂', 'S' |
| FOUND-Format-15 | unit | ['Maya'], ['Maya','Sam'], ['Maya','Sam','Ali'] | `joinNames` | 'Maya', 'Maya and Sam', 'Maya and 2 more' |
| FOUND-Format-16 | unit | fast-check over minor in 0 to 10^9 and 5 currencies | `parseMoney(formatMoney(m))` | Equals m |

## F5. Stats: `src/lib/stats.ts`

```ts
export type Snap = { [K in StoreName]: StoreDataMap[K] }
export interface StatMap {} // declaration merged: 'habits.doneToday': { arg: void, value: number }
export type StatId = keyof StatMap
export type StatArg<K extends StatId> = StatMap[K] extends { arg: infer A } ? A : never
export type StatValue<K extends StatId> = StatMap[K] extends { value: infer V } ? V : never

export type StatDef<K extends StatId> = {
  id: K
  needs: readonly StoreName[]
  fn: (s: Snap, at: Ms, arg: StatArg<K>) => StatValue<K> | null
  daily?: boolean // recompute when the day changes, default true
}
export function defineStat<K extends StatId>(def: StatDef<K>): StatDef<K>
export function registerStats(defs: readonly StatDef<any>[]): void // throws on a duplicate id in dev
export function stat<K extends StatId>(id: K, arg?: StatArg<K>, at?: Ms): StatValue<K> | null
export function useStat<K extends StatId>(id: K, arg?: StatArg<K>): StatValue<K> | null
export function listStats(): StatId[]
```

Behaviour:
1. `useStat` subscribes only to the `needs` stores and to `useDayKey()` when `daily`. It compares results with shallow equality, so a new array with the same items does not re-render.
2. `null` means no data. Screens render the empty copy for `null`. A count with data and none due is `0`.
3. `fn` is pure. It reads the snapshot and `at` only. It never calls `now()`.
4. `src/features/<f>/selectors.ts` declares its `StatMap` entries and calls `registerStats` at import. `src/features/index.ts` imports every `selectors.ts` and `planners.ts` once. `_layout.tsx` imports `@/features`.
5. A list stat returns live records (no tombstones) in a stable order.

### F5.1 Canonical stat ids

Owners implement these in Step 1. The "Spec names" column lists the names used in the group specs, which all mean the canonical id. Arguments: `range` is a `DayRange`, `day` a `Day`, `days` a number.

| Canonical id | Arg | Value | Owner | Spec names |
| --- | --- | --- | --- | --- |
| `habits.doneToday` | | number | TODAY | `selectHabitsToday`, done of planned |
| `habits.plannedToday` | | number | TODAY | as above |
| `habits.mainStreak` | | number | TODAY | `mainStreak` |
| `habits.bestStreak` | | number | TODAY | `bestStreak` |
| `habits.streak` | habit id | number | TODAY | `habits.streak(id)` |
| `habits.monthScore` | habit id and month `Day` | number | TODAY | `monthScore` |
| `habits.rate` | range | ratio 0..1 | TODAY | `habitRate`, `habitsInRange` |
| `habits.litDays` | range | Day[] | TODAY | `litDays`, `habits.litInMonth` |
| `habits.count` | | number | TODAY | |
| `habits.onDate` | day and habit key | boolean | TODAY | `stats.habits.onDate` |
| `tasks.openCount` | | number | TODAY | `tasksOpen` |
| `tasks.dueToday` | | number | TODAY | `tasksDueToday` |
| `tasks.late` | | number | TODAY | `tasksLate`, `tasksOverdue` |
| `tasks.doneIn` | range | number | TODAY | `tasksDone` |
| `tasks.remindersDueToday` | | number | TODAY | `remindersDueToday` |
| `tasks.remindersLate` | | number | TODAY | `remindersLate` |
| `alarms.onCount` | | number | TODAY | `alarmsOn`, `selectAlarmsOn` |
| `brief.reviewedNights` | range | number | TODAY | `briefReviewedNights` |
| `pings.onCount` | | number | START | `selectPingsOn` |
| `inbox.unread` | | number | START (F7) | `selectUnread` |
| `shell.tabDots` | | `{ squad, glow, brain, stash: boolean }` | START | `selectTabDots` |
| `kids.count` | | number | SQUAD | `selectKidsCount`, `account.kidCount` |
| `notes.liveCount` | | number | SQUAD | `noteCount` |
| `notes.openChecklists` | | number | SQUAD | `openChecklistCount` |
| `notes.folderCount` | folder id | number | SQUAD | |
| `notes.binnedCount` | | number | SQUAD | |
| `squad.overdueCalls` | | `{ personId, daysLate }[]` | SQUAD | `callsOverdue` |
| `squad.nextBirthday` | | `{ personId, inDays }` | SQUAD | `nextBirthdayIn` |
| `squad.birthdaysOn` | day | personId[] | SQUAD | `birthdaysOn` |
| `squad.tonightBirthdays` | | string[] names | SQUAD | `selectTonightBirthdays`, `useTonight` |
| `squad.callLogs` | person id | CallLog[] | SQUAD | `callLogsFor` |
| `squad.sharingWithMe` | | number | SQUAD | `sharingWithMe`, `squad.sharingCount` |
| `squad.iAmSharing` | | number | SQUAD | `iAmSharing` |
| `calendar.nextEvent` | | occurrence | SQUAD | `nextEvent` |
| `calendar.eventsOn` | day | occurrence[] | SQUAD | `eventsOn`, `calendar.eventsInMonth` |
| `calendar.holidaysOn` | day | occurrence[] | SQUAD | `holidaysOn` |
| `calendar.isDayOff` | day | boolean | SQUAD | `isDayOff` |
| `calendar.fastOn` | day | fast or null | SQUAD | `selectFastDay` |
| `water.todayMl` | | number | GLOW | `waterToday` |
| `water.goalMl` | | number | GLOW | `waterGoal` |
| `water.avgMl` | days | number | GLOW | `waterAvg`, `water.avg7`, `waterAvgMl` |
| `water.reminderLine` | | string | GLOW | Pings water sub |
| `gym.week` | | `{ done, planned }` | GLOW | `gymWeek` |
| `gym.streak` | | number | GLOW | `gymStreak` |
| `gym.best` | | number | GLOW | `gymBest` |
| `gym.today` | | plan day or null | GLOW | `gymToday` |
| `gym.daysIn` | range | number | GLOW | `gymDays`, `gym.daysTrained` |
| `sips.todayCups` | | number | GLOW | `cupsToday` |
| `sips.todayMg` | | number | GLOW | `caffeineToday` |
| `sips.avgMg` | days | number | GLOW | `caffeineAvg`, `sips.avg7` |
| `medicine.dueToday` | | dose slot[] | GLOW | `medsDueToday`, `medNextDose` |
| `medicine.missed` | range | `{ medId, name, n }[]` | GLOW | `medsMissed`, `missedDoses` |
| `medicine.low` | | med[] | GLOW | `medsLow`, `medicine.replaceCount` |
| `medicine.expiring` | days | med[] | GLOW | `medsExpiring` |
| `medicine.current` | | med[] | GLOW | `currentMeds` |
| `medicine.withFood` | | med[] | GLOW | `selectFoodMeds` |
| `medicine.count` | | number | GLOW | |
| `sick.active` | | illness | GLOW | `sickActive` |
| `sick.days` | | number | GLOW | `illnessDays` |
| `salon.next` | | `{ inDays, lastDay }` | GLOW | `salonNext`, `salon.nextInDays` |
| `glow.sleepLastNight` | | minutes | GLOW | `sleepLastNight` |
| `glow.sleepAvg` | days | minutes | GLOW | `sleepAvg`, `sleepNights`, `sleepAvgMin` |
| `glow.stepsToday` | | number | GLOW | `stepsToday` |
| `glow.eatOutCount` | range | number | GLOW | `eatOutCount`, `mealsOut` |
| `glow.emergencyCard` | | card | GLOW | `emergencyCard` |
| `journal.streak` | | number | LEARN | `journalStreak` |
| `journal.goodDays` | range | number | LEARN | |
| `goals.activeCount` | | number | LEARN | `goalsActive` |
| `reading.currentPage` | | `{ page, pages, title }` | LEARN | `pageNow` |
| `reading.booksThisYear` | | number | LEARN | `booksThisYear` |
| `words.due` | | number | LEARN | `wordsDue`, `words.dueNow` |
| `words.bankCount` | | number | LEARN | |
| `words.lockedIn` | | number | LEARN | |
| `cards.due` | | number | LEARN | `cardsDue`, `cards.dueCount` |
| `cards.kidDeckStats` | kid id | stats | LEARN | `selectKidDeckStats` |
| `screentime.today` | | minutes | LEARN | `screenToday`, `screentime.totalToday` |
| `screentime.diffYesterday` | | minutes | LEARN | |
| `recap.hasNew` | | boolean | LEARN | `recapNew` |
| `manifest.streak` | | number | GROW | `manifestStreak`, `manifest.daysSaid`, `manifestDays` |
| `manifest.best` | | number | GROW | `manifestBest` |
| `manifest.doneToday` | | number | GROW | `manifestDoneToday` |
| `manifest.leftToday` | | number | GROW | `manifestLeftToday`, `manifest.sessionsLeft` |
| `manifest.count` | | number | GROW | `manifestCount` |
| `manifest.pictureCount` | | number | GROW | `pictureCount` |
| `zen.streak` | | number | GROW | `zenStreak`, `zenDays` |
| `zen.best` | | number | GROW | `zenBest` |
| `zen.minutesToday` | | number | GROW | `zenMinutesToday` |
| `zen.sessionCount` | | number | GROW | `zenSessionCount` |
| `grow.skillCount` | | number | GROW | `skillsCount`, `skillCount` |
| `grow.skillHours` | skill id and range | number | GROW | `skillHours` |
| `grow.skillStreak` | skill id | number | GROW | `skillStreak` |
| `grow.learnedCount` | range | number | GROW | `learnedCount` |
| `wardrobe.pieces` | | number | DRIP | `stats.drip.pieces` |
| `wardrobe.inWash` | | number | DRIP | `stats.drip.inWash`, `wardrobe.washCount` |
| `wardrobe.leastWorn` | n | item[] | DRIP | `stats.drip.leastWorn` |
| `wardrobe.fitsLogged` | range | number | DRIP | `outfitsLogged`, `stats.drip.fitsLogged` |
| `lists.toBuy` | | number | DRIP | `stats.lists.toBuy` |
| `lists.wishes` | | number | DRIP | `stats.lists.wishes` |
| `lists.onList` | supply id | boolean | DRIP | `useOnList` |
| `trips.upcoming` | | trip[] | DRIP | `stats.trips.upcoming`, `stash.tripCount` |
| `trips.unpacked` | | number | DRIP | `stats.trips.unpacked` |
| `trips.next` | | `{ tripId, inDays }` | DRIP | `stats.trips.next`, `stash.packDaysLeft` |
| `vault.docs` | | number | DRIP | `stats.vault.docs` |
| `vault.expiringSoon` | days | count | DRIP | `docsExpiring`, `vault.soonDocs`, `expiring` |
| `vault.expired` | | number | DRIP | |
| `vault.nextTicketDate` | | Day | DRIP | |
| `vault.lastBackupAgeDays` | | number | DRIP | |
| `vault.carPapers` | | doc summaries without names | DRIP | `stats.vault.carPapers`, `carDocs` |
| `gadgets.count` | | number | STASH | `gadgetCount` |
| `gadgets.missingBill` | days | gadget[] | STASH | `gadgetsMissingBill` |
| `gadgets.warrantiesEnding` | days | item[] | STASH | `warrantiesEnding`, `gadgets.headsUp` |
| `supplies.low` | | supply[] | STASH | `lowSupplies`, `supplies.lowCount` |
| `home.choresDue` | days | chore[] | STASH | `choresDue`, `home.dueParts` |
| `car.partsDue` | | part status[] | STASH | `carPartsDue`, `car.dueParts` |
| `car.nextService` | | `{ part, line }` | STASH | `nextCarService` |

Counts shown in UI that the table lists as arrays use `.length` in the screen. That is allowed. A literal number in JSX is not (F13).

### F5 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Stats-01 | unit | Two stats with the same id | `registerStats` in dev | Throws naming the id |
| FOUND-Stats-02 | unit | Every registered stat, empty snapshot | Run each with its documented sample arg | None throws, none returns NaN, counts are 0 or null |
| FOUND-Stats-03 | unit | `useStat` on a stat needing `habits` | `water` store changes | Hook does not re-render (render counter) |
| FOUND-Stats-04 | unit | `useStat` on a daily stat (fake timers) | Local midnight passes | Hook recomputes once |
| FOUND-Stats-05 | unit | Stat returning a new array with equal items | Unrelated change in a needed store | No re-render |
| FOUND-Stats-06 | unit | `stat(id, arg, at)` | Call with an explicit `at` | `fn` receives that `at` |
| FOUND-Stats-07 | unit | F5.1 table parsed from this file | Compare with `listStats()` after `import '@/features'` | Every canonical id is registered (Step 1 gate) |
| FOUND-Stats-08 | unit | 10,000 habit ticks and 5,000 notes | Run every stat once | Total under 200 ms in jest |
| FOUND-Stats-09 | unit | A stat whose `fn` calls `now()` | Lint (F13) | Fails |

## F6. Notify engine: `src/lib/notify/`

### F6.1 Kinds and rows (`kinds.ts`)

```ts
export type PingKind =
  | 'habit' | 'alarm' | 'task' | 'brief' | 'water' | 'medicine' | 'sip' | 'gym' | 'salon'
  | 'wish' | 'squad' | 'calendar' | 'manifest' | 'zen' | 'learn' | 'cards' | 'words'
  | 'reading' | 'goal' | 'screentime' | 'refill' | 'gadget' | 'car' | 'home' | 'vault'
  | 'wardrobe' | 'packing' | 'recap'
export type ChannelId = 'alarm' | 'alarm_novib' | 'reminder' | 'silent' | 'medicine' | 'digest'
export type KindInfo = {
  owner: 'TODAY' | 'GLOW' | 'SQUAD' | 'LEARN' | 'GROW' | 'DRIP' | 'STASH'
  defaultOn: boolean
  channel: ChannelId
  quiet: 'respect' | 'bypass'
  digest: boolean
  exact: boolean
  priority: number // 1 is kept first
  row: PingRowId | null // null means per item switches only
}
export const KINDS: Record<PingKind, KindInfo>
export type PingRowId = 'manifest' | 'wish' | 'medicine' | 'water' | 'habits' | 'refill' | 'sip' | 'recap' | 'squad' | 'cards' | 'headsUp'
export type PingRow = { id: PingRowId, title: string, kinds: PingKind[] }
export const PING_ROWS: readonly PingRow[]
```

`KINDS` values:

| Kind | Owner | Default | Channel | Quiet | Digest | Exact | Priority | Pings row |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `medicine` | GLOW | on | medicine | bypass | no | yes | 1 | Medicine |
| `wish` | SQUAD | on | medicine | bypass | no | yes | 2 | Midnight wishes |
| `alarm` | TODAY | on | per alarm style | per alarm flag | no | yes | 3 | none |
| `task` | TODAY | on | per reminder style | respect | no | yes | 4 | none |
| `habit` | TODAY | on | per alarm style | respect | no | no | 5 | Habits and streak at risk |
| `calendar` | SQUAD | on | reminder | respect | no | no | 6 | none |
| `manifest` | GROW | on | reminder | respect | no | yes | 7 | Manifest sessions |
| `water` | GLOW | on | silent | respect | no | no | 8 | Water |
| `brief` | TODAY | on | digest | respect | no | no | 9 | Daily brief row |
| `sip` | GLOW | on | reminder | respect | no | no | 9 | Sip check |
| `gym` | GLOW | on | reminder | respect | no | no | 9 | Habits and streak at risk |
| `zen` | GROW | on | reminder | respect | no | no | 9 | Manifest sessions |
| `screentime` | LEARN | on | reminder | respect | no | no | 9 | Habits and streak at risk |
| `recap` | LEARN | on | digest | respect | no | no | 9 | The recap |
| `squad` | SQUAD | on | reminder | respect | yes | no | 10 | Squad check-ins |
| `reading` | LEARN | on | reminder | respect | yes | no | 10 | Habits and streak at risk |
| `goal` | LEARN | on | reminder | respect | yes | no | 10 | Habits and streak at risk |
| `learn` | GROW | off | reminder | respect | yes | no | 10 | Flash cards |
| `cards` | LEARN | off | reminder | respect | yes | no | 10 | Flash cards |
| `words` | LEARN | off | reminder | respect | yes | no | 10 | Flash cards |
| `refill` | STASH | on | silent | respect | yes | no | 10 | Refill radar |
| `gadget` | STASH | on | silent | respect | yes | no | 10 | Heads-ups |
| `car` | STASH | on | silent | respect | yes | no | 10 | Heads-ups |
| `home` | STASH | on | silent | respect | yes | no | 10 | Heads-ups |
| `vault` | DRIP | on | reminder | respect | yes | no | 10 | Heads-ups |
| `wardrobe` | DRIP | on | silent | respect | yes | no | 10 | Heads-ups |
| `packing` | DRIP | on | reminder | respect | yes | no | 10 | Heads-ups |
| `salon` | GLOW | on | silent | respect | yes | no | 10 | Heads-ups |

`PING_ROWS` keeps the artboard order and titles from `Pings.tsx:9-20`, then "Heads-ups" ("Warranties, car, home, documents, haircuts") pending artboard approval (QUESTIONS Q-N3). The Daily brief row keeps its artboard place and switches `pings.briefOn`.

### F6.2 Requests and planners (`index.ts`)

```ts
export type When =
  | { type: 'once', at: Ms }
  | { type: 'daily', min: Min }
  | { type: 'weekly', days: readonly Weekday[], min: Min }
  | { type: 'monthly', day: number, min: Min } // 29 to 31 clamp to month end
  | { type: 'yearly', month: number, day: number, min: Min, feb29?: 'feb28' | 'mar1', tz?: string }
  | { type: 'interval', fromMin: Min, toMin: Min, gapMin: number, days?: readonly Weekday[] }

export type PingRequest = {
  key: string // `${kind}:${ownerId}:${slot}`, stable across runs
  kind: PingKind
  ownerId: string
  when: When
  skip?: readonly Day[] // days with no occurrence (holiday, paused, goal reached)
  title: string
  body: string
  publicTitle?: string // lock screen text, required for medicine and wish
  to: string // artboard route name
  params?: Record<string, string>
  channel?: ChannelId
  quiet?: 'respect' | 'bypass'
  exact?: boolean
  digest?: boolean
  priority?: number
  followUps?: { gapMin: number, times: number } // next occurrence only
  category?: 'habit' | 'reminder' | 'medicine' // action buttons
}
export type Planner = (snap: Snap, at: Ms) => PingRequest[]
export function registerPlanner(id: string, needs: readonly StoreName[], plan: Planner): void

export type Problem = 'web' | 'permission' | 'exact-denied' | 'budget' | 'demo' | 'schedule-failed' | 'invalid-request'
export type ReconcileResult = {
  scheduled: number, cancelled: number, kept: number
  dropped: string[] // keys dropped by budget
  problems: Problem[]
  nextFire: { key: string, at: Ms } | null
}
export function startNotify(): () => void
export function reconcile(reason?: string): Promise<ReconcileResult>
export function cancelAll(): Promise<number>
export type NotifyStatus = {
  permission: 'granted' | 'denied' | 'blocked' | 'undetermined'
  exact: 'granted' | 'denied' | 'n/a'
  lastReconcileAt: Ms | null
  problems: Problem[]
  nextFire: { key: string, at: Ms } | null
}
export function useNotifyStatus(): NotifyStatus
export function requestNotifyPermission(): Promise<'granted' | 'denied' | 'blocked'>
export function openNotifySettings(): Promise<void>
export function openExactAlarmSettings(): Promise<void>
export function muteForeground(reason: string, on: boolean): void
export function planPreview(at?: Ms): { key: string, at: Ms, title: string }[] // for "Next ring" lines

export type PingsData = {
  on: Record<PingKind, boolean>
  briefOn: boolean, briefMin: Min // 420
  nightOn: boolean, nightMin: Min // 1290
  showOnLock: boolean // false: medicine and wish use publicTitle on the lock screen
}
export const usePings: UseBoundStore<StoreApi<PingsData & { setRow(id: PingRowId, on: boolean): void, set(p: Partial<PingsData>): void }>>

// pure, exported for tests (expand.ts, quiet.ts, triggers.ts)
export type Occurrence = { key: string, at: Ms, req: PingRequest }
export function expand(req: PingRequest, at: Ms, horizonDays: number): Occurrence[]
export function applyQuiet(occ: readonly Occurrence[], quiet: { on: boolean, from: Min, to: Min }, tz: string): { ring: Occurrence[], summaries: { at: Ms, items: Occurrence[] }[] }
export type OsTrigger = { identifier: string, trigger: unknown, content: unknown } // Expo shapes
export function toTriggers(reqs: readonly PingRequest[], ctx: { at: Ms, tz: string, quiet: { on: boolean, from: Min, to: Min }, briefOn: boolean, exact: boolean }): OsTrigger[]
```

### F6.3 Engine behaviour

1. **One owner.** Only files in `src/lib/notify/` import `expo-notifications`. Lint enforces it (F13).
2. **Start.** `startNotify()` (called once from `_layout.tsx`) sets the handler, runs `ensureChannels()` (D15 ids), adds the receive and response listeners, reads the cold start response once (`getLastNotificationResponseAsync`), subscribes to every planner's `needs` stores and to `settings` and `pings`, and runs `reconcile('launch')`. It returns an unsubscribe.
3. **Triggers for `reconcile`.** Launch, `AppState` active, a change in a needed store (debounced 500 ms), local midnight, a zone change, a permission change, and a daily `expo-background-task` run (best effort). One run at a time with a mutex. Calls during a run queue one follow-up.
4. **Plan.** Call every planner with `registry.snapshotAll()` and `now()`. Drop invalid requests (empty title, past `once`, unknown route) into `problems: ['invalid-request']`. Drop requests whose kind is off. Drop all when `settings.demo` is true (`problems: ['demo']`).
5. **Digest.** When `pings.briefOn`, requests with `digest: true` are not scheduled alone (D14). Today's `brief` planner counts them through `planPreview`.
6. **Expansion.** A request whose occurrences never touch the quiet window and have no `skip` and no `followUps` maps to one native repeating trigger (`DAILY`, `WEEKLY` with Expo weekday `((d + 1) % 7) + 1`, `MONTHLY` for days 1 to 28, `YEARLY` for anything but 29 Feb). Every other request becomes `DATE` triggers for the next 7 days (`interval` for the next 48 hours, `monthly` 29 to 31 and 29 Feb yearly for the next 12 occurrences). Times use `atMin(day, min, when.tz ?? activeTz())`.
7. **Quiet hours** (D13). With `quietOn`, an occurrence inside `[quietFromMin, quietToMin)` rings only when `quiet` is `bypass`. The rest fold into one summary per quiet window, key `digest:quiet:<Day>`, at quiet end, channel `digest`, title "{n} things while you were away.", body the first five titles joined by ", ".
8. **Identity and diff.** OS identifier is `lokin:<key>` (date chain occurrences add `@<Day>`). The ledger (persisted store `notifyLedger`, `sync: 'local'`) maps identifier to `{ fingerprint, nextFireAt, scheduledAt }`. Fingerprint is a hash of trigger, title, body, channel and data. Same fingerprint: keep. Changed: cancel and add. Missing from the plan: cancel. In the ledger but not in `getAllScheduledNotificationsAsync()`: add again and count a repair.
9. **Budget** (D16). Sort occurrences by priority then time. Keep 450. The rest go to `dropped`.
10. **Permission.** Not granted: schedule nothing, keep the plan, `problems: ['permission']`. Exact alarm denied: schedule inexact, `problems: ['exact-denied']`. The exact state is read on every reconcile. If SDK 58 has no getter, a local Expo module `modules/betterish-alarm` exposes `canScheduleExactAlarms()`.
11. **Content.** `data` is `{ key, kind, to, params, fireAt }`. Medicine and wish set Android `visibility: private` and a public version from `publicTitle` unless `pings.showOnLock`.
12. **Foreground handler.** Shows a banner with sound for `medicine`, `wish`, `alarm`, `task`, `manifest`. Others are silent in the foreground but still land in the Inbox. While any `muteForeground` reason is on, banners show without sound except `medicine`, `wish` and `alarm`.
13. **Taps** (`open.ts`). `openFromNotification(data)` validates `to` against `ROUTES` (`src/lib/routes.ts`), keeps only string params, marks the Inbox item read, and calls `go(to, params)`. While locked or signed out it stores one pending open that the Gate runs after unlock, or drops when the user is not signed in. Unknown `to` opens Inbox. A screen that needs an `id` it does not get opens its list screen and toasts "That's gone."
14. **Web.** Schedules nothing. `reconcile` returns `problems: ['web']`. In-app inbox writes still work.
15. **Errors.** A thrown OS call logs `NOTIFY_SCHEDULE_FAIL` with the kind only and adds `schedule-failed`. It never throws to the caller.

### F6 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Notify-01 | unit | Lint over `src` | A file outside `src/lib/notify` imports `expo-notifications` | Lint fails |
| FOUND-Notify-02 | unit | Planner returns R (daily 480) | `reconcile()` twice | OS fake got one schedule call, identifier `lokin:<key>` |
| FOUND-Notify-03 | unit | R changes its body | `reconcile()` | Old identifier cancelled, new one added |
| FOUND-Notify-04 | unit | Planner stops returning R | `reconcile()` | R cancelled and its ledger row gone |
| FOUND-Notify-05 | unit | OS fake cleared (force stop) | `reconcile()` | Every ledger entry re-added and `repairs` counted |
| FOUND-Notify-06 | unit | `on.water` false | `reconcile()` | No water key scheduled. Back to true restores them |
| FOUND-Notify-07 | unit | `settings.demo` true | `reconcile()` | Nothing scheduled, `problems` has `demo` |
| FOUND-Notify-08 | unit | Daily 480 with no skip, quiet 1320 to 360 | `toTriggers` | One `DAILY` trigger hour 8 minute 0 |
| FOUND-Notify-09 | unit | Weekly Mon, Wed, Sun at 420 | `toTriggers` | Three `WEEKLY` with Expo weekdays 2, 4 and 1 |
| FOUND-Notify-10 | unit | Daily 480 with `skip` on tomorrow | `toTriggers` at 07:00 | 6 `DATE` triggers over the 7 day horizon, none tomorrow, earliest today 08:00 |
| FOUND-Notify-11 | unit | Monthly day 31 from 2027-01-15 | `expand` 12 occurrences | 31 Jan, 28 Feb, 31 Mar, 30 Apr ... |
| FOUND-Notify-12 | unit | Yearly 29 Feb, `feb29: 'feb28'`, from 2027-01-01 | `expand` 2 | 2027-02-28 00:00 and 2028-02-29 00:00 |
| FOUND-Notify-13 | unit | Interval 540 to 1200 gap 90, now 08:00 | `expand` 48 h | 09:00, 10:30 ... 19:30 today and tomorrow, 16 occurrences |
| FOUND-Notify-14 | unit | Quiet 1320 to 360, `respect` at 23:00 and `bypass` at 23:00 | `applyQuiet` | Bypass rings at 23:00. One summary at 06:00 holding the other |
| FOUND-Notify-15 | unit | Quiet off | `applyQuiet` | Everything rings, no summary |
| FOUND-Notify-16 | unit | Summary built from 7 items | Read content | Title "7 things while you were away.", body has the first 5 titles |
| FOUND-Notify-17 | unit | `briefOn` and a `refill` request | `reconcile()` | No refill key scheduled, `planPreview` still lists it |
| FOUND-Notify-18 | unit | 800 occurrences across kinds | `reconcile()` | 450 scheduled, all `medicine` and `wish` kept, `dropped` has 350 keys, `problems` has `budget` |
| FOUND-Notify-19 | unit | Permission denied | `reconcile()` | Nothing scheduled, `problems` has `permission`, status `denied` |
| FOUND-Notify-20 | unit | Exact denied, a `wish` request | `toTriggers` | No `alarmClock` delivery, `problems` has `exact-denied` |
| FOUND-Notify-21 | unit | Exact granted, a `wish` request | `toTriggers` | Exact delivery set on the trigger |
| FOUND-Notify-22 | unit | `ensureChannels()` twice | Calls | `alarm_v1`, `alarm_novib_v1`, `reminder_v1`, `silent_v1`, `medicine_v1`, `digest_v1` created once each |
| FOUND-Notify-23 | unit | Two `reconcile()` calls at once | Await both | Mutex: second runs after the first, one follow-up only |
| FOUND-Notify-24 | unit | Store change bursts 10 times in 300 ms | Wait 600 ms | One reconcile |
| FOUND-Notify-25 | unit | `travelTime` false, `homeTz` Asia/Kolkata, device America/Los_Angeles | Daily 480 | Trigger instant is 08:00 Kolkata |
| FOUND-Notify-26 | unit | DST spring forward, daily 150 in America/Los_Angeles with a skip | Expand that day | One occurrence at 03:30 |
| FOUND-Notify-27 | unit | Medicine request, `showOnLock` false | Content built | `visibility` private and public title equals `publicTitle`, no medicine name |
| FOUND-Notify-28 | unit | Foreground `cards` notification | Handler | No sound, no banner, Inbox item created |
| FOUND-Notify-29 | unit | `muteForeground('zen', true)`, a `manifest` and a `medicine` arrive | Handler | Manifest silent, medicine with sound |
| FOUND-Notify-30 | unit | Tap data `{ to: 'Person', params: { id: 'p1' } }` while unlocked | `openFromNotification` | `go('Person', { id: 'p1' })` and the Inbox item read |
| FOUND-Notify-31 | unit | Tap data `{ to: 'Nope' }` | `openFromNotification` | Opens Inbox |
| FOUND-Notify-32 | unit | Cold start response present | `startNotify()` twice | Handled once (by response id) |
| FOUND-Notify-33 | unit | Tap while locked | Unlock | Target opens after unlock, once |
| FOUND-Notify-34 | unit | Web platform | `reconcile()` | Nothing scheduled, `problems` is `['web']` |
| FOUND-Notify-35 | unit | OS schedule call throws | `reconcile()` | Resolves, `problems` has `schedule-failed`, log has `NOTIFY_SCHEDULE_FAIL` without text |
| FOUND-Notify-36 | unit | v1 pings `{ streak: false, refill: false, squad: true, cards: false }` | Migrate to v2 | `habit` false, `refill`, `gadget`, `car`, `home`, `vault` false, `squad` and `calendar` true, `cards`, `words`, `learn` false, unknown kinds at defaults |
| FOUND-Notify-37 | unit | `setRow('headsUp', false)` | Read `on` | gadget, car, home, vault, wardrobe, packing, salon all false |
| FOUND-Notify-38 | e2e (Maestro) | Emulator, permission granted, E2E planner hook adds a `task` 2 minutes ahead | Wait 3 minutes | One notification shows and the Inbox has one item |
| FOUND-Notify-39 | e2e (Maestro) | Scheduled pings | `adb reboot` via `runScript`, launch | `dumpsys alarm` lists the app's alarms |

## F7. Inbox: `src/lib/inbox.ts`

```ts
export type InboxItem = BaseRecord & {
  key: string // request key, or `app:<id>` for in-app items
  fireAt: Ms
  kind: PingKind
  title: string
  body: string
  to: string
  params?: Record<string, string>
  receivedAt: Ms
  readAt: Ms | null
  openedAt: Ms | null
  source: 'delivered' | 'tray' | 'backfill' | 'app'
}
export const useInbox: UseBoundStore<StoreApi<{ items: InboxItem[] }>> // store 'inbox', v2, sync 'local', seed is the artboard Inbox
export function inboxAdd(i: Omit<InboxItem, keyof BaseRecord | 'readAt' | 'openedAt' | 'receivedAt'> & { receivedAt?: Ms }): InboxItem | null // null when deduped or the kind is off
export function markRead(id: Id): void
export function markAllRead(): void
export function markOpened(id: Id): void
export function removeItem(id: Id): void
export function unremoveItem(id: Id): void
export function clearAll(): void
export function dayBucket(i: InboxItem, today: Day): 'today' | 'yesterday' | 'week' | 'earlier'
```

Behaviour: dedupe on `key` plus `fireAt`. Cap 200 live items, oldest purged. Removed items purge after 30 days. The engine writes items from the receive listener, from `getPresentedNotificationsAsync()` at launch, and by backfill (ledger rows whose `nextFireAt` passed since the last run, kinds still on, at most 50 per launch). Stat `inbox.unread` counts live items with `readAt` null. Version 2 migration drops the six v1 seed items (`inbox.ts:27-34`) by id.

### F7 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Inbox-01 | unit | Fresh install | Read items | [] and `inbox.unread` 0 |
| FOUND-Inbox-02 | unit | Same key and fireAt added by listener and tray | Both run | One item |
| FOUND-Inbox-03 | unit | 205 live items | Add one | 200 remain, the oldest gone |
| FOUND-Inbox-04 | unit | Kind `water` off | `inboxAdd` a water item | Returns null, no item |
| FOUND-Inbox-05 | unit | Ledger row fired 2 h ago while closed | Launch reconcile | One item with `source: 'backfill'` and `fireAt` from the ledger |
| FOUND-Inbox-06 | unit | 80 missed fires | Launch reconcile | 50 backfilled, newest first |
| FOUND-Inbox-07 | unit | Item received 23:50 yesterday | `dayBucket` at 00:10 | `yesterday` |
| FOUND-Inbox-08 | unit | 3 unread | `markAllRead` | `inbox.unread` 0 |
| FOUND-Inbox-09 | unit | Removed item | `unremoveItem` within 5 s | Item live again |
| FOUND-Inbox-10 | unit | v1 store with the six seed items and one Supplies push | Migrate | Only the Supplies item remains, with `fireAt` and `receivedAt` set |

## F8. Media: `src/lib/media.ts`

```ts
export type MediaKind = 'photo' | 'audio' | 'file'
export type MediaRef = {
  id: Id
  path: string // relative: 'media/<feature>/<id>.<ext>', or 'media/tmp/<draftId>/<id>.<ext>' before commit
  kind: MediaKind
  mime: string
  bytes: number
  w?: number, h?: number, secs?: number
  name?: string // original file name, never logged
  createdAt: Ms
}
export type MediaFail = 'cancelled' | 'denied' | 'blocked' | 'too-big' | 'no-space' | 'unsupported' | 'io'
export type MediaResult<T> = { ok: true, value: T } | { ok: false, reason: MediaFail }
type Opts = { feature: string, draftId?: string }
export function pickPhotos(o: Opts & { max?: number }): Promise<MediaResult<MediaRef[]>>
export function takePhoto(o: Opts): Promise<MediaResult<MediaRef>>
export function pickFile(o: Opts & { types: string[] }): Promise<MediaResult<MediaRef>>
export function pickAudio(o: Opts): Promise<MediaResult<MediaRef>>
export function importUri(uri: string, o: Opts & { kind: MediaKind, mime?: string }): Promise<MediaResult<MediaRef>>
export function commitDraft(draftId: string): Promise<Record<Id, MediaRef>> // new refs with final paths
export function discardDraft(draftId: string): Promise<void>
export function uriOf(ref: MediaRef): string // absolute file URI, or blob URL on web
export function mediaExists(ref: MediaRef): Promise<boolean>
export function removeMedia(refs: MediaRef | readonly MediaRef[]): Promise<void> // ignores not found
export function sweepMedia(at: Ms): Promise<{ removed: number }> // orphans and tmp older than 24 h
export function mediaUsage(): Promise<Record<string, number>> // bytes per feature
export function wipeMedia(): Promise<void>
```

Behaviour:
1. Files live under `Paths.document/media/`. Never the cache directory. Stores keep `MediaRef`, never an absolute URI.
2. Photos use the system photo picker (no `READ_MEDIA_*` permission). The camera asks for `CAMERA` with the PLATFORM S9 rationale first. Denied returns `denied`, permanently denied returns `blocked`.
3. Photos are resized to 1,600 px on the long edge and saved as JPEG 0.8 with `expo-image-manipulator`. Thumbnails are the screen's job.
4. Limits: photo source 25 MB, audio 500 MB, file 50 MB. A write needs free space of the file size plus 50 MB.
5. Write order is file first, record second. `sweepMedia` keeps every ref returned by `registry` (`StoreSpec.media`), including records soft deleted less than 30 days ago, and removes the rest.
6. Web keeps blobs in IndexedDB (`lokin-media`) and `uriOf` returns a cached blob URL.
7. Nothing here uploads anything. P2 decides on file sync (Q-P1).

### F8 tests

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Media-01 | unit | Picker mock returns a cache URI | `pickPhotos({ feature: 'wardrobe' })` | File copied to `media/wardrobe/`, `ref.path` relative, cache file not referenced |
| FOUND-Media-02 | unit | Picker cancelled | `pickPhotos` | `{ ok: false, reason: 'cancelled' }` |
| FOUND-Media-03 | unit | Camera permission denied with `canAskAgain` false | `takePhoto` | `{ ok: false, reason: 'blocked' }` |
| FOUND-Media-04 | unit | 4,000 by 3,000 photo | Import | Stored at 1,600 by 1,200 |
| FOUND-Media-05 | unit | Free space under size plus 50 MB | `importUri` | `no-space` and nothing written |
| FOUND-Media-06 | unit | Draft with two files | `discardDraft` | Both gone. With `commitDraft` instead both move to `media/<feature>/` |
| FOUND-Media-07 | unit | One referenced file, one orphan, one tmp file 25 h old, one file of a record deleted 10 days ago | `sweepMedia` | Orphan and tmp removed, the other two kept |
| FOUND-Media-08 | unit | `removeMedia` on a missing file | Call | Resolves |
| FOUND-Media-09 | unit | Web adapter | Import, reload, `uriOf` | A working `blob:` URL |
| FOUND-Media-10 | unit | Files in three features | `mediaUsage` then `wipeMedia` | Bytes per feature, then the media dir is empty |

## F9. Haptics: `src/lib/haptics.ts`

```ts
export const haptic: {
  tap(): void // light impact
  select(): void // selection
  success(): void
  warning(): void
  error(): void
}
```

No-op on web and when `settings.haptics` is false. Never throws or awaits in the caller. No other file imports `expo-haptics` (F13).

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Haptics-01 | unit | Haptics on | `haptic.success()` | `notificationAsync('success')` called once |
| FOUND-Haptics-02 | unit | `settings.haptics` false | Every method | No `expo-haptics` call |
| FOUND-Haptics-03 | unit | `impactAsync` rejects | `haptic.tap()` | No unhandled rejection |

## F10. Pickers: `src/ui/pickers.tsx`

```tsx
type Base = { label: string, disabled?: boolean, testID?: string }
export function DateField(p: Base & { value: Day | null, onChange: (d: Day) => void, min?: Day, max?: Day, placeholder?: string, onClear?: () => void }): JSX.Element
export function TimeField(p: Base & { value: Min | null, onChange: (m: Min) => void, minuteStep?: 1 | 5 | 15, placeholder?: string }): JSX.Element
export function DateTimeField(p: Base & { value: Ms | null, onChange: (at: Ms) => void, min?: Ms, placeholder?: string }): JSX.Element
export function MonthField(p: Base & { value: { y: number, m: number } | null, onChange: (v: { y: number, m: number }) => void, minYear?: number, maxYear?: number }): JSX.Element
```

Behaviour:
1. Each field renders as a row in the `Group` style: label on the left, formatted value on the right (F4), at least 52 high, wraps long labels, value takes at most 55 percent width.
2. Android opens `DateTimePickerAndroid.open({ mode, value, is24Hour, minimumDate, maximumDate })`. `DateTimeField` opens date then time. Dismiss changes nothing.
3. `minuteStep` rounds the picked minute to the step.
4. `MonthField` opens a sheet with month pills and a year row (the native picker has no month mode). Used for expiry dates.
5. Web (`pickers.web.tsx`) renders a native `<input type="date|time|datetime-local|month">` styled as the row, so Playwright can fill it.
6. Accessibility: role button, label "{label}, {formatted value}" or "{label}, not set", hint "Opens a date picker" or "Opens a time picker".
7. Empty value shows the placeholder (default "Pick a date" or "Pick a time").

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Picker-01 | component | `TimeField` value 390, 12 hour | Render | Row shows "6:30 am", label "Wake, 6:30 am", height at least 44 |
| FOUND-Picker-02 | component | `TimeField` | Press, mock returns 07:15 | `onChange(435)` once |
| FOUND-Picker-03 | component | `TimeField` | Press, mock dismissed | `onChange` not called |
| FOUND-Picker-04 | component | `DateField` with `min` 2026-12-10 | Press | Native picker got `minimumDate` 10 Dec 2026 local midnight |
| FOUND-Picker-05 | component | `DateTimeField` | Pick 2026-12-24 then 19:00 | `onChange(atMin('2026-12-24', 1140))` |
| FOUND-Picker-06 | component | `MonthField` | Pick March 2028 | `onChange({ y: 2028, m: 3 })` |
| FOUND-Picker-07 | component | `minuteStep` 5 | Mock returns 07:13 | `onChange(435)` |
| FOUND-Picker-08 | component | `DateField` value null | Render | "Pick a date" and label "Due, not set" |
| FOUND-Picker-09 | e2e (Playwright) | Web export, onboarding wake step | Fill the time input with 07:15 | Next shows the habits step and `wakeMin` 435 |

## F11. Feedback UI: `src/ui/feedback.tsx`

```tsx
export function EmptyState(p: { icon?: IconName, title: string, body?: string, action?: { label: string, to?: string, params?: Record<string, string>, onPress?: () => void } }): JSX.Element
export function toast(message: string, opts?: { action?: { label: string, onPress: () => void }, ms?: number }): void // default 5,000 ms
export function ToastHost(): JSX.Element // mounted once in _layout
export function ConfirmSheet(p: {
  open: boolean, title: string, body?: string
  confirmLabel: string, cancelLabel?: string // 'Cancel'
  danger?: boolean
  typeToConfirm?: string // e.g. 'delete', trimmed and case insensitive
  onConfirm: () => void, onCancel: () => void
}): JSX.Element
```

Behaviour: `EmptyState` centres one icon, one title line, an optional body line and one `Btn`. `toast` shows one at a time above the tab bar (springs in, swipe sideways to dismiss, a thin line drains, a light buzz), newest replaces older (the old one slides down while the new one rises), the action is a 44 pt button, the message is a polite live region. `ConfirmSheet` disables the confirm button until the typed word matches, closes itself and calls `onCancel` after 60 s, and ignores a second confirm tap.

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Feedback-01 | component | `EmptyState` with title and action `to: 'Routine'` | Press the button | `go('Routine')` |
| FOUND-Feedback-02 | component | `EmptyState` | Screen reader | Title read first, button label equals its text |
| FOUND-Feedback-03 | component | `toast('Added. ', { action: Undo })` | Press Undo within 5 s | Action called once and toast hidden |
| FOUND-Feedback-04 | component | A toast | Advance 5 s | Toast gone and action not called |
| FOUND-Feedback-05 | component | Two toasts in a row | Render | Only the second shows |
| FOUND-Feedback-06 | component | `ConfirmSheet` with `typeToConfirm: 'delete'` | Type "delet", then " Delete " | Disabled, then enabled |
| FOUND-Feedback-07 | component | Open sheet | Advance 60 s | `onCancel` called and sheet closed |
| FOUND-Feedback-08 | component | Enabled confirm | Tap twice fast | `onConfirm` called once |
| UI-Motion-01 | unit | Sheet drag release | `dy` 130, or a quick flick, or a short slow drag | Dismiss, dismiss, settle |
| UI-Motion-02 | unit | Toast swipe release | 90 px, a fast fling, a short slow swipe | Dismiss, dismiss, stay |
| UI-Motion-03 | unit | `countAt` | t = 0, 0.5, 1 and 2 | Old value, eased past halfway, new value, new value |
| UI-Sheet-01 | component | `Sheet` open | Render, tap the scrim | Grab handle present, title is a header, `onClose` once |
| UI-Sheet-02 | component | `ConfirmSheet` open | Render | Grab handle and both buttons present |
| UI-Toast-01 | component | `toast('Saved.')` | Show, advance 5 s | One light haptic, a progress line, gone after 5 s |
| UI-List-01 | component | `Group` with one row that has `to` | Press it | Route pushed, one chevron |
| UI-List-02 | component | `Toggles`, `Checks`, `Switch` | Press each | Roles and state kept, `onChange` flips, each switch has a thumb |
| UI-Skeleton-01 | component | `Skeleton` | Render | A block hidden from screen readers |
| UI-Skeleton-02 | component | `EmptyState` with an icon | Render | A doodle for the icon and the title |
| UI-TabHeader-20 | component | `TabHeader` | Press Search | Button before the bell, pushes `Search` |
| UI-Count-01 | component | `CountUp value={42}` | Render | Shows 42, label 42 |
| UI-Count-02 | component | `CountUp` 100 then 250 with a formatter | Advance 700 ms | Shows the formatted new value |

## F12. Test harness

1. `test/setup.ts` adds mocks: `expo-crypto` (`randomUUID` and `getRandomBytes` from Node `crypto`), `expo-secure-store` (in memory), `expo-localization` (settable locale, region, currency, 12 or 24 hour, first weekday), `expo-file-system` (in memory tree with free space control), `expo-image-picker`, `expo-document-picker`, `expo-image-manipulator`, `@react-native-community/datetimepicker` (`DateTimePickerAndroid.open` resolves a value set by the test), `expo-local-authentication` (settable result), and extends the `expo-notifications` mock with an inspectable schedule (`__scheduled()`), `getPresentedNotificationsAsync`, `getLastNotificationResponseAsync`, `addNotificationReceivedListener` and `cancelAllScheduledNotificationsAsync`.
2. `test/clock.ts` exports `useTestClock(iso: string, tz?: string)` that sets `clock` (F3) and jest fake timers together, and `advance(ms)`.
3. `jest.config.js` adds four projects for the date suites with `TZ` set to `Asia/Kolkata`, `America/Los_Angeles`, `Pacific/Auckland` and `UTC`. Files that match `**/time*.test.ts`, `**/notify/**` and `**/selectors.test.ts` run in all four.
4. `test/factories.ts` exports `make<Record>(overrides)` for every record type, built on `create()`. Fixtures never use artboard names.
5. `e2e/web/fixtures.ts`: `seed(page, stores)` writes `{ state, version }` with `version` from `src/lib/store-versions.json`. The `app` fixture writes `settings: { mode: 'local', onboarded: true, appLock: false, name: 'Test' }`.
6. E2E builds (`EXPO_PUBLIC_E2E=1`) expose `window.__betterish = { clock, inboxAdd, reconcile, planPreview }` on web and the deep link `betterish://__e2e/clock?to=<iso>` on Android. Store builds strip both.
7. `e2e/maestro/smoke.yaml` taps "Start on this phone", not "Continue with Google".

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Harness-01 | unit | Fresh clone | `npm test` | Runs all four TZ projects with no config error |
| FOUND-Harness-02 | unit | `useTestClock('2026-12-10T23:59:00', 'Asia/Kolkata')` | `now()` and `dayKey()` | The set instant and `2026-12-10` |
| FOUND-Harness-03 | e2e (Playwright) | `app` fixture | Open `/` | Today renders without Login, no artboard names |
| FOUND-Harness-04 | e2e (Playwright) | `seed(page, { habits: {...} })` | Open `/` | Seeded habit shows, no migration ran (version matches) |
| FOUND-Harness-05 | e2e (Maestro) | `smoke.yaml` on a fresh install | Run | Reaches the onboarding wake step |

## F13. Guards in CI

1. ESLint `no-restricted-imports`: `expo-notifications` outside `src/lib/notify/`, `expo-haptics` outside `src/lib/haptics.ts`, `expo-image-picker` and `expo-document-picker` and `expo-file-system` outside `src/lib/media.ts` and `src/lib/erase.ts`, `@react-native-async-storage/async-storage` outside `src/lib/storage.ts`, and `@/features/<x>/store` from any file in `src/features/<y>` where x differs from y.
2. ESLint `no-restricted-syntax`: `Date.now()`, `new Date()` with no arguments and `Math.random()` in `src/lib` and `src/features` (allowed in `src/lib/time.ts` and in `src/ui` animation code).
3. ESLint `no-empty` for empty `catch` blocks.
4. `scripts/no-fixed-numbers.mjs` (PLATFORM S2 item 7) runs in warn mode until Step 3, then fail mode.
5. `scripts/spec-coverage.mjs` lists P1 IDs from every spec and from this file with no matching test title. Warn mode in Step 0 to 2, fail mode for P1 at the end of Phase 1.
6. CI runs `npx expo lint` in the `check` job.

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Guard-01 | unit | Fixture file in `src/features/glow` importing `@/features/habits/store` | ESLint | Error |
| FOUND-Guard-02 | unit | Fixture file in `src/features/notes` calling `Date.now()` | ESLint | Error |
| FOUND-Guard-03 | unit | Fixture `<T>9 days</T>` in a file under `src/app` | `no-fixed-numbers` in fail mode | Exit 1 naming file and line |
| FOUND-Guard-04 | unit | `Step 1 of 2` on the allowlist | `no-fixed-numbers` | Passes |
| FOUND-Guard-05 | unit | Spec with ID `TODAY-Main-01` and no test | `spec-coverage` | Lists it. Exit 0 in warn mode, 1 in fail mode |
| FOUND-Guard-06 | unit | Spec table rows with IDs not matching the D2 regex | `spec-coverage` | Lists them as malformed |

## F14. Default screen states and the conformance suite

Many screen sections in the group specs do not spell out offline, error, not-found or accessibility states. These defaults apply to every screen in `src/app` unless its spec says otherwise (README D41). One suite tests all 98 screens, so no group can skip them.

Defaults:
1. **Offline.** Every P1 screen works with no network. The only P1 network uses are external links (YouTube, WhatsApp, maps, the dictionary audio in P3). When `Linking.openURL` fails, toast "No connection, or no app to open this."
2. **Save errors.** A store action that throws shows `toast("Couldn't save. Try again.")`, keeps the user's input on screen, and logs the error code only.
3. **Not found.** A screen opened with an `id` param that matches no live record renders `EmptyState` with the title "This isn't here anymore." and the action "Back" to its list screen. It never falls back to another record (today SupplyItem picks the lowest item, `supplies/store.ts:141`).
4. **Loading.** P1 screens read local stores after the Gate hydration (D33). No spinners. A screen whose store health is `readonly` shows a top note "Read only. Something went wrong with this data." and disables saves.
5. **Accessibility.** Every pressable has a role and a label equal to its visible text or the artboard label, is at least 44 by 44, and reading order is header, content, actions. Text respects font scale with no `numberOfLines` on names or titles. Animations stop when reduce motion is on.
6. **Permission denied.** Copy and fallbacks follow PLATFORM S9 item 5.

The suite (`test/screens/conformance.test.tsx`) loops over `ROUTES` from `src/lib/routes.ts`:

| ID | Level | Given | When | Then |
| --- | --- | --- | --- | --- |
| FOUND-Screen-01 | component | Every route, all stores `empty()` | Render | No throw, no artboard name text, and either content or an `EmptyState` |
| FOUND-Screen-02 | component | Every route that takes an `id`, with `id: 'missing'` | Render | "This isn't here anymore." and a "Back" button |
| FOUND-Screen-03 | component | Every route with demo seed applied | Walk the tree | Every pressable has a role, a non empty label and a height and width of at least 44 |
| FOUND-Screen-04 | component | Every route with demo seed and the doubled text helper | Render | No text node on a name, title or row label has `numberOfLines` |
| FOUND-Screen-05 | component | Every route with demo seed, a store action mocked to throw on the screen's primary save | Press the save control | Toast "Couldn't save. Try again." and the input value is unchanged |
| FOUND-Screen-06 | component | Every route | Render with reduce motion on | No Reanimated animation starts (spy) |
| FOUND-Screen-07 | unit | `src/app` files | Compare with `ROUTES` and the artboard list in `design/screens` | Every artboard has a route and every route a file |

## No text limits

Nothing the person types or saves has a length limit. Long text wraps, nothing truncates. File sizes, media counts, recording durations and page counts keep their limits.

| ID | Level | Given | When | Then |
|---|---|---|---|---|
| LIMIT-01 | component | New manifestation | Type 2,000 characters in the statement and Save | The store holds all 2,000 characters and the title |
| LIMIT-02 | unit | `src` files | Scan for `maxLength=` | None, except the sign-in code field |
