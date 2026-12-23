# Platform

Spec for the layer under every screen: stores, stats, accounts, encryption, backend, sync, notifications, native modules, privacy, observability, tests and release. Written 10 Dec 2026 against build `apk-141bb7b`. Phases are P1 Make it real, P2 Accounts and squad, P3 Phone data, P4 Quality.

## Summary

Platform is the code every feature stands on: `src/lib/*`, `src/features/auth`, `src/features/account`, `src/features/recap`, the Gate, the notification wiring and the CI workflow. Today it is a demo scaffold. One zustand wrapper persists 35 stores to AsyncStorage as plain JSON with no migrations (`src/lib/store.ts:9-17`). There is no encryption, no backend, no sync, no stats layer, two tests and no crash reporting. Ten different call sites schedule notifications and four ping kinds are shared across unrelated features. The release APK comes from a workflow that never touches a keystore (`.github/workflows/ci.yml:52-80`).

This spec defines the target for each system, the data model, the tests that drive it, and an order of work. P1 needs no backend. P2 builds the backend, keys and sync on top of the P1 store contract, so P1 store work is the foundation and must land first.

Conventions in this file. `file:line` cites current code. Test IDs are `PLATFORM-<System>-NN`. Times are epoch milliseconds unless a field says `Day` (local `YYYY-MM-DD`). "The phone" means the Android app. Prose avoids semicolons and em dashes. Code blocks follow the same rule.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- S1 store contract, registry, erase and the demo switch are specified exactly in F1 and F2. The demo turns on only with no user data and never replaces data (D7).
- S2 stat ids are canonical in F5.1. Selector signature is `(snap, at: Ms, arg)`.
- S7 is implemented by the engine in F6. Kinds (D12), quiet hours as one summary (D13), digest kinds (D14), channels (D15), budget 450 (D16) and exact kinds (D17) are fixed there.
- Times are `Min` and days are `Day` from `src/lib/time.ts` (D8). `dates.ts` and `clock.ts` are one module.
- P1 export is JSON only. Media, CSV, the password option and restore move to P4 (D28).
- P2 crypto uses `@noble/*` and the SQUAD pair key design (D38).
- P1 tasks 1 to 5, 11, 18 to 23 are the lead's Step 0 work in F1 to F13. Groups do not repeat them.
- Component tests live in `test/screens` or `src/features/**/__tests__`, Maestro flows in `e2e/maestro` (D3).

## Absurd or funny today

1. **A stranger is you.** A fresh install says `Raghhav` as your name (`src/lib/settings.ts:17`). Login suggests it as a placeholder (`src/app/Login.tsx:65`). Every store ships Raghhav's friends, car, trip and 24 day streak. Fix: `empty()` per store, name from Google profile or the onboarding field. P1.
2. **"Encrypted on this phone before it syncs."** The line sits under the login buttons (`src/app/Login.tsx:76`). Nothing encrypts and nothing syncs. Data sits in plain JSON in AsyncStorage. Fix: remove the line in P1, restore it in P2 when it is true. P1, P2.
3. **The recovery phrase protects nothing.** `loadPhrase()` creates 8 words (`src/features/auth/phrase.ts:29-47`) and no code ever reads them again. The screen says "Lose your phone and this phrase, and your data is gone" (`src/app/Passphrase.tsx:54`). The data is gone with the phone anyway, because nothing leaves it. Fix: derive keys from the phrase, upload a wrapped key. P2.
4. **The phrase is only 64 bits.** 8 words from a 256 word list (`phrase.ts:9-30`). It is shown again to anyone who taps Settings > Recovery phrase, with no biometric prompt (`src/app/Settings.tsx:89`). Fix: 12 words from 2048, shown only after biometric, with a 3 word quiz. P2.
5. **"Synced 2 min ago" is invented.** The value is seeded as `Date.now() - 2 * MIN` (`src/features/account/store.ts:27`) and printed by `src/app/Settings.tsx:79`. The row has no action. It says "Encrypted backup to your cloud". Fix: real sync status with waiting count and error state. P1 shows "Not syncing yet", P2 real.
6. **"Export and restore. Last tested 6 days ago."** Also seeded (`account/store.ts:28`). The row opens the Vault screen (`Settings.tsx:88`). Vault "backup" shares a text list of document names through the share sheet (`src/app/Vault.tsx:112`) and stamps `lastBackup`, seeded as 2 Dec 2026 (`src/features/vault/store.ts:68`). There is no restore. Fix: one real export and restore flow. P1 export, P4 restore.
7. **Fingerprint creates a session without an account.** "Unlock with fingerprint" on Login sets `signedIn: true` and routes to Today (`Login.tsx:39-49`). On a fresh install anyone with an enrolled finger is "signed in" as Raghhav. Fix: fingerprint only unlocks an existing session. P1.
8. **"Continue with Google" is two text boxes.** It asks you to type a name and an email and trusts them (`Login.tsx:32-37`, the comment at `:25-31` admits it). Fix: real Google sign-in in P2. Until then label the button "Start on this phone". P1, P2.
9. **Sign out says your data is encrypted.** The row sub is "Your data stays encrypted on this phone" (`Settings.tsx:80`). It is plain text. Signing in again as someone else shows the first person's data. Fix: sign out revokes the session and keeps data behind the lock, and a second action wipes the phone. P1, P2.
10. **"Delete account and data" does not delete the data.** It removes `lokin.*` keys and resets five stores (`Settings.tsx:29-38`). The other 30 stores stay in memory and rewrite their keys on the next change. Scheduled notifications keep firing. Picked photos and recordings stay on disk. After the wipe the name is back to Raghhav (`settings.ts:17`). It is also a local wipe sold as an account deletion. Fix: store registry `resetAll()`, cancel notifications, delete media, delete server account. P1, P2.
11. **A deep link shows the recovery phrase to a signed-out stranger.** The Gate lets `Login`, `Setup` and `Passphrase` render signed out (`src/lib/gate.tsx:11,30`). `betterish://Passphrase` calls `loadPhrase()` which also creates and saves a new phrase if none exists. Fix: Passphrase needs session plus biometric. P1.
12. **App lock fails open.** With no enrolled biometric the Gate unlocks silently (`gate.tsx:38`). In Settings the App lock row just does nothing when biometrics are missing (`Settings.tsx:52-53`), no message. Fix: fall back to device PIN, and say why when it cannot. P1.
13. **The recents screen shows your Vault.** The cover appears on `AppState === 'background'` (`gate.tsx:51`), which comes after Android takes the thumbnail. Screens with documents, notes and the phrase are screenshot-able. Fix: FLAG_SECURE on sensitive screens, and app-wide when "Hide previews" is on. P1.
14. **Quiet hours are a label.** `quietFrom` and `quietTo` are stored (`settings.ts:22-23`) and shown (`src/app/Pings.tsx:35`, `src/app/Alarms.tsx:33`). Nothing reads them when scheduling. They are strings like `'10:00 pm'` that every reader must parse. Fix: minutes since midnight, enforced in the one scheduler. P1.
15. **Ten places schedule notifications and three kinds are overloaded.** Direct `scheduleNotificationAsync` calls: `lib/notify.ts:46`, `alarms/schedule.ts:45`, `recap/schedule.ts:15,19`, `vault/store.ts:57`, `home/device.ts:54`, `squad/logic.ts:134,136,154`, `calendar/remind.ts:21`. Gadget warranties, car parts, home care and supplies all use `refill` (`GadgetAdd.tsx:40`, `car/store.ts:82`, `home/store.ts:53`, `supplies/store.ts:137`). Calendar events use `squad` (`calendar/remind.ts:8`). Reading and goals use `streak` (`reading/store.ts:54`, `goals/store.ts:60`). Word drop uses `cards`. Turning off "Refill radar" silences the car warranty and the service due alert. Fix: one scheduler, one kind per feature. P1 scheduler, P4 kinds.
16. **The inbox is seeded and mostly empty of truth.** Six fake items including "Rohan turns 27 at midnight" (`src/lib/inbox.ts:27-34`). Only the Supplies store ever pushes a real item (`supplies/store.ts:126`). The bell badge shows "Notifications, 4 new" on day one (`src/ui/screen.tsx:68-75`). Times are display strings like `'9:40 pm'` and `'Sun'` (`inbox.ts:12`), not timestamps. Fix: ledger-driven inbox with `at` timestamps. P1.
17. **Settings says "6 on" for wake-up calls.** Hardcoded (`Settings.tsx:83`). Brain says Zen "9 days", Manifest "Said 12 days", Level up "3 skills" (`src/app/brain.tsx:79-81`). Sips says "1 low" (`src/app/Sips.tsx:128`). Add or delete anything and the number stays. Fix: stats layer. P1.
18. **The recap is a fixed paragraph.** "Best week this month. You ate." with "91% habits", "7h 5m sleep" and "Asha is waiting" is seeded text (`src/features/recap/store.ts:11-24`). The ping body says "24 day streak" (`:41`). Sleep exists nowhere in the app. Fix: computed recap from stats. P1.
19. **"Screen time" and "sleep" are decoration.** Screen time apps are the artboard's day (`src/features/screentime/store.ts:19-27`). Fix: honest empty state until Usage Access exists. P1 copy, P3 data.
20. **Permissions are on before you grant anything.** Setup defaults `exactAlarms: true` and `battery: true` (`src/features/auth/store.ts:17`). The toggles show on while the phone has granted nothing. `setPerm(k, true)` runs before the request resolves (`src/app/Setup.tsx:17`). Contacts is "a saved choice only" (`perms.ts:31`, `:46-47`). Fix: read real status on focus. P1.
21. **Six copies of the date helpers.** `dayKey` and `addDays` live in `today/dates.ts:10,19`, `glow/dates.ts:10,17`, `manifest/time.ts:4,11`, `cards/srs.ts:39`, `home/dates.ts:21,25`, `stash/dates.ts:74`. They take strings in one place and `Date` in another. Day rollover and DST bugs get fixed in one and not the others. Fix: `src/lib/time.ts`. P4, started in P1 for stats.
22. **Nine haptic and nine image picker copies.** 9 files import `expo-haptics` directly and 9 call `launchImageLibraryAsync`. Picker results are cache URIs stored as the permanent photo path (`vault/store.ts:24`). Android can clear the cache. Fix: `src/lib/media.ts` copies into `documentDirectory/media`. P4, P1 for the copy rule.
23. **`uid()` is `Math.random`.** (`src/lib/store.ts:19`). Not unique enough for sync ids and not unguessable for invite codes. Fix: `Crypto.randomUUID()`. P1.
24. **Version 1 forever.** Every store is `version: 1` with no `migrate` (`store.ts:14`). Zustand's default merge is shallow, so adding a ping kind makes `usePings().on[newKind]` undefined for every existing user, because the saved `on` object replaces the default. Fix: versions plus deep merge. P1.
25. **Alarms show "Alarm" style but the channel cannot be repaired.** Channels `default`, `alarms`, `silent` are created in two places (`notify.ts:21`, `alarms/schedule.ts:29-30`). Android keeps user changes to a channel and ignores later code changes. Fix: versioned channel ids and one `ensureChannels()`. P1.
26. **Midnight wish fires at midnight on the wrong clock.** The code comment says it (`squad/logic.ts:100-106`). The scope rule is "the wish fires at 12:00 am in their city" (`docs/SCOPE.md`, edge cases). Fix: per person `tz`, date triggers in the scheduler. P2.
27. **Exact alarm switch can lie.** `requestExactAlarmPermissionsAsync` result is trusted once (`perms.ts:39`) and `delivery: 'alarmClock'` failure is swallowed (`squad/logic.ts:133-136`). On Android 14 the permission is off by default for new installs and revocation clears the alarms. Fix: check on every launch, banner on denial. P1.
28. **AsyncStorage on Android has a size cap.** Notes with sketches, journal photos metadata and 120 exercise histories share one 6 MB default database. Hitting it throws on write and zustand swallows it, so data silently stops saving. Fix: storage adapter on SQLite with a size meter and a write error toast. P2.
29. **No error boundary.** One thrown render error white-screens the app (no `ErrorBoundary` export anywhere in `src/app`). No crash reporting means nobody finds out. Fix: Expo Router `ErrorBoundary`, Sentry. P1, P4.
30. **Android Auto Backup is on.** `app.json` does not set `allowBackup`. Default `true` copies the plain AsyncStorage database to the user's Google Drive backup and restores it to a new phone without the Keystore keys. Fix: `allowBackup: false`. P1.
31. **The release APK is debug-signed.** Prebuild is run in CI with no signing config (`ci.yml:72-76`), so the Expo template signs `release` with the debug key. No keystore exists in the repo or secrets. Anyone can re-sign and impersonate the build and Play will not accept it as an upload key. Fix: real upload keystore. P4.
32. **`versionCode` never changes.** `app.json:5` has `version: 1.0.0` and no `android.versionCode`. Play rejects a repeated code and a sideloaded update cannot be ordered. Fix: CI sets it from the run number. P4.
33. **"apk" in a commit message is the release switch.** Typing "fix apk bug" ships a prerelease to GitHub (`ci.yml:54`). Fix: tags `v*` for release, keep the keyword for debug sideload builds only. P4.
34. **Almost no tests.** The harness exists (`jest.config.js`, `test/setup.ts`, `test/render.tsx`, `playwright.config.ts`, `e2e/web/fixtures.ts`, `e2e/maestro/smoke.yaml`) and CI runs jest and Playwright (`ci.yml:25-26,45`). But only two tests exist (`src/features/cards/__tests__/srs.test.ts`, `test/screens/Inbox.test.tsx`), coverage threshold is 0 (`jest.config.js`), and the Maestro smoke flow taps "Continue with Google" which P1 renames. Streak, lunar, refill pace and car due logic ship unverified. Fix: this spec's test strategy. P1 onward.
35. **Dependency list lies about readiness.** `expo-sqlite` and `expo-location` are installed. `expo-sqlite` is registered as a plugin (`app.json:46`) and used nowhere. SCOPE promises "Encrypted SQLite" (`docs/SCOPE.md`, Tech and limits). Fix: decide in P2, remove in P1 if unused. P1.
36. **Passphrase copy leaves the phrase in the clipboard forever.** "Copy" writes to the system clipboard (`Passphrase.tsx:30`) and Android 13 shows it in the paste preview. Fix: mark sensitive and clear after 60 s. P1.
37. **Pings screen promises things nobody checks.** "Medicine and wishes still ring" (`Pings.tsx:35`) is true only because nothing respects quiet hours at all (item 14). "Missed one? Everything lands in Notifications too" (`:38`) is false for any ping that fired while the app was closed. Fix: ledger backfill. P1.
38. **Account store mixes a kid's profile into account.** `useAccount` holds `kids` and a seeded profile "Mira" with decks and stars (`account/store.ts:29-37`). A child's name is personal data of a third party and syncs with the account. Fix: own store, consent copy. P1, P2.

## Screens (systems)

Each system below follows the screen template: Purpose, Works today, Fake or broken today, Spec, Data model, Dependencies, Acceptance tests. Systems S1 to S12 are numbered in the order of the request.

---

### S1. Store architecture (`src/lib/store.ts`, every `src/features/*/store.ts`)

- Purpose: one way to define, persist, seed, reset, version, migrate and register every store, so demo mode, sync, export and delete can act on all of them.

**Works today**
- `persisted(name, init)` wraps zustand `persist` with AsyncStorage under `lokin.<name>` (`src/lib/store.ts:9-17`).
- 35 stores use it: 32 under `src/features/*/store.ts` plus `settings`, `pings` and `inbox` in `src/lib`.
- Several stores keep real domain logic that already passes by hand: habits streak (`habits/streak.ts`), SRS (`cards/srs.ts`), supplies pace (`supplies/store.ts:36-57`), car status (`car/store.ts:90-147`).
- Notes already carry `deletedAt` for the bin (`notes/store.ts`, used at `index.tsx:60`).

**Fake or broken today**
- Seed is the initial state. There is no `empty()`. Examples: `settings.ts:17`, `vault/store.ts:41-47`, `recap/store.ts:11-24`, `screentime/store.ts:19-27`, `account/store.ts:24-40`, `inbox.ts:27-34`.
- No `migrate`, `version: 1` for all (`store.ts:14`). Shallow merge breaks nested defaults (absurd item 24).
- Persist stores everything, including functions' results and device state such as `notifIds`, `scheduled`, `phraseSaved` and the web phrase (`auth/store.ts:10-11`, `recap/store.ts:32-33`). Sync and export need to tell domain data from device state.
- No registry, so Settings `deleteAll` hand-lists five stores (`Settings.tsx:33-37`).
- No `onRehydrateStorage` handling. A corrupt JSON value makes zustand start from the initial state and overwrite the broken value on the next write, which destroys recoverable data.
- IDs: `uid()` (`store.ts:19`) and hand-picked ids like `'mira'`, `'ticket'`.
- No `createdAt`, `updatedAt` or `deletedAt` on most records. Only notes have a deletion field.

**Spec for real behaviour**
1. **Factory contract.** `persisted(name, spec)` takes `{ version, empty, seed, actions, migrate, sync, partialize }`.
   - `empty(): Data` returns the first-run state. No sample people, no numbers, no fake dates. Empty arrays and sensible defaults only (water goal 2 L, quiet hours 22:00 to 06:00).
   - `seed(now: number): Data` returns the artboard sample state. It lives in `src/features/<f>/seed.ts` and is imported lazily so production bundles do not pay for it at startup.
   - `actions` is the zustand creator for functions. Data and actions are separate types so only data persists. `partialize` defaults to "all data keys".
   - `sync` is `'records' | 'doc' | 'local'`. Section S6 lists each store's class.
2. **Registry.** Every call registers `{ name, version, sync, empty, seed, reset, snapshot, restore }` in `src/lib/registry.ts`. `registry.resetAll()`, `registry.seedAll()` and `registry.snapshotAll()` are the only way Settings, export, delete, demo and sync touch many stores. A unit test asserts that every file under `src/features/*/store.ts` registers exactly once.
3. **First run is empty.** Hydration of a missing key yields `empty()`. The old behaviour of seeding by default is removed. A build constant `EXPO_PUBLIC_DEMO=1` turns the demo on at first launch for design review and store screenshot builds only.
4. **The demo switch.** Binding rules are D7 and P1-FOUNDATIONS F2. In short:
   - `settings.demo: boolean`, default false, and `settings.demoLoadedAt: Ms | null`.
   - Turning demo on from Login ("Try with sample data") or Settings calls `applyDemo(true, now)`. It is allowed only while `registry.hasUserData()` is false. Otherwise the Settings row is disabled with the sub "Clear your data first." Nothing is ever replaced, so no safety snapshot is needed.
   - Seed dates are relative to `now`: "last visit 21 days ago", not fixed 2 Dec 2026. Today the seeds hardcode dates such as `'2026-12-14T07:20:00'` (`vault/store.ts:42`) that will be in the past next month.
   - While `demo` is true, sync is paused (S6), the Settings "Sample data" row shows its chip, and the notify engine schedules nothing.
   - Turning demo off asks once: "Remove sample data? Anything you added while trying it goes too." Buttons "Remove" and "Keep". Remove calls `eraseThisPhone({ keep: ['settings.identity'] })`: every store to `empty()`, notifications cancelled, media deleted, `demo: false`, name and onboarding kept. Today then shows the First content.
5. **Versions and migrations.** Each store declares `version: n` and `migrations: Record<number, (old: unknown) => unknown>`, one function per step from `n-1` to `n`. `persisted` builds zustand's `migrate` by chaining the steps. A global `lokin.meta` key holds `{ appSchema, lastMigratedAt, lastAppVersion }`.
   - Before the first migration of a launch, copy each affected raw value to `lokin.<name>.bak` (one backup, replaced by the next successful launch after 7 days).
   - A thrown migration does not reset the store. The store loads the backup into memory read-only, the app shows a full-screen "Something went wrong with your data. Nothing was deleted." with "Send report" and "Try again". The error code goes to crash reporting, the content never does.
   - Downgrades: a stored `version` greater than the code's version loads read-only with the same screen and the text "This data came from a newer Betterish. Update the app." No write happens.
6. **Merge.** Replace zustand's default shallow merge with `deepMergeDefaults(persisted, empty())` for plain objects (not arrays). This keeps new keys such as a new ping kind. A unit test covers `usePings`.
7. **Record base type.** Every record in a `records` store extends `BaseRecord` (below). The helper `touch(rec, now)` sets `updatedAt`. `remove(rec, now)` sets `deletedAt`. Stores never `filter` records out of an array directly. Selectors exclude `deletedAt != null`.
   - Existing `deletedAt` on notes is the bin today. It becomes `binnedAt` (domain, user visible, restorable). `deletedAt` is the sync tombstone and means "gone". Migration v2 renames. "Empty the bin" sets `deletedAt` on binned notes.
