# Betterish specs

Index, decisions, Phase 1 build order and definition of done. Reviewed 10 Dec 2026 against build `apk-141bb7b`. Read this file first, then `P1-FOUNDATIONS.md`, then your group's spec. Open product questions, each with a default, are in `QUESTIONS.md`.

## Precedence

1. The artboards (`design/screens/*.dc.html`) win on layout and copy (CLAUDE.md).
2. `P1-FOUNDATIONS.md` wins on every shared API, type and file path.
3. The decisions below win over any group spec.
4. Group specs win on their own screens.

A group spec that still disagrees with 2 or 3 is a bug in the spec. Follow 2 or 3 and fix the spec in the same PR.

## Index

| Spec | Test prefix | Covers | Screens | Tests | P1 | P2 | P3 | P4 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `P1-FOUNDATIONS.md` | `FOUND` | Shared `src/lib` and `src/ui` code built before the groups, plus the screen conformance suite | 0 | 183 | 183 | 0 | 0 | 0 |
| `PLATFORM.md` | `PLATFORM` | Stores, stats, auth, crypto, backend, sync, notifications, native modules, privacy, observability, testing, release | 0 (12 systems) | 259 | 118 | 96 | 19 | 26 |
| `start.md` | `START` | Login, Setup, Passphrase, First, Settings, Pings, Inbox, QuickAdd, Widget, shell, onboarding, demo | 9 | 236 | 209 | 16 | 7 | 4 |
| `today.md` | `TODAY` | Main, Streak, Celebrate, Brief, Modes, Routine, Habit, HabitAdd, Todo, TodoEdit, Tasks, RemindEdit, Alarms, AlarmEdit | 14 | 293 | 275 | 1 | 4 | 13 |
| `squad-notes-calendar.md` | `SQUAD` | People, Person, PersonAdd, Kids, Midnight, Map, Notes, NoteList, NoteEdit, NoteDraw, Calendar, EventAdd, Fast | 13 | 330 | 264 | 60 | 6 | 0 |
| `glow.md` | `GLOW` | Health, Water, GymPlan, GymDay, Exercise, ExercisePick, GymPlanEdit, Sips, SipAdd, Salon, SalonVisit, SalonAdd, Medicine, MedAdd, Sick, Body, Emergency | 17 | 363 | 313 | 14 | 22 | 14 |
| `brain-learn.md` | `LEARN` | Cards, CardAdd, Words, WordCheck, Dictionary, Journal, Mood, Goals, GoalAdd, Reading, ScreenTime, RecapPing, Report | 13 | 300 | 267 | 2 | 30 | 1 |
| `brain-grow.md` | `GROW` | Grow, Manifest, ManifestPing, ManifestSession, ManifestAdd, VisionBoard, Meditate, MeditatePlay, MeditateAdd | 9 | 229 | 214 | 0 | 3 | 12 |
| `stash-drip.md` | `DRIP` | Things, Wardrobe, ClothPhotos, ClothAdd, ClothItem, Outfit, FitAdd, Lists, ListAdd, Packing, Vault, DocAdd | 12 | 306 | 269 | 4 | 29 | 4 |
| `stash-home.md` | `STASH` | Gadgets, GadgetItem, GadgetAdd, Supplies, SupplyItem, SupplyAdd, Home, HomeAdd, CarCheck, CarPart, CarLogAdd | 11 | 215 | 211 | 0 | 2 | 2 |
| Total | | | 98 | 2,714 | 2,323 | 193 | 122 | 76 |

Counts are rows in the acceptance tables as of this review. Test levels were normalised to D3 in every spec.

## Decisions

One line each. The ID is how specs refer to them.

