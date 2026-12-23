# Betterish review, 10 Dec 2026

Build reviewed: `apk-141bb7b`. 98 screens, 32 stores, type-check and web export pass. Verdict: the screens match the design and the local logic works, but the app feels like a demo. It ships someone else's life as data, and the screens do not talk to each other.

## Why it feels dummy

1. **Seed data is the user's data.** Every store starts with artboard samples: Raghhav, Asha, Kabir, 4 gadgets, a Mumbai trip, a 24 day streak, 28 notes. A new user opens a stranger's phone. This came from a rule in CLAUDE.md ("ship samples as the first-run seed"). The rule was wrong for a real user.
2. **Numbers do not follow your actions.** The recap is a fixed text block. Brain shows "Zen mode 9 days", "Said 12 days", "3 skills" as fixed text. Sips shows "1 low", Settings shows "6 on". Ticking a habit does not move the recap, the Brief or other tabs.
3. **First run does nothing.** The starter rows ("My morning", "My evening") open Today and create no habits. Setup does not ask for wake time, water goal or birthdays.
4. **The social core is missing.** Squad, birthdays and the family map run on one phone with no backend. Map dots are seed data. Login creates a local account. No friend or family member sees anything.
5. **Inputs feel fake.** Times and dates use +15 / -15 steppers, not real pickers. Copy such as "Sample photos" and "Background removed" ships with no feature behind it.
6. **Simulated features.** Screen time, sleep and steps are sample data. Read aloud, document scan, text scan, background removal, PDF export and the home widget do nothing real.

## What works

- **Habits and streaks:** ticks, per-habit flames, freezes, rest days, modes pausing habits, milestones, fix yesterday until noon.
- **Reminders and alarms:** daily and one-off notifications, Android channels, quiet hours, ping switches.
- **Water:** bottle and glass modes, daily reset, undo.
- **Gym:** weekly plan, workout day with rest timer, 120 exercise library, history-based "last time".
- **Notes:** search, folders, tags, checklists, tables, audio, sketches, lock, bin.
- **Calendar:** month grid, repeats, lunar fast dates, fast reminders.
- **Flash cards and words:** spaced review (1, 3, 7, 14, 30 days), offline dictionary of about 108 words.
- **Manifest and Zen:** sessions, streak rule, recording, real audio playback.
- **Stash:** wardrobe log, lists, packing, vault behind biometrics, refill pace, car service due by km or date.
- **App shell:** biometric lock at launch and on resume, theme, tab bar.

## Code health

- Six date helper files (`calendar`, `glow`, `home`, `manifest`, `stash`, `today`), nine image picker copies, nine haptic copies. Parallel agents built them in isolation.
- Gadget, car and home reminders reuse the `refill` ping kind. Turning off refill pings silences all of them.
- No tests. The streak, SRS, lunar, refill pace and car due logic all deserve unit tests.
- No shared stats layer. Each screen reads only its own store.

## Fix plan

### Phase 1: make it real (about 1 week)

1. **Clean first run.** New accounts start empty. Sample data moves behind a "Try with sample data" switch on Login and in Settings, with a "Clear sample data" button.
2. **Real onboarding.** Setup asks for name, wake time, 1 to 3 starter habits, water goal and contacts for birthdays. Starter rows create habits.
3. **Empty states.** Every list screen gets one line of copy and one action.
4. **Stats layer.** `src/lib/stats.ts` exposes selectors across stores (habit rate, streaks, water average, calls overdue, low supplies, due car parts, zen days, manifest days, skills). Every count on every screen reads from it. No fixed numbers in JSX.
5. **Computed recap and Brief.** Built from the stats layer over the last 7 or 30 days, with rules for "take care" and "focus" lines.
6. **Real pickers.** Add `@react-native-community/datetimepicker` and use it for every time and date.
7. **Honest copy.** Remove "Sample photos", "Background removed" and any line promising a missing feature until the feature exists.

### Phase 2: accounts and squad (about 2 weeks)

1. **Google sign-in** with `@react-native-google-signin/google-signin` and an Android OAuth client.
2. **Backend.** Node (Hono) API on MongoDB Atlas. Data stays encrypted on the phone with the passphrase key before upload.
3. **Sync.** Each store syncs records with `id`, `updatedAt`, `deleted`. Push on change, pull on launch and on resume, last write wins per record.
4. **Squad for real.** Invite by link, accept, share birthdays, "we spoke" pings, and live location with expo-location background updates, time-boxed sharing (1 hour, until I stop), and a ghost switch.

### Phase 3: native features (about 2 weeks)

| Feature | Package |
| --- | --- |
| Sleep and steps | `react-native-health-connect` |
| Screen time | Usage Access native module (Expo module) |
| Read aloud | `expo-speech` |
| Birthdays from contacts | `expo-contacts` |
| Document and text scan | ML Kit document scanner and text recognition |
| Background removal | ML Kit subject segmentation |
| Home widget | `react-native-android-widget` |
| PDF and file export | `expo-print`, `expo-sharing`, `expo-file-system` |

### Phase 4: quality

- Merge the helper copies into `src/lib` (dates, haptics, media pickers, sheets).
- Add ping kinds: `gadgets`, `car`, `home`, `calendar`, `recap`.
- Unit tests for streak, SRS, lunar, refill pace, car due.
- Exact alarm permission check on Android 14, with a fallback message.
- JSON backup and restore from Settings.
- Missed recap opens full screen on the next launch, driven by a `deliveredAt` field.

## Specs

### S1. Sample data switch
- `settings.demo: boolean`, default false.
- Each store exports `seed()` and `empty()`. `persisted()` init calls `empty()`.
- Switching demo on writes `seed()` into every store. Switching off asks once, then wipes all stores.
- Done when: a fresh install shows empty Today with the First screen, and demo on shows the artboards.

### S2. Onboarding
- Steps: name, wake time (picker), pick habits (Wake up, Pooja, Gym, Read, Water, custom), water goal (1.5 to 4 L), birthdays (contacts or skip), app lock.
- Each step saves on Next. Back keeps answers.
- Done when: finishing creates the habits, schedules the wake alarm and the streak saver, and lands on Today with them listed.

### S3. Stats layer
- Pure selectors over store snapshots, plus `useStat(name)` hooks.
- Grep rule in CI: no digit followed by "days", "on", "low" or "open" inside JSX text in `src/app`.
- Done when: every count on Main, Brain, Things, Glow, Settings and Sips changes after the matching action.

### S4. Recap
- Inputs: habit rate, best streak, gym days, sleep average, water average, eat-out count, overdue calls, missed doses, expiring documents.
- Take care: the 3 worst deltas against the previous period. Focus: one action per take-care line.
- Weekly on Sunday 8 pm, monthly on the 1st at 9 am.
- Done when: two different weeks of data produce two different recaps.

### S5. Sync
- Record shape: `{ id, updatedAt, deleted, data }`, encrypted `data`.
- Endpoints: `POST /sync/:store` with changes since `cursor`, returns server changes and a new cursor.
- Offline first. A sync failure never blocks the UI.
- Done when: two phones on one account converge within 10 seconds of resume.

### S6. Live location
- Share window: 1 hour, until tonight, until I stop. Ghost mode hides you at once.
- Background updates every 5 minutes or 200 m, battery saver off when charging.
- Viewers see last update time. Older than 30 minutes shows "last seen".
- Done when: a family member sees your dot move on their map, and ghost removes it within one update.

## Order of work

Phase 1 first. It fixes the dummy feel without a backend. Phase 2 next, since squad is the reason friends and family install the app. Phase 3 and 4 run in parallel after.