8. **IDs.** `newId()` in `src/lib/id.ts` returns `Crypto.randomUUID()`. Seed ids stay readable and stable (`seed:account:mira`, D5) so tests can address them. Ids are unique per collection.
9. **Time.** All timestamps come from `src/lib/time.ts` (`now()`), not `Date.now()`. Tests override the clock. Day keys come from `src/lib/time.ts` (S2 and P4 task list). This replaces the six helper copies.
10. **Hydration gate.** `src/lib/hydrate.ts` exposes `useAllHydrated()`. The Gate and splash wait for all stores that a screen reads at first paint, with a 2 s cap, after which it renders anyway and logs `HYDRATE_SLOW` (START Gate item 1). A store whose hydration failed shows the recovery screen of item 5. Today only `useSettings` is awaited (`gate.tsx:21,26`), so tab screens can render empty for one frame and effects such as `scheduleWish` run on empty data.
11. **Storage adapter.** P1 keeps AsyncStorage behind `src/lib/storage.ts` (get, set, remove, keys). Writes are debounced 300 ms per store and flushed on `AppState` change to `background`. A write failure raises `storage.error` once and shows a toast "Couldn't save. Your phone may be full." P2 replaces the adapter with `expo-sqlite` (SQLCipher key from the device key, S4) without touching stores. A size meter in Settings > About lists bytes per store.
12. **Device state split.** Fields that must not sync or export are declared in `local: ['notifIds', 'scheduled', 'webPhrase', 'perms', 'syncedAt']`. Registry `snapshot` omits them and `restore` leaves them untouched. `auth.perms` is not stored at all after P1. It reads the OS status.
13. **Stores that stop existing.** `account` is split into `profile` (name, email, travelTime, briefTime), `kids` (own store, `records`), and `syncState` (local). `auth` loses `perms`. `recap` stops storing generated text and keeps only `seenAt`, `planned` and `scheduled` ids.

**Data model**

```ts
type Id = string
type Ms = number
type Day = string // 'YYYY-MM-DD' in the user's local calendar

type BaseRecord = {
  id: Id
  createdAt: Ms
  updatedAt: Ms
  deletedAt: Ms | null
}

type StoreSpec<D extends object, A extends object> = {
  name: string
  version: number
  sync: 'records' | 'doc' | 'local'
  empty: () => D
  seed?: (now: Ms) => D
  local?: (keyof D)[]
  migrations?: Record<number, (old: any) => any>
  actions: (set: (p: Partial<D>) => void, get: () => D & A) => A
}

type MetaRecord = {
  appSchema: number
  lastMigratedAt: Ms | null
  lastAppVersion: string
}

// Superseded by P1-FOUNDATIONS F2 `SettingsData`, which is the one settings shape.
type SettingsData = {
  name: string
  email: string
  demo: boolean
  demoLoadedAt: Ms | null
  appLock: boolean
  lockAfterSec: 0 | 60 | 300
  hidePreviews: boolean
  appearance: 'system' | 'light' | 'dark'
  quietFromMin: number // 1320 = 22:00
  quietToMin: number // 360 = 06:00
  crashReports: boolean
  onboarded: boolean
  deviceId: Id
}
```

**Dependencies**
- Packages: `zustand`, `@react-native-async-storage/async-storage` (P1), `expo-sqlite` and SQLCipher (P2), `expo-crypto`.
- Other features: every store file changes shape. Settings is a consumer. Notifications (S7) and Export (S9) read the registry.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Store-01 | P1 | unit | Empty AsyncStorage | Every registered store hydrates | Each equals its `empty()` and none contains a person, a date before today or a count above 0 |
| PLATFORM-Store-02 | P1 | unit | Registry with all stores | Test lists `src/features/*/store.ts` | Every file registers exactly once and has `empty` and `seed` |
| PLATFORM-Store-03 | P1 | unit | Empty stores | `seedAll(now)` runs | Habits, people, supplies and vault hold sample data with dates relative to `now` |
| PLATFORM-Store-04 | P1 | unit | Demo on | User turns it off and confirms | All stores equal `empty()`, `demo` is false and media dir is empty |
| PLATFORM-Store-05 | P1 | component | Own entries exist | Settings renders the Sample data row | Switch is disabled with "Clear your data first." and no store changes |
| PLATFORM-Store-06 | P1 | e2e (Playwright) | Fresh web build | App opens | Today shows First with no sample name and the inbox badge shows no count |
| PLATFORM-Store-07 | P1 | e2e (Playwright) | Fresh web build | User taps "Try with sample data" on Login | Today shows the artboard habits and Settings shows the "Sample data" chip |
| PLATFORM-Store-08 | P1 | unit | Persisted pings `{on:{manifest:true}}` from an old build | Store hydrates under new code with kind `reading` | `on.reading` equals its default and `on.manifest` stays true |
| PLATFORM-Store-09 | P1 | unit | Persisted v1 data and a v2 migration | Store hydrates | Data is v2, a `.bak` copy of v1 exists |
| PLATFORM-Store-10 | P1 | unit | A migration that throws | Store hydrates | Store is read-only from the backup, no write reaches storage, error code is reported |
| PLATFORM-Store-11 | P1 | unit | Persisted version greater than code version | Store hydrates | Store is read-only and shows the "newer Betterish" message |
| PLATFORM-Store-12 | P1 | unit | Corrupt JSON in a key | Store hydrates | Raw value is kept under `.corrupt`, store uses `empty()` and flags `recovered` |
| PLATFORM-Store-13 | P1 | unit | A record in an array | Code removes it via `remove()` | Record stays with `deletedAt` set and selectors exclude it |
| PLATFORM-Store-14 | P1 | unit | Notes with old `deletedAt` | Migration v2 runs | They have `binnedAt` and `deletedAt: null` |
| PLATFORM-Store-15 | P1 | unit | Two calls to `newId()` 10000 times | Collect | All ids are unique v4 UUIDs |
| PLATFORM-Store-16 | P1 | unit | Fake clock | A record is created then edited | `createdAt` is fixed and `updatedAt` follows the clock |
| PLATFORM-Store-17 | P1 | unit | Store with `local` fields | `snapshot()` and `restore()` run | Local fields are absent from the snapshot and untouched after restore |
| PLATFORM-Store-18 | P1 | unit | Storage write rejects | A store changes | `storage.error` fires once and a toast shows |
| PLATFORM-Store-19 | P1 | unit | Delete wipes with `resetAll()` | A store changes afterwards | Nothing from before the wipe returns to storage |
| PLATFORM-Store-20 | P2 | unit | Storage adapter on SQLite | Same store test suite runs | All Store-01 to Store-19 pass unchanged |

---

### S2. Shared stats layer (`src/lib/stats.ts`)

- Purpose: one place that turns store snapshots into every number the UI, recap, brief, widget and notifications show. No count lives in JSX text.

**Works today**
- Several screens already compute a number from their own store. Examples: `index.tsx:66-72`, `Notes.tsx:23-47`, `Dictionary.tsx:53-55`, `Supplies.tsx:44`, `Home.tsx:20`, `Wardrobe.tsx:31`, `stash.tsx:30-46`, `Sips.tsx:28-31`.
- Pure helpers exist inside features: `mainStreak` and `monthScore` (`habits/streak.ts:59,77`), `zenStreak` (`zen/store.ts:66`), `level` and `learnedPace` (`supplies/store.ts:36,45`), `status` (`car/store.ts:108`), `dueIn` (`squad/logic.ts:26`).

**Fake or broken today**
- Hardcoded: `brain.tsx:79` ("9 days"), `:80` ("Said 12 days"), `:81` ("3 skills"), `Settings.tsx:83` ("6 on"), `Sips.tsx:128` ("1 low"), recap numbers (`recap/store.ts:11-24`).
- Same number computed in two places with different code. Pings on count: `Settings.tsx:45` and `Inbox.tsx:52`. Habits done today: `index.tsx:66`, `Widget.tsx:23-24`, `Brief.tsx:35` each filter on their own. Notes count: `index.tsx:60` and `Notes.tsx:23`.
- Cross-feature numbers shown on another feature's screen: Brain shows screen time (`brain.tsx:67`), Sips shows supplies (`Sips.tsx:128`), Stash shows vault expiries and trips, Settings shows alarms, kids and pings. Each reads a foreign store directly.
- No time injection. Selectors call `Date.now()` or `new Date()` inside, so "midnight rollover" cannot be tested.

**Spec for real behaviour**
1. **Shape.** Each stat is a pure function `(s: Snap, now: Ms, arg?) => T | null`. Canonical ids and every group's stats are listed in P1-FOUNDATIONS F5. `Snap` is the object of all store data (`registry.snapshotAll()` typed). Functions live next to their feature in `src/features/<f>/selectors.ts` and `src/lib/stats.ts` re-exports and registers them in one table `STATS`. A feature never imports another feature's store. It calls `useStat('squad.sharingCount')`.
2. **Hook.** `useStat(name, arg?)` subscribes only to the stores the stat declares (`needs: ['habits','today']`), uses `useShallow`, and re-computes on a day change. A single `useDayKey()` timer fires at local midnight, on `AppState` active, and on time zone change.
3. **Imperative.** `stat(name, arg?, now?)` reads the current snapshot. The scheduler, widget, recap and brief use it.
4. **Typed output.** Counts are numbers, durations are minutes, ratios are 0 to 1. Formatting (`'3 open'`, `'1 low'`, `'Said 12 days'`) belongs to one `src/lib/format.ts` with `plural(n, 'day')` that handles 0, 1 and large numbers and uses `Intl.NumberFormat` for grouping. No JSX string contains a digit, enforced by the CI grep rule below.
5. **Empty is not zero.** A stat that has no data returns `null`, not 0. The UI shows the empty copy. Example: `water.avg7` with no logs is `null`, shown as "No logs yet", never "0 L".
6. **Ownership.** One owner store per stat. The table below is exhaustive for the 98 screens as of this build. A stat with two displays has one function.
7. **CI rule.** A script `scripts/no-fixed-numbers.mjs` fails the build when a JSX text node or template literal in `src/app/**` matches `/\b\d+\s*(days?|on|low|open|today|sharing|skills?|new|left|min|h)\b/` outside an allowlist of true constants (for example `Step 1 of 2`, `5 min` zen streak rule from SCOPE). Config in `scripts/no-fixed-numbers.allow.json`.
8. **Recap and Brief.** Recap, brief and widget read stats only. Recap deltas compare the last 7 days to the previous 7 (month: 30 to 30). Feature logic for "take care" and "focus" lines belongs to the Recap spec and must not add its own counters.
9. **Time zones.** `now` is a `Date` and day keys use the device's current zone (or home zone when Travel time is off, S7 item 13). Selectors never parse `YYYY-MM-DD` with `new Date(str)` (that parses as UTC). They use `fromDay()` from `src/lib/time.ts`.
10. **Performance.** Every stat over a list is O(n) and does no sorting unless it needs it. A benchmark with 10000 habit log entries and 5000 notes computes the full `STATS` table in under 50 ms on a mid phone (measured in jest with a budget of 200 ms).

**Stat inventory.** Each row is a number or derived value that a screen shows today. "Owner" is the store that holds the source records. "Now" is the status in this build.

| Stat name | Shown on (file:line) | Owner store | Now |
| --- | --- | --- | --- |
| `habits.doneToday`, `habits.plannedToday` | `index.tsx:66,98`, `Widget.tsx:23-24`, `Brief.tsx:35,58` | habits (+ today modes) | Three copies |
| `habits.mainStreak` | `index.tsx:68`, `Streak.tsx` | habits | Computed |
| `habits.streak(id)` | `index.tsx:105`, `Habit.tsx` | habits | Computed |
| `habits.monthScore(id)` | `Habit.tsx:50-51,67` | habits | Computed |
| `habits.litInMonth(y,m)` | `Streak.tsx:26` | habits | Computed |
| `habits.count` | `Routine.tsx:13` | habits | Computed |
| `habits.rate(range)` | recap (`recap/store.ts:14`) | habits | Hardcoded |
| `tasks.openCount` | `index.tsx:71,77` | tasks | Computed |
| `tasks.remindersDueToday` | `index.tsx:72,78` | tasks | Computed |
| `tasks.stepsDone(id)` | `Todo.tsx:37-52`, `TodoEdit.tsx:36` | tasks | Computed |
| `alarms.onCount` | `Tasks.tsx:52`, `Settings.tsx:83` | alarms | Hardcoded in Settings |
| `pings.onCount` | `Settings.tsx:45`, `Inbox.tsx:52` | pings | Two copies |
| `inbox.unread` | `src/ui/screen.tsx:68` | inbox | Computed, seeded to 4 |
| `notes.liveCount`, `notes.folderCount(id)`, `notes.openChecklists`, `notes.sharedCount`, `notes.binnedCount` | `index.tsx:60`, `Notes.tsx:23,33,40-47` | notes | Two copies |
| `journal.streak` | `brain.tsx:76` | journal | Computed |
| `journal.goodDays`, `journal.gymMentions` | `Mood.tsx:12-15` | journal | Computed (text search for "gym") |
| `goals.activeCount` | `brain.tsx:65` | goals | Computed |
| `reading.currentPage`, `reading.pct` | `brain.tsx:66`, `Reading.tsx:20` | reading | Computed |
| `zen.streak` | `brain.tsx:79` | zen | Hardcoded "9 days" |
| `manifest.daysSaid` | `brain.tsx:80` | manifest | Hardcoded "Said 12 days" |
| `manifest.sessionsLeft`, `manifest.pictureCount` | `Manifest.tsx:21,30,41-45`, `Grow.tsx:23`, `ManifestSession.tsx:72` | manifest | Computed |
| `grow.skillCount` | `brain.tsx:81` | grow | Hardcoded "3 skills" |
| `screentime.totalToday`, `screentime.diffYesterday` | `brain.tsx:67`, `ScreenTime.tsx:19-20` | screentime | Sample data |
| `words.bankCount`, `words.lockedIn`, `words.dueNow`, `words.queueLen` | `Dictionary.tsx:31,53-55`, `WordCheck.tsx:36-40` | words | Computed |
| `cards.dueCount` | `brain.tsx` (FlashHero) | cards | Computed |
| `water.todayMl`, `water.avg7` | `Widget.tsx:25`, `glow.tsx:22`, `Water.tsx:56`, recap | water | Computed, avg hardcoded |
| `sips.todayMg`, `sips.todayCups`, `sips.avg7` | `Sips.tsx:28-31,62-63` | sips | Computed |
| `supplies.lowCount` | `Supplies.tsx:44`, `Sips.tsx:128` | supplies | Hardcoded in Sips |
| `medicine.count`, `medicine.replaceCount`, `medicine.missedDoses(range)` | `Medicine.tsx:31`, `glow.tsx:78`, recap | medicine | Computed, missed hardcoded |
| `gadgets.count`, `gadgets.headsUp` | `Gadgets.tsx:35,46` | gadgets | Computed |
| `wardrobe.washCount` | `Wardrobe.tsx:31` | wardrobe | Computed |
| `home.dueParts` | `Home.tsx:20` | home | Computed |
| `car.visitCount(part)`, `car.dueParts` | `CarPart.tsx:33`, recap | car | Computed |
| `salon.nextInDays`, `salon.every` | `Salon.tsx:14,28`, `glow.tsx:86` | salon | Computed |
| `vault.soonDocs` | `stash.tsx`, recap (`recap/store.ts:21`) | vault | Computed, recap hardcoded |
| `stash.tripCount`, `stash.packDaysLeft` | `stash.tsx:30-46` | lists (trips) | Computed |
| `calendar.eventsInMonth` | `Calendar.tsx:86` | calendar | Computed |
| `gym.exerciseCount(day)`, `gym.minutesEstimate`, `gym.daysTrained(range)` | `GymPlan.tsx:20,53`, `GymDay.tsx:22-23`, recap | gym | Estimate is `n*3*3/5` (`GymPlan.tsx:20`), recap hardcoded |
| `squad.sharingCount` | `squad.tsx:40,54` | squad | Computed |
| `squad.overdueCalls`, `squad.nextBirthday` | `squad.tsx:41-44`, recap | squad | Computed, recap hardcoded |
| `account.kidCount` | `Settings.tsx:71,85` | kids | Computed |
| `sync.status`, `sync.waiting`, `sync.lastOkAt` | `Settings.tsx:79` | syncState (local) | Fake timestamp |
| `export.lastAt` | `Settings.tsx:88` | exportState (local) | Fake timestamp |
| `recap.week`, `recap.month` | `Report.tsx`, `brain.tsx:84`, Inbox item | derived from all | Fixed text |
| `brief.lines` | `Brief.tsx:30-58` | derived from habits, tasks, calendar | Computed in the screen |
| `widget.snapshot` | `Widget.tsx:19-25`, P3 home widget | derived | Computed in the screen |

**Data model**

```ts
type Snap = Record<StoreName, unknown>

type StatDef<T, A = void> = {
  name: string
  needs: StoreName[]
  fn: (s: Snap, now: Ms, arg: A) => T | null
}

type Range = { from: Day, to: Day }
type RecapStats = {
  range: Range
  prev: Range
  habitRate: number | null
  bestStreak: number
  gymDays: number
  waterAvgMl: number | null
  sleepAvgMin: number | null // P3 only
  overdueCalls: number
  missedDoses: number
  expiringDocs: number
  screenMinDelta: number | null // P3 only
}
```

**Dependencies**
- Every feature store (read only). `src/lib/time.ts`, `src/lib/time.ts`, `src/lib/format.ts` (new). Recap, Brief and Widget specs consume this.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Stats-01 | P1 | unit | Empty snapshot | Every stat in `STATS` runs | None throws and counts are 0 or null, never NaN |
| PLATFORM-Stats-02 | P1 | unit | Three habits, two done | `habits.doneToday` and `plannedToday` run | 2 and 3 |
| PLATFORM-Stats-03 | P1 | component | Today screen with 3 habits | User ticks one | The header "done of planned", the Widget and the Brief subtitle all change together |
| PLATFORM-Stats-04 | P1 | unit | Zen log with 3 days over 5 min and a gap | `zen.streak` runs | 3 or 0 by the rule in SCOPE |
| PLATFORM-Stats-05 | P1 | component | Brain screen, no zen, no manifest, no skills | Screen renders | Rows show their empty trail (no "9 days", "Said 12 days", "3 skills") |
| PLATFORM-Stats-06 | P1 | component | Brain screen | User adds a skill, a manifest day and a zen session | Trails change to the real counts |
| PLATFORM-Stats-07 | P1 | component | Settings with 2 alarms on | User turns one off | Row trail goes from "2 on" to "1 on" |
| PLATFORM-Stats-08 | P1 | component | Sips with 2 supplies below the remind level | Screen renders | Row trail is "2 low", and "All stocked" when none |
| PLATFORM-Stats-09 | P1 | unit | `plural(n, word)` | n is 0, 1, 2, 1000 | "0 days", "1 day", "2 days", "1,000 days" |
| PLATFORM-Stats-10 | P1 | unit | Stat with no data (`water.avg7`) | It runs | Returns null |
| PLATFORM-Stats-11 | P1 | unit | Clock at 23:59:59 then 00:00:01 in TZ `Asia/Kolkata` | `habits.doneToday` runs | Counts reset after midnight |
| PLATFORM-Stats-12 | P1 | unit | TZ `America/Los_Angeles` on the DST change day | Day key math runs | 23 hour day gives one key and no skipped or doubled day |
| PLATFORM-Stats-13 | P1 | unit | Leap day 2028-02-29 | `addDays` runs | Next key is 2028-03-01 |
| PLATFORM-Stats-14 | P1 | unit | CI script on `src/app/**` | It runs on a file with `<T>9 days</T>` | It fails and names file and line |
| PLATFORM-Stats-15 | P1 | unit | Hook `useStat` | Store unrelated to the stat changes | Hook does not re-render |
| PLATFORM-Stats-16 | P1 | unit | Hook `useStat('tasks.openCount')` | Local midnight passes (fake timers) | Hook re-computes |
| PLATFORM-Stats-17 | P1 | unit | 10000 habit log entries and 5000 notes | Full `STATS` table runs | Finishes under 200 ms |
| PLATFORM-Stats-18 | P1 | unit | Two screens that show the pings count | Both render | They read `pings.onCount` and show the same value |
| PLATFORM-Stats-19 | P1 | unit | No feature file imports another feature's store | ESLint rule `no-restricted-imports` runs | Zero violations (screens in `src/app` may import their own feature) |
| PLATFORM-Stats-20 | P1 | e2e (Playwright) | Fresh web build | User adds a habit, ticks it, adds a task and a note | Today header, streak chip, Next up rows and Brain trail reflect each action |

---

### S3. Auth: Google sign-in, sessions, app lock, recovery passphrase

- Purpose: prove who the user is to the server, keep the phone private from other people, and let the user recover data on a new phone.

**Works today**
- Biometric prompt at launch and on resume via `expo-local-authentication` (`src/lib/gate.tsx:33-56`).
- App lock toggle asks for the finger once before it turns on (`Settings.tsx:49-58`).
- Phrase generation uses `Crypto.getRandomBytes` and stores in `expo-secure-store` on native (`phrase.ts:29-47`).
- Gate redirects signed-out users to Login (`gate.tsx:28-31`).

**Fake or broken today**
- No Google sign-in. Name and email are typed (`Login.tsx:32-37`). No token, no server, no session expiry.
- `signedIn` is one boolean in a persisted store (`settings.ts:9`). Setting it in storage is a login.
- Fingerprint button signs in without an account (`Login.tsx:39-49`).
- Gate fails open with no biometric (`gate.tsx:38`). Lock re-arms only on `background` (`:51`). No grace period setting. No lockout handling (`authenticateAsync` returns `lockout` errors that `gate.tsx:39-40` treats as plain failure with no message).
- Phrase is 64 bits (`phrase.ts:9-30`), never used, regenerated silently if the secure store value is lost (`phrase.ts:44-45`), shown on the web from AsyncStorage (`auth/store.ts:10`), and reachable signed out (absurd item 11).
- No sessions list, no device name, no revoke.
- Sign out leaves `phraseSaved`, `perms` and all data (`Settings.tsx:60-63`).