- **D1 Foundations first.** The lead engineer builds everything in `P1-FOUNDATIONS.md` before any group starts P1 work. Groups never edit `src/lib`, `src/ui`, `src/theme` or `src/app/_layout.tsx` (CLAUDE.md). They request changes from the lead.
- **D2 Test IDs.** `<GROUP>-<Screen>-NN`, group in UPPERCASE: `FOUND`, `PLATFORM`, `START`, `TODAY`, `SQUAD`, `GLOW`, `LEARN`, `GROW`, `DRIP`, `STASH`. The old prefixes `SNC`, `brain-learn`, `brain-grow`, `stash-drip` and `STASH-HOME` are renamed in the specs. Regex: `^(FOUND|PLATFORM|START|TODAY|SQUAD|GLOW|LEARN|GROW|DRIP|STASH)-[A-Za-z]+-\d{2}$`.
- **D3 Test levels and places.** Levels are `unit`, `component`, `server` (Hono `app.request()` against memory Mongo, P2), `e2e (Playwright)`, `e2e (Maestro)` (variants: two emulators, `adb` via `runScript`) and `manual` (release checklist only). Files go where `docs/TESTING.md` says. Never in `src/app`. Maestro flows live in `e2e/maestro/`.
- **D4 Record shape.** Every record is `BaseRecord`: `id`, `createdAt`, `updatedAt`, `deletedAt: Ms | null`. REVIEW's `deleted: boolean` is replaced. Deletes are soft. The notes bin becomes `binnedAt`.
- **D5 IDs.** `newId()` returns a UUID v4 from `expo-crypto` `randomUUID()`. `uid()` is removed. Seed ids read `seed:<store>:<slug>`.
- **D6 Stores and migrations.** `persisted(name, spec)` with `version`, `empty`, `seed`, `migrations`, `local`, `actions`. Every converted store is version 2. The v1 to v2 migration keeps all user data and drops a v1 seed record only when its id matches and its content is unchanged.
- **D7 Demo switch.** First run is empty. `settings.demo` turns on only while no store holds user data, from Login or Settings. Turning it off wipes every store, keeps name and onboarding, and lands on an empty Today. Seeds are the artboard samples, word for word, with dates relative to `now`. The "Sample data" chip shows in Settings only. The notify engine schedules nothing while demo is on.
- **D8 Time.** One module `src/lib/time.ts`. Instants are epoch ms (`Ms`). Days are local `Day` strings `YYYY-MM-DD`. Times of day are `Min`, minutes after local midnight. No `'10:00 pm'` or `'21:30'` strings in any store. Weekday index 0 is Monday.
- **D9 Format and money.** One module `src/lib/format.ts`. Money is `{ minor, currency }` with ISO 4217 codes, formatted with `Intl`. Distances are `km` or `mi` per vehicle. Copy stays English. Dates, numbers and currency follow the device locale.
- **D10 Stats.** One registry in `src/lib/stats.ts`. Ids are `<feature>.<name>`. Selectors live in `src/features/<f>/selectors.ts`. Screens read numbers with `useStat(id, arg)`. No data returns `null`, never 0. A feature never imports another feature's store. The canonical id list is F5.
- **D11 Notifications.** One engine in `src/lib/notify/`. Features register pure planners that return `PingRequest[]`. The engine diffs, schedules, enforces kinds, quiet hours and budget, routes taps and feeds the Inbox. No other file imports `expo-notifications`. No store keeps notification ids.
- **D12 Ping kinds.** 28 kinds ship in P1: `habit`, `alarm`, `task`, `brief`, `water`, `medicine`, `sip`, `gym`, `salon`, `wish`, `squad`, `calendar`, `manifest`, `zen`, `learn`, `cards`, `words`, `reading`, `goal`, `screentime`, `refill`, `gadget`, `car`, `home`, `vault`, `wardrobe`, `packing`, `recap`. Pings keeps the ten artboard rows plus one new "Heads-ups" row. `alarm`, `task` and `calendar` have per item switches and no row.
- **D13 Quiet hours.** `quietOn`, `quietFromMin`, `quietToMin`, half open, may span midnight. `medicine` and `wish` ring, and an alarm rings when its own "Ring in quiet hours" is on. Everything else in the window folds into one summary at quiet end: "{n} things while you were away."
- **D14 Daily brief digest.** With Daily brief on, `refill`, `gadget`, `car`, `home`, `vault`, `wardrobe`, `packing`, `salon`, `squad`, `cards`, `words`, `learn`, `reading` and `goal` are not sent alone. The morning Brief ping counts them.
- **D15 Channels.** `alarm_v1`, `alarm_novib_v1`, `reminder_v1`, `silent_v1`, `medicine_v1` (medicine and wishes), `digest_v1` (brief, recap, summaries). A behaviour change ships a new `_v2` id.
- **D16 Budget.** At most 450 scheduled. Priority: medicine, wish, alarm, task, habit, calendar, manifest, water, everything else, digest kinds last.
- **D17 Exact alarms.** `wish`, `medicine`, `alarm`, `task` and `manifest` ask for exact delivery. Denied means inexact triggers plus a banner. Checked on every reconcile.
- **D18 Recap.** LEARN owns the recap planner, its two times (`weeklyMin`, `monthlyMin`) and the `RecapTimes` sheet. The alarms store drops its recap alarm. The Alarms list keeps a "Weekly recap" row that opens `RecapTimes`.
- **D19 Inbox.** Only the notify engine writes delivered pings to the Inbox. Item shape and API are F7. Features add an in-app item with `inboxAdd()` only for events that are not notifications (for example "Asha says you spoke today").
- **D20 Media.** One module `src/lib/media.ts`. Files live in `documentDirectory/media/<feature>/`, stores keep a `MediaRef` with a relative path, drafts commit or discard, a sweep removes orphans, files of soft deleted records stay 30 days. Files do not sync in P2 (Q-P1).
- **D21 Pickers.** `DateField`, `TimeField`, `DateTimeField` and `MonthField` in `src/ui/pickers.tsx` on `@react-native-community/datetimepicker`, with a web fallback. Every +15/-15 stepper and cycling tap for a date or time is replaced.
- **D22 Feedback UI.** `EmptyState`, `toast()` with Undo (5 s) and `ConfirmSheet` (optional typed word, auto disarm after 60 s) in `src/ui/feedback.tsx`. Every list screen's empty state is one line and one action.
- **D23 Haptics.** One module `src/lib/haptics.ts`. No other file imports `expo-haptics`.
- **D24 Settings shape.** One `SettingsData` (F2). It absorbs `travelTime` and `briefTime` from `account`, adds `region`, `currency`, `distanceUnit`, `timeFormat`, `weekStart`, `homeTz`, `wakeMin`, `haptics`, `emergencyOnLock`. `account` keeps only kids until the kids store exists.
- **D25 Sign in.** Signed in is derived from `settings.mode` (`'none' | 'local' | 'google'`), never stored. P1 Login offers "Start on this phone" and "Try with sample data". Fingerprint unlock shows only when an account exists. Google arrives in P2.
- **D26 Recovery phrase.** Hidden in P1. Settings row reads "Not needed yet". P2 makes it 12 BIP-39 words with a 3 word check.
- **D27 Erase.** One routine `eraseThisPhone()` in `src/lib/erase.ts`. The Settings row reads "Erase this phone" in local mode and "Delete account and data" once an account exists. Confirm by typing "delete" (trimmed, any case).
- **D28 Export.** P1 ships "Export everything" as one JSON file of store data, no media, through the share sheet, and a real "Last export" line. P4 adds media, CSV, the password option and restore.
- **D29 App lock.** Default off, asked during onboarding. Device PIN fallback allowed. `lockAfterSec` is 0, 60 or 300. The Gate never fails open.
- **D30 Health copy.** GLOW's HS rules apply to every group. Banned in health copy: "safe", "recommend", "you should take", "you have", "probably", "likely", "dose for you", "diagnos" (except "It does not diagnose."). The recap and Brief never suggest taking a missed dose. They suggest fixing the reminder.
- **D31 No sample data outside demo.** No feature shows sample sleep, steps, screen time, map dots or recap text outside demo. Missing data shows the empty state.
- **D32 Fixed numbers.** One CI script `scripts/no-fixed-numbers.mjs` (PLATFORM S2 item 7). GLOW-X-06 and similar tests call it.
- **D33 Hydration.** The Gate waits for settings and the destination route's stores with a 2 s cap, then renders and logs.
- **D34 Web.** The web export is a test target. Notifications no-op with a banner, pickers use HTML inputs, media lives in IndexedDB, biometrics and secure store are absent.
- **D35 Time zones.** `settings.travelTime` on (default) means reminders follow the phone zone. Off means the home zone captured at onboarding. Medicine asks before any dose time moves.
- **D36 Weekdays.** Monday is 0 everywhere in app code. The engine maps to Expo's Sunday = 1 in one place.
- **D37 No event bus.** Stats and planners subscribe to stores. Specs that name events (`manifest.sessionDone`, `recap:snapshot-created`) mean a store change, nothing more.
- **D38 Crypto (P2).** `@noble/ciphers`, `@noble/curves`, `@noble/hashes`. AES-256-GCM for records, X25519 pair keys with HKDF and XChaCha20-Poly1305 for squad sharing. A native KDF only if the scrypt spike misses 1.5 s.
- **D39 Upgrades.** Installs of `apk-141bb7b` keep their data through the v2 migrations (D6). Untouched seed rows disappear. Nothing else is deleted.
- **D40 Water step.** One helper `waterStep()` owned by Water: a quarter bottle rounded to whole ml (750 ml gives 188 ml) labelled "¼ bottle", or one glass. Widget, Glow and QuickAdd use it.
- **D41 Default screen states.** Offline, save error, not found, loading, accessibility and permission defaults in F14 apply to every screen whose spec does not say otherwise. One conformance suite tests all 98 screens.

## Phase 1 build order

Each step names its inputs. A group may start a step when all inputs are merged and green.

### Step 0: foundations (lead engineer, about 5 days, P1-FOUNDATIONS)

Build in this order. Each item lists the exact exports, which are specified with tests in `P1-FOUNDATIONS.md`.

1. **F12 Test harness.** `test/setup.ts` mocks, `test/clock.ts`, `test/factories.ts`, the four TZ jest projects, updated `e2e/web/fixtures.ts`, `window.__betterish` E2E hooks.
2. **F3 `src/lib/time.ts`.** `Ms`, `Day`, `Min`, `Weekday`, `DayRange`, `clock`, `now`, `deviceTz`, `activeTz`, `dayKey`, `isDay`, `parseDay`, `addDays`, `addMonths`, `diffDays`, `weekday`, `isLeap`, `daysInMonth`, `startOfWeek`, `weekRange`, `monthRange`, `eachDay`, `atMin`, `minOf`, `inWindow`, `yearlyDay`, `parseClock`, `useDayKey`, `useNow`.
3. **F4 `src/lib/format.ts`.** `localePrefs`, `plural`, `count`, `percent`, `formatTime`, `formatTimeRange`, `formatDay`, `relDay`, `ago`, `duration`, `litres`, `Money`, `money`, `formatMoney`, `parseMoney`, `sumMoney`, `fractionDigits`, `formatDistance`, `convertDistance`, `possessive`, `initialOf`, `joinNames`.
4. **F1 records and stores.** `src/lib/id.ts` (`newId`), `src/lib/record.ts` (`BaseRecord`, `create`, `touch`, `remove`, `unremove`, `live`, `upsert`, `purgeTombstones`), `src/lib/storage.ts` (`storage`), `src/lib/store.ts` (`persisted`, `StoreSpec`, `MigrateCtx`), `src/lib/registry.ts` (`registry`, `StoreEntry`, `useStoreHealth`), `src/lib/store-versions.json`, `src/lib/erase.ts` (`eraseThisPhone`).
5. **F2 settings and demo.** `src/lib/settings.ts` (`SettingsData`, `useSettings`, `setSettings`, `isSignedIn`, `useLocalePrefs`), `src/lib/demo.ts` (`applyDemo`).
6. **F5 `src/lib/stats.ts`.** `StatMap`, `defineStat`, `registerStats`, `useStat`, `stat`, `Snap`, plus `src/features/index.ts` that imports every feature's `selectors.ts` and `planners.ts`.
7. **F7 `src/lib/inbox.ts`.** `InboxItem`, `useInbox`, `inboxAdd`, `markRead`, `markAllRead`, `removeItem`, `unremoveItem`, `clearAll`, stats `inbox.unread`.
8. **F6 `src/lib/notify/`.** `PingKind`, `KINDS`, `PING_ROWS`, `ChannelId`, `When`, `PingRequest`, `Planner`, `registerPlanner`, `startNotify`, `reconcile`, `ReconcileResult`, `useNotifyStatus`, `requestNotifyPermission`, `openNotifySettings`, `openExactAlarmSettings`, `muteForeground`, `planPreview`, `usePings`, `openFromNotification`, and the pure `expand`, `applyQuiet`, `toTriggers`.
9. **F8 `src/lib/media.ts`.** `MediaRef`, `MediaResult`, `pickPhotos`, `takePhoto`, `pickFile`, `pickAudio`, `importUri`, `commitDraft`, `discardDraft`, `uriOf`, `mediaExists`, `removeMedia`, `sweepMedia`, `mediaUsage`, `wipeMedia`.
10. **F9 `src/lib/haptics.ts`.** `haptic.tap`, `select`, `success`, `warning`, `error`.
11. **F10 `src/ui/pickers.tsx`.** `DateField`, `TimeField`, `DateTimeField`, `MonthField`.
12. **F11 `src/ui/feedback.tsx`.** `EmptyState`, `toast`, `ToastHost`, `ConfirmSheet`.
13. **F13 guards.** ESLint rules, `scripts/no-fixed-numbers.mjs`, `spec-coverage` in warn mode, coverage floor.
14. **F14 conformance suite.** `test/screens/conformance.test.tsx` over every route, with the default states. Expected to fail per screen until its group finishes Step 2.
15. **Wire the root.** `_layout.tsx` imports `@/features`, calls `startNotify()`, mounts `ToastHost`, exports `ErrorBoundary`. Gate reads `isSignedIn` and waits per D33.