**Spec for real behaviour**
1. **Google sign-in.** Use `@react-native-google-signin/google-signin` (Credential Manager on Android 14+). OAuth clients: an Android client (package `app.lokin`, SHA-1 of the Play app signing key and of the upload key and of the debug key) and a Web client whose id is the token audience. Request scopes `openid email profile` only. No Drive or Calendar scope.
   - Flow: tap "Continue with Google", get an ID token, `POST /v1/auth/google` with `{ idToken, deviceId, deviceName, appVersion }`. The server verifies signature, `aud`, `iss`, `exp` and `email_verified`, creates or finds the user by Google `sub` (not email), and returns `{ access, refresh, user, keyBlob | null }`.
   - Name and email from the Google profile fill `settings.name` and `settings.email`. The user can edit the display name later. The placeholder "Raghhav" disappears.
   - Errors: cancelled (no message), no Play services ("Google sign-in needs Google Play services on this phone"), network ("No connection. You can start on this phone and sign in later."), server 5xx ("We couldn't sign you in. Try again in a minute.").
2. **Start without an account.** Because the app works offline and P1 has no backend, Login also offers a quiet text button "Start on this phone". It sets `settings.mode = 'local'`. Signing in later uploads local data (S6 initial sync). Open question Q1 says whether this stays after P2.
3. **Sessions.** Server sessions have `{ id, userId, deviceId, deviceName, createdAt, lastSeenAt, revokedAt }`. Access token lives 15 minutes in memory. Refresh token lives 60 days, rotates on each use, and lives only in `expo-secure-store` (key `lokin.refresh`). A reused refresh token revokes the whole family and forces sign-in on every device that holds it.
   - Settings > Devices lists sessions with "This phone" first and a "Sign out" action per other device. Copy for the empty state does not apply (there is always one).
4. **Signed in definition.** `signedIn` is derived: `mode === 'local'` or a refresh token exists in secure store. It is not a stored boolean. Clearing AsyncStorage cannot sign anyone in.
5. **App lock.** Setting `appLock` (default off, asked at onboarding, START Onboarding step `lock`).
   - Prompt: biometric with device credential fallback (`authenticateAsync({ disableDeviceFallback: false })`). Title "Unlock Betterish".
   - If the device has no biometric and no screen lock, Settings toggle shows "Set a screen lock on your phone first" with a button that opens `android.settings.SECURITY_SETTINGS`. The toggle stays off. The Gate does not fail open when the lock is on and the check cannot run: it shows "Locked. Set a screen lock to open Betterish." with an "Open settings" button.
   - `lockAfterSec`: 0, 60 or 300 seconds after leaving the app (Settings row "Lock after"). The timer starts on `AppState` `background` and compares on `active`.
   - `lockout` and `lockout_permanent` errors show "Too many tries. Try again in 30 seconds." or "Use your phone PIN".
   - The Gate covers the screen on `inactive` and `background` and FLAG_SECURE (S9) hides the thumbnail.
   - The locked view must not mount screen children's effects that read store data into notifications or network. (Today `children` render under the overlay, `gate.tsx:59-61`.) Sync and notification reconcile continue because they do not need the UI.
6. **Sign out.** Two actions under Settings > Account. "Sign out" revokes the refresh token on the server, clears secure-store tokens, stops sync, keeps local data and keeps it behind app lock. Copy: "Your data stays on this phone. Sign in again to sync." "Sign out and wipe this phone" runs `resetAll()` after a typed confirm "wipe" and an explanation that unsynced changes are lost, with the count of waiting changes.
7. **Sign in as a different user.** If local data exists and a different Google `sub` signs in, ask: "This phone has data from another account. Keep it separate by wiping, or add it to this account." Buttons "Wipe and continue", "Add it", "Cancel". "Add it" uploads under the new account.
8. **Recovery passphrase.** 12 words from the BIP-39 English list of 2048 words (128 bits plus a 4 bit checksum word). It is created on first sync, not at install, so a local-only user is not scared by a phrase that guards nothing.
   - The screen shows after biometric only, with FLAG_SECURE on. A quiz asks for 3 random word positions before "I saved it" enables. Existing artboard copy stays: title "Save your recovery phrase", sub "It brings your data back on a new phone.", button "I saved it". The quiz is a step before the button. Needs an artboard note (Q3).
   - Copy keeps the artboard line ("Write it on paper and keep it at home. Nobody else has a copy. Lose your phone and this phrase, and your data is gone.") and becomes true.
   - "Copy" writes to the clipboard and a timer clears it after 60 s. Android 13+ flag `EXTRA_IS_SENSITIVE` is set through a small native shim or the clipboard is skipped on Android with a QR free alternative (print via S8 later).
   - "Make a new phrase": needs the old phone unlocked. The app re-wraps the data key with the new phrase and uploads the new `keyBlob` (S4). Old phrase stops working. Show a warning "Your old phrase will stop working."
   - New phone: after Google sign-in, if `keyBlob` exists and the DEK is missing, show "Enter your recovery phrase" with 12 fields, paste support, word suggestions, and 5 wrong tries per 10 minutes (client side backoff, the server also rate limits). Success restores keys and starts a full pull.
   - Lost phrase and lost phone: no recovery. The screen says so before the user can finish onboarding.
9. **Web.** No secure store exists in a browser. The web build never holds a real phrase, session or DEK. It runs local mode and demo only (Playwright target) and says "Install the app to sync" where needed. Remove `webPhrase` (`auth/store.ts:11`).
10. **Deep links.** `betterish://Passphrase`, `Vault`, `Settings` and notification targets pass through a `requireUnlocked` guard in the Gate. A locked app queues the target, unlocks, then navigates. Signed-out (not local, no session) users see only Login.
11. **Onboarding order.** Login, name (if not from Google), wake time, habits, water goal, birthdays, permissions, app lock, then the phrase (only if signed in). The phrase is the last step so permissions are asked in context. The First screen owns the habits step (Today spec).

**Data model**

```ts
type AuthState = {
  mode: 'none' | 'local' | 'google'
  userId: string | null // server user id, not email
  lastSyncUserSub: string | null // hashed Google sub for the different-user check
  phraseSavedAt: Ms | null
  phraseQuizPassedAt: Ms | null
  unlockFailedAt: Ms | null
}

type Session = BaseRecord & {
  deviceId: Id
  deviceName: string
  lastSeenAt: Ms
  revokedAt: Ms | null
}

type TokenPair = { access: string, refresh: string, accessExp: Ms }
```

Secure-store keys: `lokin.refresh`, `lokin.dek.v1`, `lokin.deviceId`. None of them sit in AsyncStorage.

**Dependencies**
- Packages: `@react-native-google-signin/google-signin` (needs dev build and config plugin), `expo-secure-store`, `expo-local-authentication`, `expo-screen-capture`, a BIP-39 wordlist (bundled, 2048 words, no network).
- Backend endpoints in S5. Keys in S4. Onboarding in the Today spec. Android OAuth consent screen set to "In production" before release, with privacy policy and homepage URLs.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Auth-01 | P1 | component | Fresh install, Login | User taps "Start on this phone" | `mode` is `local`, user lands on Setup and name is empty |
| PLATFORM-Auth-02 | P1 | component | Fresh install | User taps "Unlock with fingerprint" | Nothing signs in and a message says there is no account yet |
| PLATFORM-Auth-03 | P1 | component | `settings` storage edited to `signedIn: true` | App starts | User is still on Login (signed in is derived) |
| PLATFORM-Auth-04 | P1 | component | Signed out, deep link `betterish://Passphrase` | Router opens it | Login shows and no phrase is generated |
| PLATFORM-Auth-05 | P1 | component | Lock on, device has no biometric or PIN | Gate mounts | Gate stays locked with "Set a screen lock" and "Open settings" |
| PLATFORM-Auth-06 | P1 | component | Lock on, biometric returns `lockout` | Unlock runs | Message "Too many tries" shows and PIN fallback is offered |
| PLATFORM-Auth-07 | P1 | unit | Grace 60 s, app backgrounded 30 s | App returns | No prompt |
| PLATFORM-Auth-08 | P1 | unit | Grace 60 s, app backgrounded 90 s | App returns | Prompt shows |
| PLATFORM-Auth-09 | P1 | component | Lock on | Gate renders locked | Children render no store data in the accessibility tree |
| PLATFORM-Auth-10 | P1 | component | Settings, device lacks screen lock | User taps App lock | A dialog explains why and the toggle stays off |
| PLATFORM-Auth-11 | P1 | e2e (Maestro) | Emulator with PIN, lock on | App goes to background for 2 min | Return shows the lock screen and the unlock button works with the PIN |
| PLATFORM-Auth-12 | P2 | unit | Server with Google test keys | `POST /v1/auth/google` with a valid token | Returns tokens and creates a user by `sub` |
| PLATFORM-Auth-13 | P2 | unit | Same | Token has wrong audience, expired token, `email_verified` false | 401 for each with a stable error code |
| PLATFORM-Auth-14 | P2 | unit | Refresh token used once | It is used again | Family is revoked and both calls fail after |
| PLATFORM-Auth-15 | P2 | unit | Access token expired | Client makes a call | Client refreshes once, retries once, and queues no duplicate refresh when 5 calls race |
| PLATFORM-Auth-16 | P2 | component | Signed in with Google | User taps "Sign out" | Server session revoked, tokens gone, data kept, Login shows |
| PLATFORM-Auth-17 | P2 | component | Same | User taps "Sign out and wipe this phone" | Typed confirm required, waiting change count shown, then all stores empty |
| PLATFORM-Auth-18 | P2 | component | Local data, different Google account signs in | Sign in completes | Dialog with "Wipe and continue", "Add it", "Cancel" shows |
| PLATFORM-Auth-19 | P2 | unit | Phrase generator | 10000 phrases | 12 words each, all from the list, checksum valid, no repeats of a phrase |
| PLATFORM-Auth-20 | P2 | component | Passphrase screen | Opens | Biometric required first and FLAG_SECURE is set while visible |
| PLATFORM-Auth-21 | P2 | component | Passphrase screen | User answers the quiz wrongly | "I saved it" stays disabled |
| PLATFORM-Auth-22 | P2 | unit | Clipboard copy | 60 s pass | Clipboard no longer holds the phrase |
| PLATFORM-Auth-23 | P2 | component | New phone, `keyBlob` exists | User enters the correct phrase | DEK restores and a full pull starts |
| PLATFORM-Auth-24 | P2 | component | Same | User enters wrong phrase 5 times | Entry locks for 10 minutes |
| PLATFORM-Auth-25 | P2 | component | Settings > Devices with 2 sessions | User signs out the other one | Row disappears and the server marks it revoked |
| PLATFORM-Auth-26 | P2 | e2e (Maestro) | Emulator with a Google test account | Full sign-in to Today | Name shows from the Google profile and no placeholder text remains |
| PLATFORM-Auth-27 | P2 | unit | "Make a new phrase" | It completes | New `keyBlob` uploaded, old phrase fails to unwrap |

---

### S4. Encryption: keys, what is encrypted, key storage

- Purpose: the server and anyone with the database see only ciphertext. The phone holds the only usable key, and the recovery phrase can rebuild it.

**Works today**
- `expo-secure-store` and `expo-crypto` are installed. Secure store holds the 8 word phrase on native (`phrase.ts:42-45`).
- Vault and locked notes sit behind the app lock biometric only.

**Fake or broken today**
- No encryption anywhere. Every store is plain JSON in AsyncStorage (`store.ts:13`). Photos, scans and audio are plain files in picker or recording cache paths.
- No key exists. The phrase derives nothing.
- Login copy claims encryption (`Login.tsx:76`) and Settings claims it twice (`Settings.tsx:79,80`).
- `uid()` uses `Math.random` (`store.ts:19`). Nothing in the app uses a cryptographic RNG except the phrase.
- Android Auto Backup would copy the plain database off the phone.

**Spec for real behaviour**
1. **Key hierarchy.**
   - DEK: random 256 bit data key made on the first device that enables sync. It encrypts records and attachment keys.
   - KEK: 256 bit key derived from the recovery phrase with a KDF. It wraps the DEK. The KEK is never stored.
   - Device key: the DEK stored on the phone in `expo-secure-store` (Android Keystore backed AES-GCM) under `lokin.dek.v1`. No user authentication flag, because background sync must run while locked. The app lock protects the UI. A rooted attacker with the unlocked phone is out of scope, and the docs say so.
   - `keyBlob` on the server: `{ v, kdf: { name, salt, params }, nonce, wrappedDek }`. The server stores it per user and returns it only to an authenticated session.
2. **KDF.** Phrase to KEK with scrypt (N 2^15, r 8, p 1) or Argon2id (64 MB, 3 passes, 1 lane), whichever `react-native-quick-crypto` exposes natively on the pinned version. Parameters live in the blob so they can change. A spike task in P2 confirms native speed under 1.5 s on a 2019 mid range phone. A pure JS KDF is a fallback only if it also meets that budget in a Hermes benchmark. 128 bit phrases make brute force impractical even at modest KDF cost, so strength comes from the phrase.
3. **Cipher.** AES-256-GCM, 96 bit random nonce per message, 128 bit tag. Records and key wraps use different AAD so one cannot stand in for the other.
4. **Record encryption.** Payload = `JSON.stringify(record)` then optional gzip when over 2 KB, then AES-GCM. AAD = `Betterish|1|<collection>|<id>|<schemaVersion>`. The envelope `{ v: 1, n: base64(nonce), c: base64(ciphertext) }` is the `ct` field in S6. A swapped record (different id) fails to decrypt because the id is in the AAD.
5. **What is encrypted.**
   - Encrypted: every field of every synced record, including names, notes, journal text, mood, medicine, vault metadata, people, birthdays, grocery lists.
   - Not encrypted and visible to the server: `userId`, `collection`, record `id`, `updatedAt`, `deletedAt`, `rev`, schema version, ciphertext size, attachment ids and sizes, device ids, IP address in access logs, push token.
   - Never leaves the phone in P2: `auth`, `inbox`, `pings` (local state), the DEK, the phrase, notification ids.
   - The doc says in Settings > Privacy exactly this list in plain words.
6. **Attachments.** Each file has its own random 256 bit key `fk`. The file is encrypted in 1 MiB chunks with AES-GCM (nonce = file nonce prefix plus chunk counter, AAD includes the attachment id and chunk index so chunks cannot be reordered or truncated silently, the last chunk is flagged). `fk` is wrapped by the DEK and stored in the record's attachment list. Section S6 covers upload.
7. **At rest on the phone.** P1 stays plain AsyncStorage under Android's file based encryption and `allowBackup: false`. P2 moves to SQLite with SQLCipher. Its key is a separate random 256 bit "db key" in secure store, so rotating the DEK does not rewrite the database. Media files in `documentDirectory/media` are encrypted at rest from P2 with `fk`-style per file keys wrapped by the db key (a decrypt-to-cache viewer, cache cleared on lock). Open question Q2 asks whether this cost is wanted for photos.
8. **Sharing with other users (squad).** Shared birthdays, notes shared with a friend and live location need a key the other person can read. Decision D38: the SQUAD spec's pair key design wins. Each user has an X25519 keypair. The public key is on the server, the private key sits in the DEK wrapped `keyBlob`. Two linked users derive `HKDF(X25519(mine, theirs))` with one subkey per scope and encrypt shared payloads with XChaCha20-Poly1305. The server never sees a share key. Libraries are `@noble/curves`, `@noble/ciphers` and `@noble/hashes` (pure JS on Hermes), so no native crypto build is needed. Records use AES-256-GCM from `@noble/ciphers`. A native KDF (`react-native-quick-crypto`) is added only if the P2 scrypt spike misses its 1.5 s budget. Platform provides `pairKey(theirPublic, scope)`, `sealFor(key, bytes)` and `openFrom(key, bytes)`.
9. **Key rotation.** Phrase change re-wraps the DEK only. A full DEK rotation (after a suspected leak) re-encrypts every record in a background job that pushes all records with new envelopes and bumps `keyBlob.v`. A pull that sees an envelope encrypted under an old `v` decrypts with the cached old DEK until the job ends.
10. **Failure modes.**
    - Decrypt failure on pull: keep the ciphertext in a `quarantine` table, count it, show "N items could not be opened. Update the app or re-enter your phrase." Never delete.
    - Secure store entry missing but `keyBlob` exists (restored backup, cleared by OS): the app asks for the phrase. It never makes a new DEK silently. Today `loadPhrase` regenerates (`phrase.ts:44-46`), which would orphan all cloud data.
    - Clock manipulation does not matter because nonces are random.
11. **Crypto hygiene.** No custom primitives. One module `src/lib/crypto.ts` exports `deriveKek`, `wrapDek`, `unwrapDek`, `encryptRecord`, `decryptRecord`, `encryptFile`, `decryptFile`, `pairKey`, `sealFor`, `openFrom`, `randomId`. Test vectors from NIST and RFC 8439 run in CI. `Math.random` is banned in `src` by ESLint outside `src/ui` animation code.

**Data model**

```ts
type KeyBlob = {
  v: number
  kdf: { name: 'scrypt' | 'argon2id', salt: string, params: Record<string, number> }
  nonce: string
  wrappedDek: string
  publicKey: string // base64 X25519
  wrappedPrivateKey: string
  updatedAt: Ms
}

type Envelope = { v: 1, n: string, c: string }

type AttachmentRef = {
  id: Id
  kind: 'photo' | 'audio' | 'file'
  bytes: number
  mime: string
  sha256: string
  wrappedKey: string
  chunkSize: number
  w?: number
  h?: number
  secs?: number
}
```

**Dependencies**
- Packages: `@noble/ciphers`, `@noble/curves`, `@noble/hashes` (D38), `react-native-quick-crypto` only if the KDF spike needs it, `expo-secure-store`, `expo-sqlite` with SQLCipher, `fflate` for gzip.
- S3 (phrase), S5 (key endpoints), S6 (envelopes), S9 (export decrypts for the user).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Crypto-01 | P2 | unit | NIST AES-GCM vectors | `encrypt` and `decrypt` run | Outputs match |
| PLATFORM-Crypto-02 | P2 | unit | A record and a DEK | Encrypt then decrypt | Round trip equals the record |
| PLATFORM-Crypto-03 | P2 | unit | Same record encrypted twice | Compare envelopes | Nonces and ciphertext differ |
| PLATFORM-Crypto-04 | P2 | unit | Ciphertext with one flipped bit | Decrypt | Throws auth failure |
| PLATFORM-Crypto-05 | P2 | unit | Ciphertext moved to another record id | Decrypt with the new id | Throws (AAD mismatch) |
| PLATFORM-Crypto-06 | P2 | unit | Phrase and salt | `deriveKek` runs twice | Same key. Different salt gives a different key |
| PLATFORM-Crypto-07 | P2 | unit | Wrong phrase | `unwrapDek` runs | Throws and does not return partial data |
| PLATFORM-Crypto-08 | P2 | unit | A 5 MiB file | `encryptFile` then `decryptFile` | Equal bytes. Dropping the last chunk throws. Swapping two chunks throws |
| PLATFORM-Crypto-09 | P2 | unit | `seal(pk, m)` | `open(sk, c)` with the right and wrong key | Right key returns m, wrong key throws |
| PLATFORM-Crypto-10 | P2 | unit | Secure store has no DEK and server has `keyBlob` | App starts | It asks for the phrase and creates no key |
| PLATFORM-Crypto-11 | P2 | unit | Encrypt 1000 records | Inspect the outgoing request body | No plaintext field value appears in the JSON |
| PLATFORM-Crypto-12 | P2 | unit | Phrase change | `rewrap` runs | New blob unwraps with the new phrase only, record envelopes unchanged |
| PLATFORM-Crypto-13 | P2 | unit | DEK rotation job with 500 records | It runs | All records push with the new key and the app stays usable meanwhile |
| PLATFORM-Crypto-14 | P2 | unit | Envelope fails to decrypt on pull | Pull completes | Item is quarantined, count shows, nothing is deleted |
| PLATFORM-Crypto-15 | P2 | unit | ESLint run on `src` | `Math.random` outside `src/ui` | Lint fails |
| PLATFORM-Crypto-16 | P2 | e2e (Maestro) | Emulator, signed in with data | `adb backup` style check on app data (`allowBackup` false) | Backup is refused |
| PLATFORM-Crypto-17 | P2 | unit | KDF benchmark | Runs on the CI Android emulator | Under 3 s (real phones target 1.5 s) |
| PLATFORM-Crypto-18 | P2 | component | Settings > Privacy | Screen opens | It lists encrypted and visible fields exactly as in this spec |

---

### S5. Backend: Hono API on MongoDB Atlas

- Purpose: a small API that authenticates users, stores ciphertext records and attachments, runs invites and location, and deletes everything on request.

**Works today**
- Nothing. There is no `server/` folder, no API URL, no env config. `package.json` has no `hono`. SCOPE plans "Small Node.js service" on "Vercel Hobby" and "MongoDB Atlas free tier, 512 MB" (`docs/SCOPE.md`, Tech and limits).

**Fake or broken today**
- Settings says "Sync. Encrypted backup to your cloud" (`Settings.tsx:79`). Squad invites, shared birthdays and Map dots are local seed (`docs/REVIEW.md` item 4).
- Vercel Hobby forbids commercial use and the app goes to a public store, so hosting needs a decision (Q4).
- Atlas M0 has no backups and the cluster pauses when idle. SCOPE notes the pause (`Database asleep`).

**Spec for real behaviour**
1. **Repository layout.** `server/` in the same repo with its own `package.json`. Node 22, TypeScript, Hono, `zod` validators, the official `mongodb` driver (no ORM), `jose` for JWT, `google-auth-library` for ID token checks, `pino` for logs. Shared types in `packages/shared` consumed by app and server (`Envelope`, `SyncRequest`, error codes).
2. **Hosting.** A container on Fly.io (one region, next to the Atlas region) or Railway. Reason: Hobby plans on Vercel are non-commercial and serverless cold starts add seconds to resume sync. Hono also runs on Cloudflare Workers, but the Mongo driver does not, so Workers are out unless the database changes. Domain `api.lokin.app` with TLS 1.2 or higher. Health check `GET /healthz`. Two instances once load needs it. Secrets in the host's secret store, never in the repo.
3. **Database.** Atlas M0 for development and closed test. M10 before public release because M0 has no continuous backup and 512 MB is shared. Enable Atlas backup on M10 with 7 day retention. Until then a nightly `mongodump` job (GitHub Actions cron, encrypted with `age`, stored in R2) is the backup. A cron `GET /healthz` every 6 hours keeps free clusters from pausing.
4. **Collections and indexes.**
   - `users { _id, googleSub (unique), email, createdAt, deletedAt }`
   - `sessions { _id, userId, deviceId, refreshHash (unique), family, createdAt, lastSeenAt, revokedAt, deviceName }` with index on `userId` and a TTL on `revokedAt + 30 days`.
   - `keys { _id: userId, blob }`
   - `records { userId, collection, id, seq, updatedAt, deletedAt, rev, v, ct }` with unique `{ userId, collection, id }` and index `{ userId, seq }`.
   - `counters { _id: userId, seq }` incremented with `findOneAndUpdate($inc)` per accepted record. This gives a gapless per user cursor with no clock dependence.
   - `history { userId, collection, id, rev, ct, replacedAt }` with TTL 30 days (the "older version stays for 30 days" rule in SCOPE).
   - `attachments { _id, userId, bytes, createdAt, committedAt, deletedAt }`
   - `invites { code hash, ownerId, expiresAt, usedBy }` with TTL on `expiresAt`.
   - `locations { userId, ct per viewer, at }` with TTL 24 hours.
   - `ratelimits { key, hits, resetAt }` with TTL.
   - `pushTokens { userId, deviceId, token, updatedAt }`
5. **Endpoints.** All under `/v1`. JSON. UTF-8. Errors are `{ error: { code, message } }` with stable codes.

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `POST /auth/google` | none | Verify ID token, create user and session, return tokens and `keyBlob` or null |
| `POST /auth/refresh` | refresh | Rotate refresh token, return new pair |
| `POST /auth/logout` | access | Revoke this session |
| `GET /sessions` | access | List the user's sessions |
| `DELETE /sessions/:id` | access | Revoke another session |
| `GET /me` | access | Profile and quota use |
| `DELETE /me` | access plus fresh re-auth | Start account deletion |
| `GET /me/export` | access | Stream all encrypted records and attachment ids as NDJSON |
| `PUT /keys` | access | Store `keyBlob`, only if `v` is higher or none exists |
| `GET /keys` | access | Return `keyBlob` |
| `POST /sync` | access | Push changes and pull changes for many collections in one call (S6) |
| `POST /attachments/presign` | access | Return a presigned PUT URL for an encrypted blob |
| `POST /attachments/:id/commit` | access | Mark an upload complete after size and etag check |
| `GET /attachments/:id` | access | Return a short lived presigned GET URL |
| `DELETE /attachments/:id` | access | Delete a blob |
| `POST /attachments/reconcile` | access | Body is the client's known ids, returns ids the server holds but the client does not |
| `POST /devices` | access | Register an Expo push token |
| `POST /invites`, `POST /invites/:code/accept` | access | Squad invites (Squad spec) |
| `GET /squad`, `DELETE /squad/:memberId` | access | Members and removal |
| `PUT /location`, `GET /location` | access | Sealed location points (Squad spec) |
| `GET /healthz` | none | Liveness and database ping |

   This replaces the per store `POST /sync/:store` in `docs/REVIEW.md` S5 with one batched endpoint, because resume must sync 30 collections in one round trip on a bad network.
6. **Auth tokens.** Access token is a JWT signed with EdDSA, 15 minutes, claims `sub` (internal user id), `sid` (session id), `dev` (device id), `iat`, `exp`, `iss`, `aud`. Key id in the header with two keys valid during rotation. Refresh token is 32 random bytes, base64url, stored only as a SHA-256 hash. The client sends access in `Authorization: Bearer`. No cookies, no CORS (native only), so cross origin web access is refused by default.
7. **Rate limits.** Sliding window per key, stored in Mongo or in memory on a single instance. Numbers are starting points and live in one config.

| Route group | Key | Limit | Burst response |
| --- | --- | --- | --- |
| `/auth/google`, `/auth/refresh` | IP | 20 per minute | 429 with `Retry-After` |
| `/auth/google` failures | IP plus Google sub | 5 failures per 10 minutes | 429, lock for 10 minutes |
| `/sync` | user | 60 per minute, 1 concurrent per device | 429 |
| `/sync` body | request | up to 500 changes, 2 MB | 413 |
| One record `ct` | record | 256 KB | rejected in the response list, not the whole call |
| `/attachments/presign` | user | 30 per hour | 429 |
| Attachment size | blob | 25 MB each, 200 MB per user | 413 `quota` |
| `/me/export` | user | 3 per day | 429 |
| `DELETE /me` | user | 1 per day | 429 |
| `/invites` | user | 20 per day | 429 |
| `/location` | user | 1 per 15 seconds | 429 |

8. **Validation.** zod schemas for every body. Unknown fields rejected. Collection names come from an allowlist (`habits`, `tasks`, ...) shared with the client. `updatedAt` clamps to `now + 5 minutes` at most. IDs are UUID strings or `seed:` ids up to 64 chars.
9. **Security.** HSTS. Request body limit before parsing. No stack traces in responses. Dependencies pinned and scanned (`npm audit`, Dependabot). The server never logs a request body. Google client ids in env. `DELETE /me` and `PUT /keys` require a token issued in the last 5 minutes (re-auth with Google).
10. **Account deletion.** `DELETE /me` marks the user, revokes sessions, deletes records, history, keys, invites, locations, push tokens and attachments (object storage delete in batches), then removes the user row. Target: complete in 60 minutes. Backups roll off within 35 days and the privacy policy says so. Squad members get a notice item that the person left.
11. **Observability.** pino JSON lines with `reqId`, route template, status, ms, hashed user id. Never record bodies or record ids. Metrics: requests, p50 and p95 latency, 4xx and 5xx rates, sync batch size, Mongo errors. Alerts: 5xx over 2 percent for 5 minutes, p95 over 2 s, health check fails twice.
12. **Config and deploy.** `.env.example` lists keys. GitHub Actions `server.yml` runs lint, tests with `mongodb-memory-server`, builds the image, and deploys on tag `server-v*`. Mongo schema changes use `migrate-mongo` scripts that are idempotent and run at deploy.
13. **Costs and limits.** At 1000 users with 3 MB of ciphertext each, storage is 3 GB. That needs M10 or higher. The quota table in item 7 gives the cap per user. A usage meter shows in Settings > Sync ("Using 2.1 of 20 MB").
14. **Offline server.** If the API is down the app keeps working. Errors map to the sync states in S6. The status page is not required for launch.

**Data model**

```ts
type ServerRecord = {
  userId: string
  collection: string
  id: Id
  seq: number
  updatedAt: Ms
  deletedAt: Ms | null
  rev: number
  v: number
  ct: Envelope | null // null for tombstones
}

type ApiError = { error: { code: ErrorCode, message: string } }
type ErrorCode =
  | 'unauthorized' | 'forbidden' | 'rate_limited' | 'invalid' | 'too_large'
  | 'quota' | 'cursor_expired' | 'stale' | 'not_found' | 'conflict' | 'server'
```

**Dependencies**
- Services: MongoDB Atlas, Fly.io or Railway, Cloudflare R2 (S3 API) or S3, Google Cloud OAuth, Expo push service for squad pings.
- Packages (server): `hono`, `@hono/node-server`, `zod`, `mongodb`, `jose`, `google-auth-library`, `pino`, `@aws-sdk/client-s3` plus presigner.
- S3, S4, S6, Squad and Privacy.

**Acceptance tests**

All server tests run in jest with the Hono `app.request()` test client and `mongodb-memory-server`. They are unit level on the server package.

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Api-01 | P2 | unit | Running app | `GET /healthz` | 200 and database ping ok |
| PLATFORM-Api-02 | P2 | unit | No token | Any `/v1/*` call except auth and health | 401 `unauthorized` |
| PLATFORM-Api-03 | P2 | unit | Valid Google test token | `POST /auth/google` | 200, user created by `googleSub` and a session row exists |
| PLATFORM-Api-04 | P2 | unit | Same token twice | Both calls run | One user, two sessions (or one per device id) |
| PLATFORM-Api-05 | P2 | unit | Expired access token | Call any route | 401, then refresh succeeds |
| PLATFORM-Api-06 | P2 | unit | Refresh used twice | Second use | 401 and the family is revoked |
| PLATFORM-Api-07 | P2 | unit | 21 auth calls in a minute from one IP | The 21st | 429 with `Retry-After` |
| PLATFORM-Api-08 | P2 | unit | Body with unknown field | `POST /sync` | 400 `invalid` |
| PLATFORM-Api-09 | P2 | unit | Body over 2 MB | `POST /sync` | 413 |
| PLATFORM-Api-10 | P2 | unit | A record `ct` of 300 KB inside a valid batch | Push | That record is rejected `too_large`, the others accept |
| PLATFORM-Api-11 | P2 | unit | `PUT /keys` with lower `v` | Call | 409 `conflict` |
| PLATFORM-Api-12 | P2 | unit | User A token | Read user B's record id | Nothing returned (queries always scope by token user) |
| PLATFORM-Api-13 | P2 | unit | User with records, attachments, invites | `DELETE /me` with a fresh token | All rows and blobs gone, user row gone, sessions revoked |
| PLATFORM-Api-14 | P2 | unit | `DELETE /me` with a 30 minute old token | Call | 401 `reauth_required` |
| PLATFORM-Api-15 | P2 | unit | Logs captured during a sync | Inspect | No record id, no body, no email |
| PLATFORM-Api-16 | P2 | unit | `GET /me/export` | Call | NDJSON of envelopes, only the caller's |
| PLATFORM-Api-17 | P2 | unit | Presign twice, commit with wrong size | Commit | 400 and blob deleted |
| PLATFORM-Api-18 | P2 | unit | User at 200 MB | Presign | 413 `quota` |
| PLATFORM-Api-19 | P2 | unit | Server code | `grep` for `console.log`, request body logging | None found (lint rule) |
| PLATFORM-Api-20 | P2 | unit | `updatedAt` one hour in the future | Push | Stored as `now + 5 min` |
| PLATFORM-Api-21 | P2 | server | Staging deploy | Smoke script signs in with a test account, pushes 10 records, pulls from a second device id | Counts match and p95 under 800 ms |

---

### S6. Sync protocol

- Purpose: every change made on one phone shows up on the same user's other phones, works offline, never blocks the UI, and never loses an edit silently.

**Works today**
- Nothing syncs. `account.syncedAt` exists as a seeded number (`account/store.ts:12,27`).
- `docs/REVIEW.md` S5 sketches `{ id, updatedAt, deleted, data }` and "last write wins per record".

**Fake or broken today**
- Settings Sync row reads `ago(account.syncedAt)` (`Settings.tsx:79`) so it prints a fake time.
- Several stores hold lists inside one record that two phones would overwrite: habit ticks are `log: Record<Day, Id[]>` (`habits/streak.ts:12`), water is one running `ml` and `day` (`water/store.ts:50`), medicine doses are `m.taken: number[]` (`medicine/store.ts:64`), gym `done` maps. Last write wins on such a record loses a tick or a glass.
- Photos, audio and documents are device paths (`vault/store.ts:24`, wardrobe `photos`). They do not move.
- Notes use `deletedAt` as a bin (`index.tsx:60`), which collides with a sync tombstone.

**Spec for real behaviour**
1. **Store classes.** Each store declares one class. `records` stores sync every item as its own record. `doc` stores sync one record whose id is the store name. `local` stores never leave the phone.

| Store | Class | Sync unit |
| --- | --- | --- |
| habits | records | `habit` and one `habitTick { habitId, day }` per tick (replaces `log`) |
| today (modes) | records | `modeDay { day, mode }` |
| tasks | records | `todo`, `reminder` |
| alarms | records | `alarm` |
| calendar | records | `event` |
| notes | records | `note`, `folder` |
| journal | records | `entry` |
| goals | records | `goal` |
| reading | records | `book` |
| words | records | `word`, `drop` per day |
| cards | records | `card`, `review` events |
| zen | records | `zenSession`, `zenDay` |
| manifest | records | `manifestation`, `mark { day, key }`, `picture` |
| grow | records | `skill`, `topic` |
| glow (meals, sick) | records | `meal`, `sickness` |
| water | records | `waterEntry { id, ml, at }` and a `waterSettings` doc (total derived) |
| sips | records | `cup` |
| medicine | records | `med`, `dose { medId, at }` (replaces `taken[]`) |
| gym | records | `plan` doc, `workout` |
| salon | records | `visit` |
| supplies | records | `supply`, `purchase` |
| gadgets | records | `gadget`, `service` |
| car | records | `visit`, `partState` |
| home | records | `care` |
| wardrobe | records | `item`, `fit` |
| lists | records | `list`, `listItem`, `trip` |
| vault | records | `doc` (metadata only until attachments ship) |
| squad | records | `person` |
| kids | records | `kid`, `deck` |
| settings | doc | profile fields only (name, quiet hours, appearance). Not `demo`, `deviceId`, `appLock` |
| recap | local | device state |
| screentime | local until P3 then records of daily totals per app group | |
| auth, pings (switches) | pings sync as a doc, auth is local | |
| inbox | local | notification history is per device |

2. **Record envelope on the wire.**

```ts
type WireRecord = {
  collection: string
  id: Id
  updatedAt: Ms
  deletedAt: Ms | null
  v: number // store schema version at write time
  ct: Envelope | null // null when deletedAt is set
  baseRev?: number // the server rev the client last saw
}
```

3. **Request and response.** One call: `POST /v1/sync`.

```ts
type SyncRequest = {
  deviceId: Id
  collections: Record<string, {
    cursor: string | null // opaque, "seq:123"
    changes: WireRecord[] // at most 200 per collection, 500 per call
  }>
}

type SyncResponse = {
  collections: Record<string, {
    accepted: { id: Id, rev: number, seq: number }[]
    rejected: { id: Id, reason: 'stale' | 'too_large' | 'invalid' }[]
    changes: (WireRecord & { rev: number, seq: number })[]
    cursor: string
    hasMore: boolean
  }>
  serverTime: Ms
}
```

4. **Cursors.** The cursor is the highest `seq` the client has applied for that collection. A pull returns records with `seq > cursor` in `seq` order, up to 200. `hasMore` tells the client to call again at once. The client stores the cursor only after it applied the batch to local state in one transaction. A crash in between re-applies the same batch, which is safe because apply is idempotent by `(id, updatedAt)`.
5. **Conflicts.** Last write wins per record. A write wins if its `(updatedAt, deviceId)` is greater than the stored one, comparing `updatedAt` first and device id as a stable tie break. Because phones have wrong clocks, the client estimates `skew = serverTime - localNow` from each response, and stamps `updatedAt = now + skew` on later writes. The server also clamps to `now + 5 min`. The losing version goes to `history` and stays 30 days (SCOPE: "the older version stays for 30 days"). The client shows a one time toast, "Your edit on <title> was replaced by a newer one. Tap to see it", only for records open on screen. No merging of fields.
6. **Granularity rule.** A record never holds a list that two devices append to. Append only data (ticks, doses, water, cups, reviews, marks, workouts) is a record per event. A day total is derived by the stats layer. Migration v2 of habits, water and medicine converts existing arrays to event records, with ids `tick:<habitId>:<day>` so the same tick made on two phones merges to one. Water entries get random ids and both phones' glasses count.
7. **Deletes.** Delete sets `deletedAt = now` and `ct = null` locally and on the wire. Tombstones stay on the server 90 days, then a job purges them. A client that was offline longer gets `410 cursor_expired` for that collection, resets that cursor, pulls everything, and merges with its own dirty records by the LWW rule. Local tombstones are removed 30 days after the server acknowledged them (the undo window for items like "Delete note"). Delete UI in the app asks to confirm or shows "Deleted. Undo" for 6 seconds. Undo clears `deletedAt` and bumps `updatedAt`, which wins.
8. **Offline queue (outbox).** A SQLite table `outbox(collection, id, updatedAt, attempt, nextAt)` holds one row per dirty record. A second change to the same record updates the row (coalescing). The record body is read from the store at send time, not copied into the queue. Triggers for a sync run:
   - 2 seconds after the last local change (debounce).
   - App comes to foreground.
   - Network comes back (`@react-native-community/netinfo`).
   - Every 15 minutes in the background via `expo-background-task` (WorkManager, system decides).
   - Manual "Sync now" on the Settings sync row (long press shows details).
   Failures retry with exponential backoff 2 s, 4 s, ... up to 15 minutes, with jitter, reset on success. A 401 triggers one refresh. A 429 honors `Retry-After`. A 5xx or timeout backs off. A 413 or `invalid` on a record marks it `stuck` and moves on, so one bad record cannot block the queue.
9. **Sync never blocks the UI.** All sync work runs off the render path. A store write returns before any network call. Screens do not wait on sync state. The app never shows a spinner for sync, only the status line.
10. **Status states** (shown on the Settings Sync row and a small dot on the avatar): `off` (local mode or demo), `idle` ("Synced 2 min ago", real `lastOkAt`), `syncing` ("Syncing"), `waiting` ("3 waiting. No connection"), `error` ("Couldn't sync. Tap to retry", with code), `paused` (sign in again), `stuck` ("2 items couldn't sync"). The count reads `sync.waiting` from the stats layer. Row copy keeps the artboard title "Sync" and sub "Encrypted backup to your cloud" only when the state is not `off`.
11. **Initial sync.** After first sign in with local data, upload everything in batches of 200 with a progress line "Backing up 340 of 1,200". Pull first on a new phone, with a progress line "Restoring". Both are resumable. Local first run with an existing account and no local data pulls only.
12. **Schema versions.** The envelope `v` carries the writer's store version. A client that receives `v` above its own keeps the record in `quarantine` untouched, does not push over it, and shows "Update Betterish to see N items". When it updates, the migration runs on quarantined records. Older `v` records get migrated on apply.
13. **Attachments (photos, audio, files).** This extends SCOPE, which keeps media on the phone (`docs/SCOPE.md`, Tech and limits). It ships behind Q1 and is P2 stretch or P4.
    - Pipeline for add: copy the picked file to `documentDirectory/media/<attachmentId>` (never keep the picker cache path). Images resize to 1600 px long edge at JPEG quality 80 with `expo-image-manipulator`. Audio stays as recorded (m4a). Files stay as they are.
    - Encrypt per S4 item 6 to a temp file. `POST /attachments/presign` returns `{ id, url, headers }`. `PUT` the bytes straight to object storage (R2 or S3), single request up to 25 MB. `POST /attachments/:id/commit` with `bytes` and `sha256`.
    - The record that owns the file lists `AttachmentRef`. Its envelope is pushed after commit, never before, so another phone never sees a reference to a missing blob.
    - Download is lazy. A thumbnail or play button triggers `GET /attachments/:id`, a short lived presigned URL, download to `cacheDirectory/att/<id>`, decrypt, show. The cache is LRU capped at 200 MB and cleared on lock.
    - Delete: when a record is deleted for good (tombstone older than 30 days) the client calls `DELETE /attachments/:id`. A weekly `reconcile` finds blobs the client no longer references. The server cannot see references because records are encrypted.
    - Failures: upload resumes from the outbox with the same attachment id. A file over 25 MB shows "This file is too big to sync (25 MB max)" and stays local. A quota error shows "Your cloud space is full. Delete something or export." A missing blob on download shows "This file isn't on the cloud. It may only live on your old phone." and keeps the thumbnail if any.
14. **Demo and local mode.** Sync is `off` while `demo` is true or `mode` is `local`. Sample data never reaches the server (a unit test enforces it).
15. **Security of metadata.** The server sees ids, collection names, sizes and times. The user can read this list in Settings > Privacy (S4 item 5).
16. **Clock and time zone.** Records store epoch ms. Day keys stored inside payloads (for example a tick `day`) are local calendar days chosen by the writer, so a tick made in Auckland is the Auckland day on every phone.

**Data model**

```ts
type OutboxRow = {
  collection: string
  id: Id
  updatedAt: Ms
  attempt: number
  nextAt: Ms
  stuck: boolean
  error?: string // error code only
}

type SyncState = {
  status: 'off' | 'idle' | 'syncing' | 'waiting' | 'error' | 'paused' | 'stuck'
  lastOkAt: Ms | null
  cursors: Record<string, string>
  skewMs: number
  waiting: number
  stuckCount: number
  quarantineCount: number
}

// Example event records that replace arrays
type HabitTick = BaseRecord & { habitId: Id, day: Day }
type WaterEntry = BaseRecord & { ml: number, at: Ms }
type Dose = BaseRecord & { medId: Id, at: Ms }
```