Packages added in step 0 with `npx expo install`: `@react-native-community/datetimepicker`, `expo-localization`, `expo-file-system`, `expo-image-manipulator`, `expo-sharing`, `expo-screen-capture`, `expo-background-task`, `expo-task-manager`. Dev: `fast-check`. Read the SDK 58 docs for each before use (AGENTS.md).

### Step 1: store conversion (all groups in parallel, about 2 days)

Each group converts its stores to `persisted(name, spec)`: `empty()`, `seed(now)` from the artboards, v2 migration with seed drop (D6), `BaseRecord` on every record, `Min` times, `Money` prices. Each group adds its `selectors.ts` with the F5 ids it owns, returning real values, and its `planners.ts` with `registerPlanner`. Gate: PLATFORM-Store-01 to 03 and FOUND-Registry tests pass with every store registered.

| Group | Stores |
| --- | --- |
| START | `settings` (lead), `pings` (lead), `inbox` (lead), `auth`, `account` |
| TODAY | `habits`, `today`, `tasks`, `alarms` |
| SQUAD | `squad`, `notes`, `calendar`, `kids` (new, from `account.kids`) |
| GLOW | `glow`, `water`, `gym`, `sips`, `salon`, `medicine` |
| LEARN | `cards`, `words`, `journal`, `goals`, `reading`, `screentime`, `recap` |
| GROW | `grow`, `manifest`, `zen` |
| DRIP | `wardrobe`, `lists`, `vault` |
| STASH | `gadgets`, `supplies`, `home`, `car` |