**Dependencies**
- Packages: `@react-native-community/netinfo`, `expo-background-task`, `expo-task-manager`, `expo-image-manipulator`, `expo-file-system`, `expo-sqlite`.
- S1 registry and base record, S4 envelopes, S5 endpoints, Settings screen, every feature store (migration to event records).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Sync-01 | P2 | unit | Store with a habit tick map | v2 migration runs | One `HabitTick` per entry with id `tick:<habit>:<day>` |
| PLATFORM-Sync-02 | P2 | unit | Two phones add a glass offline | Both sync | Both entries exist and total is the sum |
| PLATFORM-Sync-03 | P2 | unit | Two phones tick the same habit on the same day | Both sync | One tick remains |
| PLATFORM-Sync-04 | P2 | unit | A local edit | Outbox row is created | One row per record, a second edit updates it |
| PLATFORM-Sync-05 | P2 | unit | Batch of 450 changes | Sync runs | Sent in chunks of 200 per collection, 500 per call |
| PLATFORM-Sync-06 | P2 | unit | Server returns `hasMore` | Sync runs | Client calls again until false |
| PLATFORM-Sync-07 | P2 | unit | Crash after apply, before cursor save | Restart and sync | Same batch re-applied with no duplicates |
| PLATFORM-Sync-08 | P2 | unit | Same record edited on A at t1 and B at t2 > t1 | Both sync in any order | Both phones end with B's version |
| PLATFORM-Sync-09 | P2 | unit | Equal `updatedAt` on two devices | Both sync | Higher device id wins on both phones |
| PLATFORM-Sync-10 | P2 | unit | Phone clock 2 hours slow | First response returns server time | Next writes use corrected stamps |
| PLATFORM-Sync-11 | P2 | unit | Losing version | Server accepts the winner | The loser is in `history` for 30 days |
| PLATFORM-Sync-12 | P2 | unit | Delete on A | B pulls | B shows no record and holds a tombstone |
| PLATFORM-Sync-13 | P2 | unit | Undo within 6 seconds | Undo runs | `deletedAt` cleared, `updatedAt` newer and the record wins everywhere |
| PLATFORM-Sync-14 | P2 | unit | Phone offline 100 days, tombstones purged | Sync runs | `cursor_expired`, full pull, local dirty records still win by LWW |
| PLATFORM-Sync-15 | P2 | unit | Network failure | Sync runs | Backoff doubles with jitter to a 15 minute cap and resets on success |
| PLATFORM-Sync-16 | P2 | unit | 401 then success after refresh | Sync runs | One refresh, one retry, no duplicate push |
| PLATFORM-Sync-17 | P2 | unit | One record rejected `too_large` | Sync runs | It is marked stuck, the rest sync and the count shows "1 item couldn't sync" |
| PLATFORM-Sync-18 | P2 | unit | Record with `v` above the app's | Pull applies | It is quarantined, not pushed back, banner shows |
| PLATFORM-Sync-19 | P2 | unit | Demo mode on | A change happens | Outbox stays empty and no request is made |
| PLATFORM-Sync-20 | P2 | component | Offline and 3 changes | Settings opens | Sync row shows "3 waiting. No connection" |
| PLATFORM-Sync-21 | P2 | component | Back online | Sync completes | Row shows "Synced just now" |
| PLATFORM-Sync-22 | P2 | unit | Property test with 3 replicas and random ops (fast-check) | All sync until quiet | All replicas equal |
| PLATFORM-Sync-23 | P2 | unit | A store write | Measure | Returns before any network call and no UI await on sync |
| PLATFORM-Sync-24 | P2 | unit | Attach a 6 MB photo | Add runs | Resized, encrypted, uploaded, committed, then the record pushes |
| PLATFORM-Sync-25 | P2 | unit | Upload interrupted at 50 percent | Resume | Same attachment id, upload restarts, record not pushed before commit |
| PLATFORM-Sync-26 | P2 | unit | 26 MB file | Add runs | Stays local with the "too big to sync" message |
| PLATFORM-Sync-27 | P2 | unit | Remote blob missing | Open the record | The message "This file isn't on the cloud" shows |
| PLATFORM-Sync-28 | P2 | unit | Picked image from the cache dir | Add runs | The stored path is under `documentDirectory/media` |
| PLATFORM-Sync-29 | P2 | e2e (Maestro) | Two emulators on one test account | Add a habit on one | Other shows it within 10 seconds of resume (REVIEW S5 done criterion) |
| PLATFORM-Sync-30 | P2 | unit | Notes with a bin | User bins a note | Note has `binnedAt` and no tombstone, "Empty bin" tombstones it |

---

### S7. Notifications: one scheduler, ping kinds, exact alarms, channels, reboot, quiet hours

- Purpose: every reminder, alarm and ping is described once, scheduled by one module, filtered by one set of rules, and shown in the Inbox.

**Works today**
- Daily, weekly, yearly and date triggers through `expo-notifications` (`lib/notify.ts:42-50`, `alarms/schedule.ts:44-67`, `squad/logic.ts:127-136`, `recap/schedule.ts:15-20`).
- Per kind switches in `usePings` (`notify.ts:10-13`), shown on the Pings screen (`src/app/Pings.tsx:9-20,33`).
- Notification tap opens the screen named in `data.to` (`src/app/_layout.tsx:39-46`).
- `RECEIVE_BOOT_COMPLETED` and `SCHEDULE_EXACT_ALARM` are declared in `app.json` (permissions list). Expo's notification module restores its schedule after a reboot.
- Alarm styles use separate channels (`alarms/schedule.ts:26-33`).

**Fake or broken today**
- 10 `scheduleNotificationAsync` call sites in 7 files (absurd item 15). Each re-implements permission checks, the Pings switch and web skipping.
- Kinds overloaded: `refill` for supplies, gadgets, car, home. `squad` for calendar. `streak` for habits, alarms, reading, goals (`reading/store.ts:54`, `goals/store.ts:60`, `alarms/store.ts:61`). `cards` for words (`words/store.ts:90`).
- Quiet hours never enforced (absurd item 14).
- No reconcile. IDs are stored in each store (`notifIds`, `notifId`). Clearing app data, a force stop, or a restored backup leaves stores that think they are scheduled. `recap/schedule.ts:14` skips scheduling when `scheduled.length` is non zero, so a lost schedule is never repaired.
- Inbox is not fed by delivered notifications (absurd item 16).
- Handler shows every notification as banner with sound while the app is open (`notify.ts:15-17`), with no kind check.
- Notification tap passes no params (`_layout.tsx:41-43`), so a tap on "Wish Rohan" opens Midnight for nobody. `data.id` exists (`squad/logic.ts:130`) but is ignored. A cold start tap is not handled (`useLastNotificationResponse` is unused).
- Channel ids are created in two places and never versioned.
- Exact alarm status read once, no banner, no recheck.
- `sip` and `water` ping text on the Pings screen is fixed copy (`Pings.tsx:13,16`).

**Spec for real behaviour**
1. **One module.** `src/lib/notify/` with `scheduler.ts`, `planners.ts`, `channels.ts`, `ledger.ts`, `quiet.ts`, `permissions.ts`, `handler.ts`. No other file imports `expo-notifications` (ESLint `no-restricted-imports`, allowlist for the tests).
2. **Declarative requests.** Features do not schedule. Each feature registers a planner `registerPlanner(feature, (snap, now) => PingRequest[])`. The scheduler calls all planners, diffs against the ledger and the OS, and applies the difference. Planners are pure and unit tested. They run on `reconcile()` triggers:
   - App launch and `AppState` active.
   - A store listed in the planner's `needs` changes (debounced 1 s).
   - Time zone change (compare `Intl.DateTimeFormat().resolvedOptions().timeZone` on resume).
   - Permission change (notifications, exact alarm, battery).
   - Day rollover.
   - Daily background task at about 03:00 (`expo-background-task`) to extend rolling windows.
3. **Idempotent keys.** Each request has a stable `key` like `medicine:<medId>:<hhmm>` or `wish:<personId>:00:00`. The ledger maps `key` to `{ osId, fingerprint, nextFireAt }`. Same fingerprint means nothing happens. Changed fingerprint means cancel and re-add. A key missing from the plan means cancel. A ledger row that the OS no longer knows (`getAllScheduledNotificationsAsync`) means re-add. Stores no longer hold notification ids. Today's `notifId`, `notifIds`, `scheduled` fields are removed.
4. **Request shape.** See data model. A request carries `kind`, `feature`, `when`, `title`, `body`, `to`, `params`, `channel`, `quiet`, `exact`, `digest` and `enabled`.
5. **Ping kinds per feature.** One kind per feature from P1 (D12). The canonical list, defaults, channels, quiet policy, digest flag and Pings row mapping are the `KINDS` table in P1-FOUNDATIONS F6. The Pings screen keeps the ten artboard rows and adds one row "Heads-ups" (needs artboard approval, QUESTIONS Q-N3). Per item reminders (`alarm`, `task`, `calendar`) have their own switches and no Pings row.
6. **Quiet hours.** D13. Stored as minutes (`quietOn`, `quietFromMin`, `quietToMin`, window half open and may cross midnight). The engine enforces it:
   - `bypass` kinds (`medicine`, `wish`, and an `alarm` whose record has `quietHours: true`) fire on time.
   - Every other occurrence inside the window is not scheduled alone. One summary notification at quiet end on `digest_v1` says "{n} things while you were away." with the first five titles as the body. This is SCOPE's "one morning summary".
   - Repeating triggers that touch the window on some days are expanded into dated triggers for the next 7 days (rebuilt by every reconcile and the daily background task). Other repeating triggers use native `DAILY`, `WEEKLY`, `MONTHLY` or `YEARLY`.
   - The Pings row says "Medicine and wishes still ring" and it is now true. Test it.
7. **Digest.** D14. When "Daily brief" is on (`pings.briefOn`, time `pings.briefMin`), digest kinds are not scheduled alone. One `brief` ping at `briefMin` says "Your day is ready" and a count line built when planned ("3 things today") from the stats layer, refreshed at every reconcile. The body says nothing that can be stale. The Brief screen computes the real content at open. The night review ping is the same at `nightMin`.
8. **Exact alarms (Android 12+, strict on 14+).** Kinds with `exact: true` are wish (12:00 am sharp), medicine, alarm and manifest. The scheduler calls `getExactAlarmPermissionsAsync()` on every reconcile.
   - Granted: schedule with `delivery: 'alarmClock'` where supported.
   - Denied: schedule inexact (windowed, may arrive minutes late) and show a banner on Today and Pings: "Alarms and reminders is off. Midnight wishes and medicine may arrive late." Button "Turn on" opens `android.settings.REQUEST_SCHEDULE_EXACT_ALARM` for the package. On return from settings the app reconciles. The permission can be revoked at any time. Android then cancels the app's exact alarms, so reconcile at every resume is required, and the manifest includes a receiver for `ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED` through the notifications module or a small config plugin if the module lacks it (P3 native task).
   - Declare `SCHEDULE_EXACT_ALARM` in Play Console if prompted. `USE_EXACT_ALARM` is restricted to alarm and calendar apps (Q6).
   - Setup's toggle reads the real status on focus (`Setup.tsx:14-19` currently trusts the request).
9. **Channels.** D15. `ensureChannels()` runs once per launch and creates `alarm_v1`, `alarm_novib_v1`, `reminder_v1`, `silent_v1`, `medicine_v1` and `digest_v1`. Channel names are user facing text in Android settings ("Alarms", "Alarms without vibration", "Reminders", "Quiet", "Medicine and wishes", "Summaries"). A change of importance ships as a new id and deletes the old one. `bypassDnd` is set on `alarm_v1` and `medicine_v1` and works only if the user grants Do Not Disturb access, which the Setup copy explains.
10. **Reboot and kill.** `RECEIVE_BOOT_COMPLETED` stays declared. The notifications module restores schedules after boot. `reconcile()` on next launch repairs anything lost to force stop, OEM cleaners, app data clear or restore. A Maestro flow reboots the emulator and checks `dumpsys alarm` for the app's alarms. The battery saver switch opens the system list (`perms.ts:40-41`), and the app shows a one line hint for OEMs that kill background apps with a link to dontkillmyapp.com in Settings > Help (Q7).
11. **Handler.** `handleNotification` decides by kind: foreground shows a banner for `medicine`, `wish`, `alarm` and `manifest`, and shows nothing but adds to the Inbox for the rest.
12. **Inbox.** Each fire writes `InboxItem` with `at: number`. Sources: `addNotificationReceivedListener` (foreground), `getPresentedNotificationsAsync` at launch (delivered while away), and the ledger (a key with `nextFireAt` in the past that has no inbox row gets one with `at = nextFireAt`, `deliveredAt` null until seen). Dedup key is `key@fireAt`. Inbox cap 200 items, older than 30 days removed. `earlier` is derived (`at < startOfToday`), not stored. A missed recap shows full screen on next launch (REVIEW P4).
13. **Time zones.** With Travel time on (`account.travelTime`, `Settings.tsx:84`), reminders follow the phone's zone. Off, they stay in the home zone (set at onboarding) and the planner converts. For medicine the app asks first: "You're in a new time zone. Move your doses to local time?" before any dose time shifts (SCOPE edge case). Person birthdays store `tz` and the wish uses a dated trigger in that zone (replaces `squad/logic.ts:100-106` limitation). 29 February birthdays follow the person's choice (28 Feb or 1 Mar).
14. **Tap routing.** Payload `{ key, kind, to, params, fireAt }`. A tap calls `go(to, params)` after unlock. Cold start taps use `useLastNotificationResponse`. A tap on an item whose target record was deleted opens the parent list with a toast "That's gone". Medicine notifications get actions "Taken" and "Snooze 10 min" (P4, needs `expo-task-manager`).
15. **Permissions.** `POST_NOTIFICATIONS` is asked after a short rationale (S9 copy). On denial the Pings screen shows "Notifications are off for Betterish" with "Turn on in settings". Setup and Pings read the real state.
16. **Web.** No notifications. The scheduler no ops and the Inbox still receives in app events so Playwright can test planners.
17. **Limits.** D16. Android caps an app at 500 alarms on API 31 and up. The engine keeps at most 450 scheduled, nearest first, by the priority order in F6. Dropped requests are listed in `problems`. Test with 800 planned requests.

**Data model**

The binding types (`PingKind`, `When`, `PingRequest`, `LedgerRow`, `InboxItem`, `PingsData`) are in P1-FOUNDATIONS F6 and F7. They replace the draft that stood here. Key changes from the draft: `When` uses `min` (minutes after midnight) and adds `interval`, requests carry `ownerId`, `skip`, `followUps` and `priority`, and `InboxItem` uses `fireAt`, `receivedAt` and `readAt`.

**Dependencies**
- Packages: `expo-notifications` (installed), `expo-background-task`, `expo-task-manager`, `@react-native-community/datetimepicker` for times.
- Config plugin for the exact alarm state broadcast if missing.
- S1 (settings minutes), S2 (stats for brief counts), every feature planner, Pings and Inbox and Setup screens, Today First onboarding for the first permission ask.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Notify-01 | P1 | unit | Lint over `src` | Any file outside `src/lib/notify` imports `expo-notifications` | Lint fails |
| PLATFORM-Notify-02 | P1 | unit | Planner returns request R | `reconcile()` runs twice | OS gets one schedule call for R |
| PLATFORM-Notify-03 | P1 | unit | R changes its title | `reconcile()` runs | Old id cancelled and a new one added |
| PLATFORM-Notify-04 | P1 | unit | Planner stops returning R | `reconcile()` runs | R is cancelled and the ledger row removed |
| PLATFORM-Notify-05 | P1 | unit | OS lost all notifications (force stop) | `reconcile()` runs | Every ledger entry is re-added |
| PLATFORM-Notify-06 | P1 | unit | Ping kind switched off | `reconcile()` runs | Its requests are cancelled and re-enabled when switched on |
| PLATFORM-Notify-07 | P1 | unit | Quiet 22:00 to 06:00 and a `respect` request at 23:00 | Plan builds | No 23:00 trigger and the 06:00 summary counts it |
| PLATFORM-Notify-08 | P1 | unit | Medicine at 23:00 and a wish at 00:00 | Plan builds | Both stay on time |
| PLATFORM-Notify-09 | P1 | unit | Weekday-only daily request with a `skip` day inside the next week | Plan builds | 7 days of dated triggers exist and the skip day has none |
| PLATFORM-Notify-10 | P1 | unit | Window crosses midnight | A time of 01:00 | Counted as inside the window |
| PLATFORM-Notify-11 | P1 | unit | Daily brief on and a `refill` request | Plan builds | Refill is not scheduled alone and the brief body counts it |
| PLATFORM-Notify-12 | P1 | unit | Exact alarm denied and a wish request | Plan builds | Inexact trigger used and the banner flag is set |
| PLATFORM-Notify-13 | P1 | unit | Exact alarm granted | Plan builds | Trigger has `delivery: 'alarmClock'` |
| PLATFORM-Notify-14 | P1 | component | Exact alarm denied | Today opens | Banner "Alarms and reminders is off..." with "Turn on" |
| PLATFORM-Notify-15 | P1 | component | Setup screen, OS has denied notifications | Screen opens | Toggle shows off even if the store said on |
| PLATFORM-Notify-16 | P1 | unit | `ensureChannels()` twice | Calls | The six D15 ids are created once each |
| PLATFORM-Notify-17 | P1 | unit | Gadget, car and home planners | `on.refill` false | Gadget, car and home still schedule, because kinds differ |
| PLATFORM-Notify-18 | P1 | unit | Fire time in the past with no inbox row | Launch reconcile runs | Inbox item exists with `at = fire time` |
| PLATFORM-Notify-19 | P1 | unit | Same key and fire time delivered and presented | Both listeners run | One inbox item |
| PLATFORM-Notify-20 | P1 | component | Fresh install | Inbox opens | Empty state "Nothing yet. Pings land here." and the bell shows no badge |
| PLATFORM-Notify-21 | P1 | unit | Tap payload `{ to: 'Person', params: { id } }` | Tap handled | `go('Person', { id })` is called, cold start included |
| PLATFORM-Notify-22 | P1 | unit | Tap on a deleted record | Tap handled | Parent list opens with "That's gone" |
| PLATFORM-Notify-23 | P1 | unit | Time zone changes from Kolkata to Los Angeles with Travel time on | Resume | Daily requests reschedule to local time |
| PLATFORM-Notify-24 | P1 | unit | Same with Travel time off | Resume | Requests stay in the home zone |
| PLATFORM-Notify-25 | P1 | unit | Medicine dose and a zone change | Resume | A prompt is raised and no dose time moves until accepted |
| PLATFORM-Notify-26 | P1 | unit | DST change night | Daily 02:30 request | Fires once at the next valid local time |
| PLATFORM-Notify-27 | P1 | unit | Birthday on 29 Feb, non leap year, choice 28 Feb | Plan builds | Fires 28 Feb 00:00 |
| PLATFORM-Notify-28 | P1 | unit | 800 planned requests across kinds | Plan builds | Ledger holds 450, every `medicine` and `wish` request is kept, `problems` names the dropped keys |
| PLATFORM-Notify-29 | P2 | unit | Person has `tz` | Plan builds | Wish trigger time is midnight in that zone |
| PLATFORM-Notify-30 | P1 | unit | Handler with a `cards` notification in foreground | It arrives | No banner and an Inbox item |
| PLATFORM-Notify-31 | P1 | e2e (Maestro) | Emulator, allow notifications, add a medicine for 2 minutes ahead | Wait | A notification shows and the Inbox has one item |
| PLATFORM-Notify-32 | P1 | e2e (Maestro) | Emulator with scheduled alarms | `adb reboot`, launch | `dumpsys alarm` lists the app's alarms after launch |
| PLATFORM-Notify-33 | P1 | e2e (Maestro) | Notifications denied twice | Pings opens | "Turn on in settings" opens system settings |
| PLATFORM-Notify-34 | P1 | e2e (Playwright) | Web build | A planner fires in app | Inbox item appears and no browser API errors |
| PLATFORM-Notify-35 | P4 | e2e (Maestro) | Medicine ping with actions | User taps "Taken" | The dose is logged without opening the app |

---

### S8. Native modules for P3

- Purpose: list every native dependency P3 adds, with its permission, denial behaviour, fake for tests and risk, so P3 starts unblocked.

**Works today**
- Installed native packages: `expo-audio`, `expo-notifications`, `expo-location`, `expo-local-authentication`, `expo-image-picker`, `expo-document-picker`, `expo-haptics`, `expo-clipboard`, `expo-secure-store`, `expo-sqlite` (unused).
- Setup lists contacts and app usage as "saved choices only" (`perms.ts:31,44-47`).

**Fake or broken today**
- Screen time numbers are fixed sample data (`screentime/store.ts:1-27`).
- No Health Connect, so sleep and steps in the Glow screens and the recap are invented.
- Read aloud, document scan, text scan, background removal, PDF export and the home widget do nothing real (`docs/REVIEW.md` item 6). `Widget.tsx` is an in-app preview.
- `react-native-android-widget`, `expo-contacts`, `expo-speech`, `expo-print`, `expo-sharing`, `expo-file-system` are not in `package.json`.
- Expo Go cannot run these. Every one needs a development build.

**Spec for real behaviour**
1. **Dev builds only.** P3 requires `expo-dev-client`, `npx expo prebuild`, and CI debug builds. Document in the README. Expo Go stops being the dev loop.
2. **SDK levels.** Set `minSdkVersion` to the highest need (Health Connect needs 26 at least, ML Kit 21+, the rest less) through `expo-build-properties`. `targetSdkVersion` follows what Play requires on the release date. Check at P2 start.
3. **Module wrapper pattern.** Each native capability sits behind a small TypeScript interface in `src/lib/native/<name>.ts` with three implementations: `android` (real), `web` (returns `unavailable`) and `fake` (for jest, configurable). Screens call the interface only. All of them return `{ status: 'ok' | 'denied' | 'unavailable' | 'error', ... }` so screens render a stated fallback. Never throw into render.
4. **Module table.**

| Capability | Package or module | Android permission | Play or policy note | Fallback when missing |
| --- | --- | --- | --- | --- |
| Sleep, steps | `react-native-health-connect` plus config plugin | `READ_SLEEP`, `READ_STEPS` through the Health Connect permission UI | Health Connect declaration form, privacy policy must say it. Health Connect is built into Android 14 and an app on 13 and below | Manual entry for sleep, steps hidden |
| Screen time | Local Expo module `betterish-usage` (Kotlin, `UsageStatsManager`) | `PACKAGE_USAGE_STATS` (special access page) | Play restricts this permission and wants a core feature justification in the declaration | Empty state "Turn on Usage Access to see this" |
| Birthdays from contacts | `expo-contacts` | `READ_CONTACTS` runtime | Only the picker flow reads, never uploads the address book | Manual add |
| Read aloud | `expo-speech` | none | Needs a text to speech engine on the phone, `getAvailableVoicesAsync` empty means unavailable | Button hidden with a line "Read aloud needs a text to speech engine" |
| Document scan | Local Expo module `betterish-mlkit` wrapping ML Kit Document Scanner (Play services) | none (scanner UI handles camera) | Needs Google Play services | Image picker |
| Text scan (OCR) | Same module, ML Kit text recognition (bundled Latin model, about 4 MB) | none | Latin script only, say so in the UI | Manual typing |
| Background removal | Same module, ML Kit subject segmentation (Play services, model downloads on first use) | none | Beta API, needs network once | Keep the photo as is and drop the line "Background removed" |
| Home widget | `react-native-android-widget` plus config plugin | none | Widgets read a snapshot, not stores | Preview screen only |
| PDF, share, files | `expo-print`, `expo-sharing`, `expo-file-system` | none (Storage Access Framework for choosing a folder) | None | Text share |
| Live location (P2) | `expo-location` background plus foreground service | `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION` | Prominent disclosure, declaration form, demo video | Foreground only sharing |
| Crypto | `@noble/*` (pure JS), optional `react-native-quick-crypto` | none | Export compliance answer in Play | none |
| Sign in | `@react-native-google-signin/google-signin` | none | OAuth consent verification | Local mode |
| Network and background | `@react-native-community/netinfo`, `expo-background-task`, `expo-task-manager` | none | WorkManager schedules, not exact | Foreground sync |
| Screen security | `expo-screen-capture` | none | None | none |

5. **`betterish-usage` interface.**

```ts
type UsageApi = {
  isGranted(): Promise<boolean>
  openSettings(): Promise<void> // ACTION_USAGE_ACCESS_SETTINGS
  daily(from: Ms, to: Ms): Promise<{ day: Day, packageName: string, ms: number }[]>
}
```
   Package names map to the five groups on the ScreenTime artboard (Video, Chat, Photos, Games, other) with `ApplicationInfo.category` and an editable override map. Betterish's own time is included. Only group totals sync. Package names stay on the phone.
6. **`betterish-mlkit` interface.**

```ts
type MlKitApi = {
  scanDocument(opts: { pages: number }): Promise<{ uris: string[] }>
  recognizeText(uri: string): Promise<{ text: string, blocks: { text: string, box: number[] }[] }>
  removeBackground(uri: string): Promise<{ uri: string }> // PNG with alpha
}
```
7. **Widget contract.** A `WidgetSnapshot` JSON `{ nextHabit, doneOf, waterMl, goalMl, tonight, updatedAt }` is written by `stats.widgetSnapshot()` to the widget's shared storage whenever a related store changes (debounced 2 s). Widget taps use deep links (`betterish://Water?add=250`, `betterish://Main?tick=<id>`). Quick actions that must not open the app write an entry to `widget_actions.json`, and the app applies and clears them on next foreground, so only one writer touches the stores. Widget text uses the same `format.ts`.
8. **Permissions flow.** Each capability has a `PermissionGate`. It shows the rationale first (S9 copy), then the system prompt or settings page, then re-checks on return. On denial it shows the fallback column and a "Try again" link. Contacts denial never blocks manual add.
9. **Testing.** Native code is tested with unit tests in Kotlin for mapping logic (package to group), TypeScript tests against the fakes, Maestro smoke flows (Usage Access screen opens, document scan launches), and a manual device matrix in the release checklist (S12): Pixel (current and one older), Samsung, Xiaomi.
10. **Binary size and startup.** Budget: release APK under 60 MB, cold start under 2.5 s on a mid phone, measured in CI on the emulator as a trend, not a gate.

**Data model**

```ts
type NativeResult<T> =
  | { status: 'ok', data: T }
  | { status: 'denied' }
  | { status: 'unavailable', reason: string }
  | { status: 'error', code: string }

type SleepNight = BaseRecord & { day: Day, startedAt: Ms, endedAt: Ms, minutes: number, source: 'healthconnect' | 'manual' }
type StepDay = BaseRecord & { day: Day, steps: number, source: 'healthconnect' }
type UseDay = BaseRecord & { day: Day, group: 'Video' | 'Chat' | 'Photos' | 'Games' | 'Other', minutes: number }
type WidgetSnapshot = {
  nextHabit: { id: Id, name: string, time: string } | null
  doneOf: [number, number]
  waterMl: number
  goalMl: number
  tonight: string | null
  updatedAt: Ms
}
```

**Dependencies**
- S9 (permission copy and privacy policy text), S7 (notifications), S12 (release plan, Play declarations), Glow, Brain (screen time), Stash (scan, PDF), Squad (contacts), Today (widget).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Native-01 | P3 | unit | Fake native layer returns `denied` | Each gate renders | Fallback copy shows and no crash |
| PLATFORM-Native-02 | P3 | unit | Web implementation | Any module is called | Returns `unavailable` with a reason |
| PLATFORM-Native-03 | P3 | unit | Usage package names | Mapped to groups | Known packages land in the right group, unknown go to Other |
| PLATFORM-Native-04 | P3 | component | Usage Access not granted | ScreenTime opens | Empty state "Turn on Usage Access to see this" and a button to settings |
| PLATFORM-Native-05 | P3 | component | Usage granted with 3 days of data | ScreenTime opens | Totals come from `UseDay` and the bars match |
| PLATFORM-Native-06 | P3 | component | Health Connect missing | Glow opens | Sleep shows "Add sleep by hand" and steps are hidden |
| PLATFORM-Native-07 | P3 | unit | Health Connect returns two sleep sessions one night | Mapped | One `SleepNight` with merged minutes |
| PLATFORM-Native-08 | P3 | component | Contacts denied | Add person opens | Manual form works and import row shows "Allow contacts to import" |
| PLATFORM-Native-09 | P3 | unit | Contacts birthday without year | Mapped | Person has day and month and no age |
| PLATFORM-Native-10 | P3 | component | No TTS voices | Reading opens | Read aloud button is hidden and the line shows |
| PLATFORM-Native-11 | P3 | component | OCR returns text | User taps "Scan text" | Text lands in the note body |
| PLATFORM-Native-12 | P3 | component | Segmentation fails | Cloth photo is added | Photo stays and no "Background removed" label shows |
| PLATFORM-Native-13 | P3 | unit | Habit tick and water add | Stores change | `WidgetSnapshot` rewrites within 2 s, once |
| PLATFORM-Native-14 | P3 | unit | `widget_actions.json` has two ticks | App foregrounds | Both apply once and the file clears |
| PLATFORM-Native-15 | P3 | e2e (Maestro) | Emulator with Usage Access granted by adb | ScreenTime opens | Non zero minutes show for Betterish |
| PLATFORM-Native-16 | P3 | e2e (Maestro) | Emulator | Add widget to the home screen, tick a habit from it | The habit shows ticked in the app |
| PLATFORM-Native-17 | P3 | e2e (Maestro) | Emulator | Scan flow with a test image | Document URI saved under `media` |
| PLATFORM-Native-18 | P3 | unit | `app.json` after prebuild | Permission list read | Only permissions in this table plus current ones appear |
| PLATFORM-Native-19 | P3 | unit | CI size check | Release APK built | Under 60 MB or the job warns with the diff |

---

### S9. Privacy and security: export, deletion, permission copy, FLAG_SECURE

- Purpose: the user can take their data out, remove it completely, understand every permission before granting it, and keep private screens out of screenshots and the app switcher.

**Works today**
- Delete confirms with a second tap and warns it cannot be undone (`Settings.tsx:65-69,102-105`).
- Vault, locked notes and the phrase sit behind the app lock.
- Vault can share a text list through the share sheet (`Vault.tsx:112`).
- Permission copy exists per toggle (`perms.ts:8-15`).

**Fake or broken today**
- Delete is incomplete (absurd item 10).
- No real export. "Export and restore" opens Vault (`Settings.tsx:88`). "Last tested" is fake (`account/store.ts:28`).
- No FLAG_SECURE, no `expo-screen-capture`. No hide previews setting.
- Permission sub lines are one liners ("Pick people to import", "Only while you share"), not rationale, and nothing explains denial (`perms.ts:8-15`).
- No privacy policy, no data safety text, no consent for third party data (people, kids, shared notes). SCOPE says to add them before inviting anyone (`docs/SCOPE.md`, Tech and limits last bullet).
- `app.json` declares `CAMERA`, `RECORD_AUDIO`, both location permissions and `SCHEDULE_EXACT_ALARM` at install (permissions list), with no runtime rationale for most.
- The recovery phrase lands in the clipboard unprotected (`Passphrase.tsx:30`).