### Step 2: screens (groups in parallel, about 4 days)

Dependencies between groups:

- START first lands Login, Gate, onboarding and Settings (Store-06, START-Gate, START-Onb). Every Playwright flow depends on them. Other groups use the `app` fixture meanwhile.
- TODAY's alarm planner is the first planner. It proves the engine before the others port theirs.
- STASH S1 (refills to the shopping list) needs DRIP's `addFromSupply` and `ShopItem.source`.
- SQUAD fast days feed GLOW medicine food flags (`calendar.fastOn`) and TODAY habits rest (`calendar.isDayOff`). Stubs that return `null` unblock the readers.
- TODAY Brief, START Widget and QuickAdd read stats from GLOW, SQUAD and STASH. They build against stubs and switch when the owners merge.

### Step 3: cross-feature (about 2 days)

1. LEARN Report and RecapPing on the full stats table (needs every group's selectors).
2. TODAY Brief and START Widget on final stats.
3. Honest copy sweep in every group (D30, D31) and `no-fixed-numbers` in fail mode.
4. Playwright flows: fresh install empty, onboarding, demo on and off, stats propagation (PLATFORM-Stats-20), export.
5. Maestro flows: notification at 2 minutes, reboot, permission denial, lock.

## Definition of done for Phase 1

Phase 1 is done when all of these hold on `main`:

1. Every P1 test ID in every spec and in `P1-FOUNDATIONS.md` exists as a test whose title starts with the ID, and passes. `spec-coverage` reports zero missing P1 IDs.
2. `npx tsc --noEmit` passes. ESLint passes with the F13 rules. `scripts/no-fixed-numbers.mjs` passes in fail mode.
3. `npx expo export -p web` bundles. Playwright passes on the export. The Maestro P1 flows pass on an API 34 emulator.
4. Coverage: `src/lib/**` at least 80 percent lines, whole repo at least 50 percent.
5. A fresh install shows Login, then onboarding, then a Today built from the answers. No artboard name (Raghhav, Asha, Kabir, Rohan, Mira, Nani, Davidoff, Kut Kings) appears anywhere until demo is on.
6. Demo on shows the artboards. Demo off returns an empty app and cancels every notification.
7. Every count on Main, Brain, Things, Glow, Settings, Sips, Inbox and the tab header changes after the matching action (PLATFORM-Stats-20).
8. Every date and time input uses an F10 picker. No +15 or -15 stepper remains.
9. Every list screen shows its spec's empty state copy and one action.
10. No line promises a feature that does not exist: no "Encrypted", "Synced", "Sample photos", "Background removed", "Looping demo", "Type or say it" until shipped.
11. Every notification goes through the engine. Turning a Pings row off stops its pings. Quiet hours hold. Medicine and wishes ring. Each delivered ping lands in the Inbox.
12. An install of `apk-141bb7b` upgrades without losing user entries (D39), proven by a migration test per store.
13. Light and dark pass the "all text doubled" check on every screen: nothing truncates, touch targets are at least 44.
14. The APK builds from a commit message containing `apk` and installs on a clean Android 14 phone.