**Spec for real behaviour**
1. **Export my data.** Settings > "Export and restore" opens a new screen (not Vault). It offers:
   - "Export everything" builds `betterish-export-YYYY-MM-DD.zip` with `manifest.json` (app version, schema versions, counts, export time, time zone), `data/<store>.json` (every store's `snapshot`, excluding `local` fields), `csv/` (habits, tasks, water, sips, medicine doses, journal, purchases, car visits, workouts: one CSV per list with header row and ISO dates), `media/` (all photos, scans, audio and files) and `README.txt` ("How to read this export"). Zip made with `fflate` in a worker friendly chunked write to `cacheDirectory`, then `expo-sharing` or the Storage Access Framework folder the user picks.
   - "Make it private" (default on) wraps the zip in a passphrase protected container: a password the user types (not the recovery phrase), scrypt, AES-GCM, extension `.betterishbackup`. Copy: "Pick a password for this file. Betterish can't reset it."
   - Progress and cancel. A 500 MB export must not run out of memory: stream per file.
   - After a successful export `exportState.lastAt` is set. The Settings row sub shows "Last export 6 days ago" or "Never exported" (real value).
2. **Restore.** "Restore from a file" picks a `.zip` or `.betterishbackup`, asks for the password if needed, validates `manifest.json` and schema versions (newer than the app is refused with "This file is from a newer Betterish. Update the app."), runs a dry run that shows counts per area ("42 habits, 310 notes, 18 photos"), then asks "Replace everything on this phone" or "Add to what's here" (merge by id with newer `updatedAt` winning). A local safety snapshot is made first and kept 7 days ("Undo restore" in Settings). Replace and merge both re-run migrations. P1 ships a JSON export of store data only (D28). P4 ships the zip with media, the private option and restore.
3. **"Last tested".** Removed. The "test restore" idea becomes a dry run action "Check this file" with a real result.
4. **Account deletion.** Settings > "Delete account and data".
   - Sequence: tap, explainer sheet ("This deletes your account, your cloud copy and everything on this phone. We can't undo it. Export first?" with buttons "Export first", "Delete", "Cancel"), biometric, Google re-auth, type `delete`, final button "Delete everything". In local mode there is no account, the row is called "Erase this phone" and skips Google.
   - Local steps in one function `eraseThisPhone()`: cancel all scheduled notifications and clear the ledger, `registry.resetAll()`, delete `documentDirectory/media` and caches, delete SQLite files, delete secure store keys (`lokin.dek.v1`, `lokin.refresh`, `lokin.deviceId`, db key), clear the widget snapshot, clear AsyncStorage `lokin.*`, call `Google signOut`, reset `settings` to `empty()` (name empty), and route to Login.
   - Server step first when signed in: `DELETE /me`. If the call fails (offline), do not wipe the phone, show "No connection. Deleting needs the internet so nothing is left in the cloud." The user may choose "Erase this phone only" which signs out and wipes, with a warning that the cloud copy stays until they delete it from the web page.
   - Web page `https://lokin.app/delete` (required by Google Play for apps with accounts) sends a deletion request with Google sign-in and runs the same endpoint.
   - Squad: the person disappears from friends' lists, location sharing stops at once.
5. **Permission rationale copy.** Shown before the system prompt, one card per permission, with exact words. Tone is plain and adult. Denial copy says what stops working and what still works. "Not now" never blocks the app.

| Permission | When asked | Title | Rationale | On denial |
| --- | --- | --- | --- | --- |
| Notifications (`POST_NOTIFICATIONS`) | Setup step, or first reminder created | Let Betterish ping you | Reminders, medicine and wishes need to show up on time. You choose which ones on Pings. | "Pings are off. Betterish can't remind you until you turn this on." Button "Open settings" |
| Exact alarms (`SCHEDULE_EXACT_ALARM`) | First wish, medicine or alarm | Make it sharp | Without this, a 12:00 am wish can land a few minutes late. | Banner on Today and Pings: "Midnight wishes and medicine may arrive late." Button "Turn on" |
| Battery (system list page) | Setup, and when a ping misses by over 5 minutes twice | Keep Betterish awake | Some phones stop apps in the background. Allow Betterish to run so reminders land on time. | Hint in Settings > Help only |
| Contacts (`READ_CONTACTS`) | Add person > "Import" | Pick people to import | Betterish reads names and birthdays on this phone. Nothing goes to the cloud unless you add the person. | "No contacts. Add people by hand." |
| Location (foreground) | First time the Map opens or "share location" is on | Show where you are | Used only while you share. Friends see your dot. Turn it off any time. | Map shows friends without you, "You're hidden" |
| Background location | Share window start (P2) | Keep sharing with the screen off | Needed to update your dot when Betterish is closed. It runs only during your share window and shows a notification while it does. | Sharing works only while the app is open |
| Usage Access | Screen time card | See your screen time | Android keeps app usage on the phone. Betterish reads totals per group. App names never leave the phone. | Empty state on Screen time |
| Health Connect (sleep, steps) | Glow > sleep card | Bring in sleep and steps | Betterish reads them from Health Connect on this phone. You can stop any time in Health Connect. | "Add sleep by hand" |
| Camera | Scan, wardrobe photo, vision board | Take a picture | Used for the photo you take. Nothing is saved until you keep it. | "Pick from photos instead" |
| Microphone (`RECORD_AUDIO`) | Manifest recording, notes audio, meditations | Record your voice | Recordings stay on this phone unless you turn on cloud files. | "Recording is off. You can still type." |
| Biometric | App lock toggle | Lock Betterish | Your fingerprint opens Betterish. It never leaves the phone. | Toggle stays off with "Set a screen lock first" |

   The manifest requests only permissions a shipped feature uses. `CAMERA`, `RECORD_AUDIO` and location are requested at runtime through the gates. `READ_MEDIA_*` is not declared, the system photo picker is used.
6. **FLAG_SECURE.** `src/lib/secure.ts` wraps `expo-screen-capture` (`preventScreenCaptureAsync`, `allowScreenCaptureAsync`) in `useSecureScreen(reason)`.
   - Always on for Passphrase, Vault, Vault document viewer, locked notes, Export and Restore, Delete account and Login's phrase entry.
   - Setting "Hide previews" (Settings, default on when app lock is on) sets FLAG_SECURE for the whole app, so the recents thumbnail is blank and screenshots are blocked everywhere. Off lets the user screenshot normal screens.
   - Emergency card stays visible in the lock screen flow if allowed (SCOPE edge case "Phone locked in an emergency"), so no FLAG_SECURE there.
   - Web: no op. A test uses a spy.
7. **Clipboard.** Passphrase copy sets text, schedules a clear in 60 seconds, and on Android 13 and above marks sensitive through a native shim. Copy for AI (recap) is not sensitive and stays.
8. **Backups and OS.** `android.allowBackup: false`, `fullBackupContent` excludes everything, `dataExtractionRules` blocks cloud and device transfer. This stops Auto Backup restoring a database without its Keystore keys. Cleartext traffic is off (`usesCleartextTraffic: false`). Exported activities are minimal.
9. **Privacy policy and store forms.** A policy page at `https://lokin.app/privacy` states: what is collected (Google account id, email, display name, encrypted records, attachment blobs, push token, crash reports, IP in server logs for 14 days), what is not (no ads, no analytics, no sale, no contact upload), who sees what (S4 item 5), retention (deleted within 60 minutes of account deletion, backups 35 days), contact email, children (not directed at children, kid profiles are the user's own content), and user rights (export, delete). Play Data safety answers match it and are tested by a checklist (S12).
10. **Third party data.** When a user adds another person (name, birthday, phone, location), they are warned once: "You are saving a friend's details. Only add what they'd be fine with." Shared location needs the friend's accept (Squad spec). Kid profiles show a short consent line on first add.
11. **Sensitive text in notifications.** Lock screen visibility: medicine and wish notifications use `visibility: PRIVATE` with a public version ("Medicine time", "A wish is ready") so names do not show on a locked screen, with a setting "Show details on lock screen" (default off).
12. **Input handling.** Deep link parameters are validated (ids must exist). `betterish://` handlers ignore unknown routes. WhatsApp links use `encodeURIComponent` (as `squad/logic.ts:100-101`). No `eval`, no WebView with remote content.
13. **Dependencies.** `npm audit --omit=dev` at `high` fails CI. Dependabot weekly. A license check lists third party licenses into Settings > About.
14. **Threat notes.** In scope: lost phone, shoulder surfing, screenshot, malicious app reading backups, server breach, curious operator, network attacker. Out of scope: rooted phone with the unlocked app, malware with accessibility control, a user who loses phone and phrase.

**Data model**

```ts
type ExportManifest = {
  app: 'Betterish'
  appVersion: string
  schema: Record<string, number>
  exportedAt: Ms
  timeZone: string
  counts: Record<string, number>
  encrypted: boolean
}

type ExportState = { lastAt: Ms | null, lastBytes: number | null, lastKind: 'zip' | 'betterishbackup' | null }
type RestoreSnapshot = { id: Id, createdAt: Ms, expiresAt: Ms, path: string }
```

**Dependencies**
- Packages: `expo-screen-capture`, `expo-file-system`, `expo-sharing`, `expo-document-picker` (installed), `fflate`, `expo-clipboard` (installed).
- S1 registry (snapshots), S4 crypto (backup container), S5 (`DELETE /me`), S7 (cancel all), every media owning feature.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Privacy-01 | P4 | unit | Stores with data and 3 media files | Export runs | Zip has `manifest.json`, one JSON per store, CSVs and `media/` with all 3 files |
| PLATFORM-Privacy-02 | P1 | unit | P1 JSON export (D28) | Parse the file | One key per registered store, `manifest.schema` per store, and no `local` field anywhere |
| PLATFORM-Privacy-03 | P4 | unit | Export with "Make it private" and a password | Decrypt with the password | Zip opens. Wrong password throws |
| PLATFORM-Privacy-04 | P1 | component | Never exported | Settings opens | Row sub is "Never exported" |
| PLATFORM-Privacy-05 | P1 | component | Export succeeded | Settings opens | Row sub is "Last export just now" |
| PLATFORM-Privacy-06 | P4 | unit | 500 MB of media | Export runs | Memory stays flat (streamed) and cancel stops it and removes the temp file |
| PLATFORM-Privacy-07 | P1 | component | Settings | User taps "Delete account and data" in local mode | Row reads "Erase this phone" and the sheet offers "Export first" |
| PLATFORM-Privacy-08 | P1 | unit | Data in 35 stores, scheduled notifications, media | `eraseThisPhone()` runs | All stores are `empty()`, no notification remains, media dir gone, secure store keys gone, and a later change does not restore old data |
| PLATFORM-Privacy-09 | P1 | unit | After erase | Settings state read | Name is empty, not "Raghhav" |
| PLATFORM-Privacy-10 | P1 | component | Passphrase screen mounted | Screen opens | `preventScreenCaptureAsync` is called and `allowScreenCaptureAsync` on leave |
| PLATFORM-Privacy-11 | P1 | component | Hide previews on | App starts | FLAG_SECURE is set app wide |
| PLATFORM-Privacy-12 | P1 | component | Setup permission card for Contacts | User taps the toggle | Rationale shows before the system prompt, with the exact title and text |
| PLATFORM-Privacy-13 | P1 | component | Contacts denied | Add person opens | "No contacts. Add people by hand." shows and manual form works |
| PLATFORM-Privacy-14 | P1 | unit | `app.json` | Permissions read | No `READ_MEDIA_*`, no permission without a shipped feature |
| PLATFORM-Privacy-15 | P1 | unit | `app.json` | Android block read | `allowBackup` false and cleartext off |
| PLATFORM-Privacy-16 | P1 | unit | Medicine notification | Content read | Public version has no medicine name and visibility is private |
| PLATFORM-Privacy-17 | P1 | unit | Phrase copied | 60 s pass | Clipboard cleared |
| PLATFORM-Privacy-18 | P2 | unit | Signed in, online | `eraseThisPhone()` with server delete | Server call first, then local wipe |
| PLATFORM-Privacy-19 | P2 | unit | Signed in, offline | User chooses delete | Nothing wipes and the offline message shows |
| PLATFORM-Privacy-20 | P2 | component | Delete flow | User skips typing `delete` | Final button stays disabled |
| PLATFORM-Privacy-21 | P2 | e2e (Maestro) | Signed in with data | Delete account end to end | App returns to Login and a re-sign-in finds an empty account |
| PLATFORM-Privacy-22 | P4 | unit | A valid export | Restore with replace | Stores equal the export and a safety snapshot exists |
| PLATFORM-Privacy-23 | P4 | unit | Export from a newer app | Restore | Refused with the "newer Betterish" message and no data changes |
| PLATFORM-Privacy-24 | P4 | unit | Export, restore with merge | Records exist on both sides | Newer `updatedAt` wins per id |
| PLATFORM-Privacy-25 | P4 | component | Restore dry run | File is picked | Counts per area show before anything applies |
| PLATFORM-Privacy-26 | P4 | e2e (Playwright) | Web build with sample data | Export then erase then restore (web file API) | Data returns, as proof of the round trip |
| PLATFORM-Privacy-27 | P2 | unit | Add a person | First time | The third party warning shows once |
| SEC-Screen-01 | P1 | unit | A screen uses `useSecureScreen('lock')` | Mounts, then unmounts | Capture is blocked while mounted and allowed again after |
| SEC-Screen-02 | P1 | unit | `on` is false, then true, then false | Hook rerenders | Blocks only while `on` is true |
| SEC-Screen-03 | P1 | unit | The native call rejects | Hook mounts | Nothing throws |
| SEC-Url-01 | P1 | unit | https, http, tel, mailto links | `safeUrl` runs | Returned as given |
| SEC-Url-02 | P1 | unit | javascript, intent, file, content, data, market, control characters, bare host | `safeUrl` runs | Null |
| SEC-Url-03 | P1 | unit | A typed phone number | `telUrl` runs | Digits and a leading plus only, null without digits |
| SEC-Import-01 | P4 | unit | A real export | `checkImport` runs | ok with the data of known stores |
| SEC-Import-02 | P4 | unit | Too big, not JSON, wrong shape | `checkImport` runs | Refused with a reason |
| SEC-Import-03 | P4 | unit | A store version above ours, and an unknown store | `checkImport` runs | `newer` refusal, unknown store dropped |
| SEC-Import-04 | P4 | unit | `__proto__` or `constructor` key at any depth | `checkImport` runs | `unsafe-key` and no prototype pollution |
| SEC-Export-01 | P1 | unit | Vault index entry with `plain` and `name` | Export builds | Neither is in the file |
| SEC-Export-02 | P1 | unit | Other stores | Export builds | Pass through, file name has only the date |
| SEC-Export-03 | P1 | unit | Live snapshot | Export builds | Snapshot is not changed |
| SEC-NoteLock-01 | P1 | unit | Unlocked note, app away longer than 30 s | App returns | Locked again |
| SEC-NoteLock-02 | P1 | unit | Unlocked note, short trip away | App returns | Still open |
| SEC-NoteLock-03 | P1 | unit | Unlocked note, clock set back while away | App returns | Locked again |
| SEC-Manifest-01 | P1 | unit | `app.json` | Android block read | Storage, overlay and write-contacts permissions are blocked |
| SEC-Manifest-02 | P1 | unit | `app.json` | Android block read | No permission is both asked and blocked, backup off |

---

### S10. Observability: crash reporting and logs without personal data

- Purpose: find crashes, slow screens and sync failures without ever collecting what the user wrote.

**Works today**
- Nothing. No crash reporter, no logger, no error boundary (grep for `Sentry`, `ErrorBoundary`, `console.error` finds none in `src`). Failures are swallowed with empty `catch {}` in many places (`squad/logic.ts:115`, `perms.ts:49-52`, `vault/store.ts:61`).

**Fake or broken today**
- A render error white screens the app and a thrown storage write vanishes.
- Swallowed catches hide real problems such as a notification that never scheduled (`squad/logic.ts:136` second attempt, `.catch(() => null)` in `MedAdd.tsx:38`).

**Spec for real behaviour**
1. **Crash reporting.** Sentry (`@sentry/react-native` with the Expo plugin), or self hosted GlitchTip using the same SDK if the product owner wants no third party (Q8). Settings:
   - `sendDefaultPii: false`, no IP capture (`sendDefaultPii` off and server side "Prevent storing IP" on).
   - `beforeSend` and `beforeBreadcrumb` scrubbers: drop all `console` and `ui.input` breadcrumbs, truncate or drop `extra`, delete `request.data`, replace URL paths with route templates, remove any string longer than 80 chars from event contexts, remove strings that look like emails, phone numbers, or Google ids.
   - User id is a random install id (`deviceId`), never the account id or email. Tags: app version, build number, Android API level, device model family, `mode` (local or google), `demo` flag, sync status.
   - Release health on. Sessions sampled at 100 percent. Performance traces at 5 percent, with route names as transaction names and no props.
   - Source maps and Hermes symbols uploaded by CI on each release build.
   - Off switch: Settings > "Share crash reports" (default on after the onboarding line "Crash reports help us fix bugs. They never include what you write." Q8 decides the default). Off means the SDK does not initialize.
2. **Error boundaries.** Expo Router `ErrorBoundary` export on the root layout and per tab group. UI: "Something broke. Your data is safe." Buttons "Try again" and "Send report" (only if reports are on). The boundary reports an error name and component stack, never props or store state.
3. **Global handlers.** `ErrorUtils.setGlobalHandler` and unhandled promise rejection tracking report once per unique fingerprint per 10 minutes.
4. **No silent catches.** A helper `swallow(code, fn)` in `src/lib/log.ts` replaces `catch {}`. It logs a debug line with an error code and reports to Sentry at `warning` level when the code is not in an allowlist of expected failures (web no op, user cancelled). ESLint `no-empty` fails on an empty catch.
5. **Logger.** `log.debug|info|warn|error(code, fields)` where `code` is from an enum (`SYNC_PUSH_FAIL`, `NOTIFY_SCHEDULE_FAIL`, `MIGRATE_FAIL` ...) and `fields` is a typed object of numbers, booleans and short enums. Free text is a type error. Logs write to a ring buffer of 500 lines and a rotating file (3 files of 256 KB) in `documentDirectory/logs`. Debug logs are off in release.
6. **Share logs.** Settings > About > "Share logs" scrubs again (drops anything that is not on the allowlist) and shares the file. Copy before sharing: "This file has no names or notes. It lists errors and times."
7. **What is never logged or reported.** Titles, notes, journal text, names, phone numbers, emails, addresses, coordinates, medicine names, document names, file names, URIs, passphrase, keys, tokens, record ids, notification text. A unit test feeds a fake event full of these and asserts they are gone.
8. **Server logs.** S5 item 11. The same rule. Route templates, status, time, hashed user id. Access logs keep IP for 14 days for abuse handling, then drop.
9. **Metrics that matter.** Crash free sessions, crash free users, ANR rate (Play Console vitals), cold start time, `sync.success_rate`, `sync.p95_ms`, `sync.stuck_count` (counts only), `migrate.fail`, `notify.reconcile_repair_count` (how many schedules had to be rebuilt, a sign of OEM kills).
10. **Alerts and gates.** Crash free sessions below 99.5 percent on a release pauses rollout (S12). New issue seen by 5 or more users in a day opens a GitHub issue through a Sentry integration.
11. **Performance.** Hermes sampling profiler on demand in dev. Release checks: no list over 50 rows without virtualization (screens that map arrays inside `ScrollView` are reviewed in P4), no store selector that returns a new object every render (`useShallow`), `reactCompiler` stays on (`app.json`, experiments).

**Data model**

```ts
type LogCode =
  | 'SYNC_PUSH_FAIL' | 'SYNC_PULL_FAIL' | 'SYNC_STUCK' | 'NOTIFY_SCHEDULE_FAIL'
  | 'NOTIFY_REPAIR' | 'MIGRATE_FAIL' | 'STORAGE_WRITE_FAIL' | 'AUTH_REFRESH_FAIL'
  | 'NATIVE_UNAVAILABLE' | 'UI_BOUNDARY' | 'UNKNOWN'

type LogFields = Record<string, number | boolean | `${LogEnum}`>
type LogLine = { t: Ms, level: 'debug' | 'info' | 'warn' | 'error', code: LogCode, f?: LogFields }
```

**Dependencies**
- Packages: `@sentry/react-native` and its Expo plugin (or the GlitchTip server), `expo-file-system`.
- S1 (hydration failure codes), S6, S7, S12 (symbol upload, release gate).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Obs-01 | P1 | component | A screen that throws on render | It mounts | Boundary shows "Something broke. Your data is safe." and tabs still work |
| PLATFORM-Obs-02 | P1 | unit | Event with email, phone, a note title, a URI and a 200 char string | `beforeSend` runs | None of them remain |
| PLATFORM-Obs-03 | P1 | unit | `console` and `ui.input` breadcrumbs | `beforeBreadcrumb` runs | Dropped |
| PLATFORM-Obs-04 | P1 | unit | Crash reports switched off | App starts | SDK is not initialized |
| PLATFORM-Obs-05 | P1 | unit | `log.warn` with a free text field | TypeScript compiles | Compile error (type test with `tsd` or `expectTypeOf`) |
| PLATFORM-Obs-06 | P1 | unit | 1000 log lines | Writes | Ring buffer holds 500 and the file rotation keeps 3 files |
| PLATFORM-Obs-07 | P1 | unit | ESLint on `src` | An empty `catch {}` exists | Lint fails |
| PLATFORM-Obs-08 | P1 | unit | `swallow('X', fn)` with fn throwing | It runs | Returns fallback, logs the code, reports unless allowlisted |
| PLATFORM-Obs-09 | P1 | unit | Share logs with injected PII in a field | Export file built | Scrubbed output has no PII |
| PLATFORM-Obs-10 | P1 | unit | User id on an event | Read | Equals `deviceId` and not the email or account id |
| PLATFORM-Obs-11 | P2 | unit | Server request with a body and bearer token | Log line read | Has route template, status, ms and no body or token |
| PLATFORM-Obs-12 | P2 | unit | Unhandled rejection twice with the same stack in 10 minutes | Handler runs | One report |
| PLATFORM-Obs-13 | P4 | e2e (Maestro) | Release build with a test crash button (debug only flag) | Crash fires | Report appears in Sentry with symbolicated stack and no PII (manual verify step in release checklist) |
| PLATFORM-Obs-14 | P4 | unit | CI release job | Source map upload step runs | Job fails if upload fails |

---

### S11. Testing strategy

- Purpose: every behaviour in the specs has a failing test first, and CI proves nothing regressed on web and on a real Android emulator.

**Works today**
- CI runs `tsc --noEmit`, `jest --ci --coverage` (`ci.yml:25-26`) and Playwright on the web export (`ci.yml:45`).
- Harness: `jest-expo` preset with `test/setup.ts` mocks, `renderScreen` in `test/render.tsx`, the Playwright `seed()` fixture and `app` fixture in `e2e/web/fixtures.ts`, one Maestro smoke flow.
- Several pure logic modules are already test friendly because they take `now` or plain data, for example `habits/streak.ts`, `cards/srs.ts`, `supplies/store.ts:36-57`.

**Fake or broken today**
- Two tests in total. No coverage threshold (`jest.config.js` sets 0). No lint step in CI (`package.json` has an `expo lint` script, `ci.yml` does not run it). The Playwright fixture writes `version: 1` and `signedIn: true` (`e2e/web/fixtures.ts`), which breaks once stores move to version 2 and `signedIn` is derived. P1-FOUNDATIONS F1 fixes the fixture.
- Many functions read the clock inside (`Date.now()` in `account/store.ts:27`, `new Date()` in `squad/logic.ts:20`), which blocks deterministic tests.
- `src/app` screens mix data, logic and layout (for example `brain.tsx:64-87`), so component tests would need the full stores.

**Spec for real behaviour**
1. **Layers.**

| Layer | Tool | What it covers | Where |
| --- | --- | --- | --- |
| Unit | `jest-expo` preset, `ts-jest` not needed | pure logic, selectors, stores, planners, crypto, sync engine, migrations | `src/**/__tests__/*.test.ts` |
| Component | `@testing-library/react-native` | screens with stores seeded to a known state, empty states, accessibility labels, 44 pt targets | `test/screens/*.test.tsx` and `src/features/**/__tests__/*.test.tsx` (never `src/app`, docs/TESTING.md) |
| Server | jest with Hono `app.request()` and `mongodb-memory-server` | endpoints, rate limits, auth, deletion | `server/src/**/__tests__` |
| e2e web | Playwright on `npx expo export -p web` served statically | web safe flows: onboarding, demo switch, stats propagation, export, erase | `e2e/web/*.spec.ts` |
| e2e native | Maestro flows on an Android emulator | permissions, notifications, lock, reboot, widget, sign in, two device sync | `e2e/maestro/*.yaml` |
| Static | `tsc`, ESLint (`expo lint`), `no-fixed-numbers`, `spec-coverage` | types, banned imports, fixed numbers, spec IDs | CI |

2. **Test setup.** `jest.config.js` uses `jest-expo`, `moduleNameMapper` for `@/` and `test/setup.ts` (exists, today it mocks AsyncStorage, haptics, notifications and the router). P1 extends it to install: the AsyncStorage mock, in memory `expo-secure-store`, `expo-crypto` backed by Node `crypto`, `expo-notifications` fake with an inspectable schedule, `expo-local-authentication` fake, `expo-router` mock with a `go` spy, `react-native-reanimated` mock. A fake clock (`src/lib/time.ts` plus `jest.useFakeTimers().setSystemTime`) is the only way tests set time. Every logic function takes `now` or reads `clock.now()`.
3. **Time zone matrix.** Date heavy suites run under `TZ=Asia/Kolkata`, `America/Los_Angeles` (DST), `Pacific/Auckland` (DST southern) and `UTC` as a jest project each. Cases: midnight rollover, DST spring forward and fall back, leap day 2028-02-29, week start Monday, year change.
4. **Locale cases.** Currency and numbers use `Intl` with `en-IN`, `en-US`, `de-DE` in format tests. Right to left and long German strings are checked by the "all text doubled" component test from SCOPE ("Done means") using a helper that doubles every string.
5. **Logic to test first** (`docs/SCOPE.md`, Logic to test first, plus `docs/REVIEW.md`): habit streaks with modes and rest days, manifest streak rule, sip caffeine bar, SRS intervals 1, 3, 7, 14, 30 days, lunar fast dates, supply refill pace, car due by km or date, notification planners, quiet hours, stats, sync engine, migrations.
6. **Property tests.** `fast-check` for sync convergence (S6), SRS monotonic intervals, date add and diff round trips, plural and format functions.
7. **Component test rules.** Each screen has: an empty state test (exact copy), a seeded test, and an accessibility test (every `Pressable` has a role and a label, height at least 44, checked through a helper that walks the tree with style flattening). Snapshot tests are banned except for tiny pure markup.
8. **Playwright.** Chromium, viewport 390 by 844, device scale 2. `page.clock` controls time. Each test starts with cleared storage. Flows are the web safe ones: first run is empty, demo on and off, add habit then tick then streak, stats propagate (Stats-20), add task and note, pings inbox in app event, export and erase and restore through the web file API, light and dark smoke with screenshots stored as artifacts (not pixel gates in P1). Web cannot do biometrics, notifications, secure store, Google sign-in or native modules, so those are Maestro.
9. **Maestro.** `e2e/maestro/` flows run on an API 34 x86_64 emulator in CI (`reactivecircus/android-emulator-runner`, KVM on `ubuntu-latest`). The test build is a release type build signed with a CI test keystore, built with `EXPO_PUBLIC_E2E=1`. That flag, stripped from store builds, enables a few hooks: a deep link `betterish://__e2e/clock?to=<iso>` to move the app clock, a fake Google token provider, and fixed biometric success (the lock logic still runs, only the OS prompt is replaced). Flows: first run and permissions, add medicine and see its notification, lock and unlock with PIN, reboot then alarms exist, widget add and tick (P3), screen time with Usage Access granted by adb, two emulator sync (P2). Each flow runs `adb` steps through `runScript` for `dumpsys alarm`, `pm grant`, `settings put`.
10. **Coverage targets** (enforced by `coverageThreshold` per path, ratchet up only):

| Path | Lines | Branches |
| --- | --- | --- |
| `src/lib/**` (store, stats, notify, crypto, sync, dates) | 90 | 85 |
| `src/features/**/{logic,selectors,srs,streak,store}.ts` | 90 | 80 |
| `src/features/**/schedule*.ts`, planners | 85 | 80 |
| `server/src/**` | 85 | 80 |
| `src/app/**` and `src/ui/**` | 60 | 50 |
| Whole repo | 75 | 70 |

   Phase gates: end of P1 whole repo 50 percent and `src/lib` 80. End of P2 server 85 and sync 90. End of P4 the table above.
11. **TDD workflow.**
    - Red: write the failing test from the acceptance table, named with its ID, for example `it('PLATFORM-Stats-02 counts done and planned habits', ...)`. Commit it as `test: PLATFORM-Stats-02` (it may be marked failing on a branch).
    - Green: smallest change that passes.
    - Refactor with tests green.
    - A PR that changes `src/lib`, `src/features/**/{logic,selectors,store}.ts` or `server/src` without touching a test file fails the `require-tests` CI check unless labeled `no-test-needed` with a reason.
    - `scripts/spec-coverage.mjs` reads `docs/specs/*.md`, extracts IDs from the tables, and lists IDs with no matching test name. P1 and P2 warn. From P4 it fails the build for phases already shipped.
    - Pre commit (lefthook): `tsc --noEmit` and `jest --findRelatedTests` on staged files, under 30 seconds.
12. **CI jobs and budgets.**

| Job | Trigger | Budget |
| --- | --- | --- |
| `check` (tsc, lint, no-fixed-numbers, spec-coverage) | every push and PR | 3 min |
| `unit` (jest, 4 TZ projects, coverage) | every push and PR | 5 min |
| `server` (jest with memory Mongo) | PRs that touch `server/**` and main | 4 min |
| `web-e2e` (export, Playwright) | PRs and main | 8 min |
| `android-e2e` (build, emulator, Maestro) | nightly, tags, and PRs labeled `e2e` | 25 min |

13. **Flakes.** A test that fails then passes on retry is quarantined within 2 days (tagged, tracked in an issue) and may not block more than 3 days. Retries: Playwright 1, Maestro 1, jest 0.
14. **Mutation testing.** `stryker` on `habits/streak.ts`, `cards/srs.ts` and sync LWW once a quarter, as a review aid, not a gate.
15. **Data for tests.** `src/test/factories.ts` builds records with `makeHabit`, `makePerson` etc. and `seed()` from each store is the shared "realistic" fixture. Fixtures never contain real names.

**Data model**

```ts
type TestClock = { now(): Ms, set(ms: Ms): void, advance(ms: Ms): void }
type SpecTest = { id: `PLATFORM-${string}-${number}`, file: string, passes: boolean }
```

**Dependencies**
- Packages (dev): `jest`, `jest-expo`, `@testing-library/react-native`, `@types/jest`, `fast-check`, `@playwright/test`, `serve`, `lefthook`, `stryker` (optional). Maestro CLI in CI. `mongodb-memory-server` for the server.
- S1 clock and registry, S2 `now` injection, S12 CI structure.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Test-01 | P1 | unit | Fresh clone | `npm test` runs | Jest executes with zero config errors and at least the Store and Stats suites |
| PLATFORM-Test-02 | P1 | unit | CI | Push | `check` and `unit` jobs run and a failing test fails the push |
| PLATFORM-Test-03 | P1 | unit | `TZ` set to each of 4 zones | Date suite runs | Passes in all 4 |
| PLATFORM-Test-04 | P1 | unit | A test sets the fake clock | Code under test reads time | Uses the fake time everywhere (no direct `Date.now()` in `src/lib`, lint rule) |
| PLATFORM-Test-05 | P1 | unit | PR touching `src/lib` without a test | CI runs `require-tests` | Fails |
| PLATFORM-Test-06 | P1 | unit | `docs/specs/PLATFORM.md` | `spec-coverage` runs | Lists every ID without a test and exits 0 in warn mode |
| PLATFORM-Test-07 | P1 | component | Helper `expectTouchTargets` | Run on Today | Fails if any pressable is under 44 pt |
| PLATFORM-Test-08 | P1 | component | Doubled text helper | Run on a screen with long names | No text truncates (`numberOfLines` absent on name fields) |
| PLATFORM-Test-09 | P1 | e2e (Playwright) | `web-e2e` job | Runs | Fresh start, demo on and off, and habit tick flows pass |
| PLATFORM-Test-10 | P1 | unit | Coverage thresholds set at P1 level | Coverage drops under | CI fails |
| PLATFORM-Test-11 | P1 | e2e (Maestro) | `android-e2e` nightly | Runs first run flow on API 34 | Passes and uploads video on failure |
| PLATFORM-Test-12 | P2 | unit | Server package | `npm test` runs | Api suite runs against memory Mongo |
| PLATFORM-Test-13 | P2 | unit | Sync property test | 200 random runs | Converges every time |
| PLATFORM-Test-14 | P4 | unit | `spec-coverage` strict | A shipped phase ID lacks a test | Build fails |
| PLATFORM-Test-15 | P4 | unit | Coverage table | Run full suite | Meets every threshold in item 10 |

---

### S12. Release: CI, signing, versioning, Play internal track

- Purpose: a signed, versioned, reproducible build reaches testers through Google Play, with a gate that stops a bad build.

**Works today**
- GitHub Actions `check` job: Node 22, `npm ci`, `tsc --noEmit`, `jest --ci --coverage` (`ci.yml:15-26`). Job `e2e-web` builds the web export and runs Playwright (`ci.yml:33-45`).
- `apk` job when the commit message contains `apk`: JDK 17, `expo prebuild --platform android`, `./gradlew assembleRelease`, upload artifact, prerelease on GitHub (`ci.yml:52-80`). It runs after `check` and `e2e-web` pass (`ci.yml:53`).
- `app.json` has package `app.lokin`, version `1.0.0`, adaptive icon, splash, permissions, `reactCompiler` (`app.json:1-49`).

**Fake or broken today**
- Prebuild runs in CI each time and nothing signs the release. With Expo's default template the `release` build type uses the debug keystore, so the APK is debug signed (absurd item 31). Confirm in `android/app/build.gradle` after prebuild.
- No `versionCode`, version fixed at `1.0.0` (`app.json:5`).
- The keyword `apk` in any commit message ships a release (absurd item 33). The keyword is also the only way to get a build, so every release is a prerelease with no notes.
- Tests do run before the APK job, but there is no AAB. No Play upload. No store listing, privacy policy or data safety. No R8 or shrinking settings. No release notes.
- No `eas.json`. The repo builds with Gradle on GitHub runners (free), so EAS Build is not in use.

**Spec for real behaviour**
1. **Workflows.** Split `ci.yml` into:
   - `ci.yml` (push and PR): `check`, `unit`, `web-e2e`, `server` (when relevant).
   - `build-apk.yml` (manual `workflow_dispatch` and commit keyword `apk` on main, as `CLAUDE.md` says): a sideload build for testers, signed with the same upload key, attached as a prerelease. The keyword rule stays because the owner wants it, but it only does a debug-channel build, never a store upload.
   - `release.yml` (tag `v*.*.*`): runs the whole test suite, builds the AAB and the APK, signs, uploads source maps, creates a GitHub release with notes, uploads the AAB to Play internal.
   - `android-e2e.yml` (nightly and label): Maestro on the emulator.
   - `server.yml` (tag `server-v*`): tests, build, deploy.
2. **Signing.** Create a real upload keystore once (`keytool`, RSA 4096 or EC, 25 year validity, alias `betterish-upload`).
   - Store it in a password manager and one offline copy. Store the base64 in GitHub secrets `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Never commit it. The workflow decodes it to `$RUNNER_TEMP`.
   - A config plugin `plugins/withReleaseSigning.js` edits the generated `build.gradle` so `release` uses `signingConfigs.release` read from env vars, and fails the build when they are missing on a tag build. A script step runs `apksigner verify --print-certs` and fails if the certificate subject is `Android Debug`.
   - Enable Play App Signing. Google holds the app signing key and the keystore here is the upload key, which can be reset through Play if lost.
   - Add the SHA-1 of the upload key and of Play's app signing key to the Google OAuth Android client (S3).
3. **Versioning.**
   - `version` (user facing) comes from the git tag `v1.2.3`. A script `scripts/version.mjs` writes it to `app.json` in CI only (the repo copy is the last release).
   - `android.versionCode` = `GITHUB_RUN_NUMBER + 1000` at release, monotonic across tags. Local builds use 1.
   - Conventional commits (`feat:`, `fix:`) feed a generated changelog and release notes. Server versions use `server-v` tags and an `X-Betterish-Server` header, and the API has `/v1`. A client sends `appVersion` and the server may answer `426 upgrade_required` with a message if the app is below a minimum version.
4. **Build config.** `expo-build-properties`: `minSdkVersion` per S8, `targetSdkVersion` per Play, `enableProguardInReleaseBuilds: true`, `enableShrinkResourcesInReleaseBuilds: true`, `android.allowBackup false` (S9), `usesCleartextTraffic false`. Hermes on. R8 keep rules for native modules are tested by the Maestro smoke flow on the release build. `new architecture` stays as the SDK default.
5. **Reproducibility and supply chain.** Node 22 pinned (`.nvmrc`), lockfile required (`npm ci`), JDK 17 pinned, Gradle wrapper pinned and verified, actions pinned to SHAs, Dependabot weekly, `npm audit --omit=dev` at high, `expo-doctor` in CI. Build outputs have a SHA-256 in the release notes.
6. **Play listing and forms** (a checklist file `docs/release/play-checklist.md`, not part of this spec to write): app name, short and long description, screenshots (light and dark), feature graphic, category, content rating questionnaire, target audience (adults, not for children), privacy policy URL, Data safety form that matches S9 item 9, account deletion URL (`https://lokin.app/delete`), permission declarations (exact alarm if prompted, background location with a video, Health Connect, Usage Access/`PACKAGE_USAGE_STATS`, foreground service type location), Photo and video permissions not declared, and OAuth consent screen verified.
7. **Tracks and promotion.**
   - Internal testing (up to 100 testers, no review wait): every `v*` tag, uploaded by `r0adkll/upload-google-play` with a service account JSON in secrets. The first upload for a new app is manual in Play Console.
   - Closed testing: promoted by hand from internal when the internal checklist passes. A new personal developer account may need 12 testers opted in for 14 continuous days before it can apply for production, so start closed testing early (check the rule on the date).
   - Production: staged rollout 5 percent, 20 percent, 50 percent, 100 percent, each held 24 hours and each gated by the crash gate (item 8).
8. **Release gates.** A build is promoted only when: all CI jobs green on the tag, Maestro nightly green on that commit, the manual device checklist signed (Pixel current, Pixel older, Samsung, Xiaomi: install, first run, notification at 2 minutes, exact alarm banner, reboot, lock, export, erase), crash free sessions at or above 99.5 percent and ANR below 0.47 percent in Play vitals for the previous step, and no open `release-blocker` issue.
9. **Rollback.** Halt the staged rollout in Play. Ship a hotfix with a higher `versionCode` (Play cannot downgrade). Server changes are backward compatible for 2 app versions, so an app rollback never meets a breaking API. Migrations (S1) never delete data, so a forward fix repairs a bad migration from `.bak`.
10. **Over the air updates.** Not in P1 to P4. `expo-updates` would let a JS only fix skip the store, but it adds a second release channel and policy review. Decision in Q9.
11. **Release notes.** Each tag gets human notes (what changed, known issues) and a "What's new" for Play of 500 characters, written in the app's voice.
12. **Secrets hygiene.** Secrets never print in logs. Secret scanning is on. The service account has only the Play release role. The keystore password is not the same as any other.

**Data model**

```ts
type BuildInfo = {
  version: string // '1.4.0'
  versionCode: number
  gitSha: string
  builtAt: Ms
  channel: 'dev' | 'sideload' | 'internal' | 'closed' | 'production'
  e2e: boolean
}
```
`BuildInfo` shows in Settings > About ("Betterish 1.4.0 (1042)") and in crash tags.

**Dependencies**
- GitHub Actions, JDK 17, Android SDK, Play Console and a service account, Google Cloud OAuth, S9 policy pages, S10 symbol upload, S11 jobs.
- Config plugin `withReleaseSigning`, `expo-build-properties`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PLATFORM-Release-01 | P4 | unit | Tag build without keystore secrets | `release.yml` runs | Fails before building |
| PLATFORM-Release-02 | P4 | unit | A built APK | `apksigner verify --print-certs` runs | Subject is not `Android Debug` and matches the upload cert SHA-256 |
| PLATFORM-Release-03 | P4 | unit | Tag `v1.4.0` and run number 42 | `version.mjs` runs | `version` 1.4.0 and `versionCode` 1042 |
| PLATFORM-Release-04 | P4 | unit | Two tags in order | `versionCode` compared | Strictly increasing |
| PLATFORM-Release-05 | P4 | unit | A commit message with `apk` but no tag | CI runs | Sideload APK only, no Play upload |
| PLATFORM-Release-06 | P4 | unit | A tag | CI runs | Unit, web e2e and server jobs ran and passed before build |
| PLATFORM-Release-07 | P4 | unit | Built AAB | Inspect manifest | `allowBackup` false, no `READ_MEDIA_*`, cleartext off, package `app.lokin` |
| PLATFORM-Release-08 | P4 | e2e (Maestro) | Release build on emulator | First run flow | Passes with R8 on (no missing class crash) |
| PLATFORM-Release-09 | P4 | unit | Release job | Source map upload fails | Job fails |
| PLATFORM-Release-10 | P4 | unit | App version below the minimum on the server | Any API call | 426 `upgrade_required` and the app shows "Update Betterish to keep syncing." |
| PLATFORM-Release-11 | P4 | unit | Tag build | AAB uploaded | Appears on the internal track in Play (manual verify step, then service account upload logs OK) |
| PLATFORM-Release-12 | P4 | unit | Release checklist file | CI reads it | Every item has a signer and date before promote (a script checks the issue template) |
| PLATFORM-Release-13 | P4 | component | Settings > About | Opens | Shows version and build number from `BuildInfo` |

## Cross-feature contracts

What Platform gives to other groups, and what it reads from them. Items marked "today" are places where one screen shows a number owned by another feature.

**Platform provides**
- `persisted(name, spec)`, `registry`, `BaseRecord`, `newId()`, `touch()`, `remove()` (S1). Every feature spec adds its own `empty()` and `seed()`.
- `useStat(name, arg?)` and `stat()` (S2). Features expose selectors, they never import another feature's store.
- `src/lib/time.ts`, `clock.ts`, `format.ts` (S1, S2, P4 merge).
- `registerPlanner(feature, fn)` and `PingKind` (S7). Features stop calling `scheduleDaily`, `scheduleOn` and `scheduleNotificationAsync`.
- `useSecureScreen(reason)` (S9), `requirePermission(name)` gates (S8, S9).
- `log`, `swallow` (S10).
- `src/lib/native/*` interfaces (S8).
- `sync` collection registration through the store spec (S6), and `attach(record, file)` for media (S6 item 13).
- `eraseThisPhone()`, `exportAll()`, `restore()` (S9).

**Platform reads from every feature**
- Store snapshots (read only) for stats, export and sync.
- Planners for notifications.
- `seed()` and `empty()` for the demo switch.

**Today, a screen shows a number owned by another feature**
- Brain shows screen time (`brain.tsx:67`), zen, manifest and skills (`:79-81`).
- Sips shows supplies "1 low" (`Sips.tsx:128`).
- Settings shows alarms (`:83`), pings (`:45`), kids (`:71`), sync (`:79`), export (`:88`).
- Main shows notes, tasks and reminders counts (`index.tsx:60,71,72`).
- Stash shows vault expiries and trips (`stash.tsx:30-46`).
- Widget shows habits, water and birthdays (`Widget.tsx:19-25`).
- Recap shows habits, sleep, water, calls, car, books, vault (`recap/store.ts:11-24`), all invented.
- Glow shows the next salon visit (`glow.tsx:86`).
- Squad's map and Calendar reminders both ride the `squad` ping kind (`calendar/remind.ts:8`).

**Contracts other groups owe Platform**
- Each feature writes append only data as event records (S6 item 6): Habits, Water, Medicine, Sips, Cards.
- Each feature moves media through `attach()` and keeps no picker cache path (S6 item 13).
- Each feature exposes its planner, selectors, seed and empty, and its migration steps.
- Notes rename `deletedAt` to `binnedAt` (S1 item 7).
- Squad owns invites, shared records and location message formats. Platform provides keys, `seal` and endpoints.

## Phase plan

Each task is under a day for one engineer. The tests are the IDs in the tables above.

**P1 Make it real**

1. Add jest, jest-expo, RNTL, mocks, fake clock, CI `unit` job. Passes: Test-01, Test-02, Test-04.
2. Add the TZ project matrix. Passes: Test-03.
3. `src/lib/time.ts`, `ids.ts`, and `dates.ts` (single `dayKey`, `fromDay`, `addDays`, `diffDays`) with the TZ, DST and leap tests. Passes: Stats-11, Stats-12, Stats-13, Store-15, Store-16.
4. New `persisted(name, spec)` with data and actions split, `empty`, `seed`, versions, backup and deep merge. Passes: Store-08 to Store-12.
5. Registry and `resetAll`, `seedAll`, `snapshotAll`, plus the registry coverage test. Passes: Store-01, Store-02, Store-19.
6. Convert stores in groups of five to `empty()` and `seed()` with relative dates (7 tasks, one per group of stores owned by other specs). Passes: Store-01, Store-03.
7. `settings.demo`, the "Try with sample data" button, the disabled state and clear dialog, the chip. Passes: Store-04, Store-05, Store-07.
8. Hydration gate and first run e2e. Passes: Store-06, Test-09.
9. Record base type helpers and notes `binnedAt` migration. Passes: Store-13, Store-14.
10. Storage adapter with debounce and write error toast. Passes: Store-17, Store-18.
11. `stats.ts` skeleton, `useStat`, day rollover timer, `format.ts` plural. Passes: Stats-01, Stats-09, Stats-10, Stats-15, Stats-16.
12. Move habits, tasks, notes, alarms, pings, inbox counts into `STATS` and swap the screens. Passes: Stats-02, Stats-03, Stats-07, Stats-18.
13. Move zen, manifest, grow, screen time, supplies, words, sips counts and remove the hardcoded numbers. Passes: Stats-04, Stats-05, Stats-06, Stats-08.
14. `no-fixed-numbers` script, import boundary lint, benchmark. Passes: Stats-14, Stats-17, Stats-19, Stats-20.
15. Auth P1: `mode`, derived signed in, fingerprint fix, deep link guard. Passes: Auth-01 to Auth-04.
16. Gate rewrite: fail closed, PIN fallback, grace, lockout, no mount of data under the cover. Passes: Auth-05 to Auth-10, Auth-11.
17. `useSecureScreen` and Hide previews, `allowBackup false`, cleartext off. Passes: Privacy-10, Privacy-11, Privacy-14, Privacy-15.
18. Notification scheduler: ledger, planner registry, reconcile, channels. Passes: Notify-01 to Notify-06, Notify-16.
19. Quiet hours in minutes, rolling windows, bypass kinds, digest. Passes: Notify-07 to Notify-11.
20. Exact alarm checks and banner, Setup reads real permission state. Passes: Notify-12 to Notify-15.
21. Port planners: Manifest, Medicine, Alarms, Squad wish, Calendar, Vault, Supplies, Gadgets, Car, Home, Recap, Words, Reading, Goals. One task per two features. Passes: Notify-17, Notify-27, Notify-28.
22. Inbox from the ledger, `at` timestamps, empty state. Passes: Notify-18 to Notify-20, Notify-30.
23. Tap routing with params and cold start. Passes: Notify-21, Notify-22.
24. Time zone behavior and medicine prompt. Passes: Notify-23 to Notify-26.
25. Maestro: notification at 2 minutes, reboot, denial. Passes: Notify-31 to Notify-33, Test-11.
26. Playwright web flows. Passes: Notify-34.
27. Export everything as JSON without media (D28), Settings row, real "last export". Passes: Privacy-02, Privacy-04, Privacy-05, START-Settings-23. The zip with media, CSV and the private option move to P4 (Privacy-01, 03, 06, 26).
28. `eraseThisPhone()` and the local delete flow copy. Passes: Privacy-07 to Privacy-09.
29. Permission rationale cards with the exact copy, denial fallbacks. Passes: Privacy-12, Privacy-13, Privacy-16.
30. Passphrase clipboard clear. Passes: Privacy-17.
31. Error boundary, `swallow`, logger, scrubber, Sentry init, crash toggle. Passes: Obs-01 to Obs-10.
32. Honest copy sweep: remove Login encryption line, "Sample photos", fake Sync and export rows until real. Passes: component tests per row in the owning specs and Store-06.
33. Remove unused `expo-sqlite` plugin or keep for P2 (decision Q10). Passes: none (cleanup).
34. Lock the coverage thresholds at the P1 level. Passes: Test-10, Test-05 to Test-08.

**P2 Accounts and squad**

1. Server scaffold, `/healthz`, shared types package, CI `server` job. Passes: Api-01, Test-12.
2. Google client IDs, `POST /auth/google`, sessions, refresh rotation. Passes: Api-02 to Api-06, Auth-12 to Auth-15.
3. Rate limiter and validation. Passes: Api-07 to Api-09.
4. Crypto module with vectors and the KDF spike on a real device. Passes: Crypto-01 to Crypto-07, Crypto-17.
5. `keyBlob` endpoints, key creation on first sync, phrase 12 words, quiz, biometric gate, rewrap. Passes: Auth-19 to Auth-22, Auth-27, Api-11, Crypto-12.
6. New phone restore with phrase entry and backoff. Passes: Auth-23, Auth-24, Crypto-10.
7. Google sign-in in the app, errors, profile fill. Passes: Auth-26.
8. Sign out, wipe, different user dialog, devices list. Passes: Auth-16 to Auth-18, Auth-25.
9. Event record migrations for habits, water, medicine, sips, cards. Passes: Sync-01 to Sync-03.
10. Outbox, sync engine pull and push, cursor, batching. Passes: Sync-04 to Sync-07, Api-20.
11. Conflict rules, skew, history. Passes: Sync-08 to Sync-11.
12. Deletes, tombstones, `cursor_expired`, undo. Passes: Sync-12 to Sync-14, Sync-30.
13. Backoff, refresh retry, stuck records, quarantine. Passes: Sync-15 to Sync-18, Crypto-14.
14. Status states on Settings and the avatar dot. Passes: Sync-19 to Sync-21, Sync-23.
15. Property test and two emulator Maestro run. Passes: Sync-22, Sync-29, Api-21.
16. SQLite plus SQLCipher storage adapter swap. Passes: Store-20, Crypto-16.
17. Account deletion server and app flow, web deletion page. Passes: Api-13, Api-14, Privacy-18 to Privacy-21.
18. Privacy policy page and Settings > Privacy list. Passes: Crypto-18, Api-15, Api-19, Obs-11.
19. Attachments: media dir copy rule, presign and commit, encrypted upload, lazy download (behind Q1). Passes: Sync-24 to Sync-28, Api-17, Api-18, Crypto-08.
20. Shared pair keys (`pairKey`, `sealFor`, `openFrom`, D38) and X25519 key storage for Squad. Passes: Crypto-09.
21. Person `tz` wish trigger and third party warning. Passes: Notify-29, Privacy-27.
22. Server export endpoint and rate limits. Passes: Api-10, Api-12, Api-16.
23. Unhandled rejection dedupe. Passes: Obs-12.

**P3 Phone data**

1. Native wrapper interfaces, fakes, web stubs, `NativeResult`. Passes: Native-01, Native-02.
2. Dev client build and `expo-build-properties` levels. Passes: Native-18.
3. `betterish-usage` Kotlin module, group mapping, Usage Access screen wiring. Passes: Native-03 to Native-05, Native-15.
4. Health Connect module, sleep merge, manual fallback. Passes: Native-06, Native-07.
5. `expo-contacts` import and birthdays. Passes: Native-08, Native-09.
6. `expo-speech` read aloud with voice check. Passes: Native-10.
7. `betterish-mlkit` module: scan, OCR, background removal. Passes: Native-11, Native-12, Native-17.
8. Widget snapshot writer, widget actions file, `react-native-android-widget`. Passes: Native-13, Native-14, Native-16.
9. `expo-print` PDF export for Wardrobe and `expo-sharing`. Passes: owned by Stash spec, Platform provides the share wrapper.
10. Size and startup trend job. Passes: Native-19.
11. Add recap inputs for sleep and screen time to `RecapStats`. Passes: Stats tests extended in the Recap spec.

**P4 Quality**

1. Merge the six date helper copies into `src/lib/time.ts`, delete the others, update imports. Passes: Stats-11 to Stats-13 stay green.
2. Merge haptic copies and image picker copies into `src/lib/haptics.ts` and `src/lib/media.ts`. Passes: Sync-28.
3. Split ping kinds in the data model and group them on Pings. Passes: Notify-17 stays green.
4. Notification actions "Taken" and "Snooze" with `expo-task-manager`. Passes: Notify-35.
5. Export zip with media and CSV, private option, restore, dry run, safety snapshot. Passes: Privacy-01, Privacy-03, Privacy-06, Privacy-22 to Privacy-26.
6. Release workflows split, version script, keystore plugin, `apksigner` check. Passes: Release-01 to Release-07.
7. R8 and shrink, smoke on release build. Passes: Release-08.
8. Source map upload, Play upload, min version 426, About screen. Passes: Release-09 to Release-13, Obs-13, Obs-14.
9. Strict `spec-coverage`, coverage thresholds at final levels. Passes: Test-14, Test-15.
10. Accessibility and performance sweep driven by the component helpers (touch targets, labels, long lists). Passes: Test-07, Test-08 extended.
11. Mutation testing pass on streak, SRS and LWW. Passes: none (review aid).

## Open questions

1. **Q1. Do photos, audio and files sync?** SCOPE says they stay on the phone and the free database is 512 MB. Spec S6 item 13 builds encrypted object storage sync. Decide yes, no, or later, and the per user cap (default 200 MB).
2. **Q2. Encrypt photos at rest on the phone (S4 item 7)?** It costs speed and complexity. Alternative: rely on Android file encryption and the app lock.
3. **Q3. Passphrase quiz.** It adds a step the artboard lacks, and 12 words replace 8. Approve the artboard change.
4. **Q4. Where does the API run?** Vercel Hobby is non-commercial. Default in this spec is Fly.io or Railway with Atlas M10 at release. Confirm budget.
5. **Q5. Finer ping rows.** The data model has 20 kinds and the Pings artboard has 10 rows. Keep 10 rows with grouped kinds, or add rows (needs artboard).
6. **Q6. `SCHEDULE_EXACT_ALARM` or `USE_EXACT_ALARM`.** The second needs Play approval as an alarm or calendar app and skips the user switch. Wake-up calls make Betterish arguably an alarm app. Which route?
7. **Q7. OEM battery help.** Include the dontkillmyapp link in Settings > Help, or keep a single hint?
8. **Q8. Crash reports.** Sentry cloud or self hosted GlitchTip, and on or off by default.
9. **Q9. Over the air JS updates.** Adopt `expo-updates` after P4 for faster fixes, or ship only through Play.
10. **Q10. SQLite in P1?** Keep `expo-sqlite` and the plugin for P2, or remove now to cut the dependency.
11. **Q11. Demo session data.** When demo is on and the user adds their own entries, is clearing sample data allowed to delete them (this spec), or must the app tag and keep them.
12. **Q12. Local mode after P2.** Keep "Start on this phone" forever, or require Google once Squad ships.
