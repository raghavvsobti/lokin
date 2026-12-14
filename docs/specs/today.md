# Today (routine, streaks, tasks, reminders, alarms, Brief)

## Summary
Today is the home tab. It holds the daily routine (habits and the main flame), the Brief, tasks, reminders and every alarm. The code is the most complete group in the app. Ticks, flames, freezes, modes, milestones and local notifications all work on one phone. It still feels like a demo because it ships a stranger's 24 day streak, schedules alarms that no code honours (quiet hours, ring until ticked, sound, snooze, holidays), and the Brief is computed from only part of the data. Every time and due date is a stepper or a fixed chip row. This spec makes the group real in P1, adds sync-ready records in P2, adds native alarm behaviour in P3, and adds tests and shared helpers in P4.

Scope of this file: Main, Streak, Celebrate, Brief, Modes, Routine, Habit, HabitAdd, Todo, TodoEdit, Tasks, RemindEdit, Alarms, AlarmEdit. Code: `src/features/today`, `habits`, `tasks`, `alarms`. Naming used below: "Tasks" is the Todo screen (work to finish). "Reminders" is the Tasks screen (pings). This matches the artboards.

Conventions used in every data model below:
```ts
type DayKey = string  // 'YYYY-MM-DD', device local day
type Rec = { id: string, createdAt: string, updatedAt: string, deletedAt: string | null }  // ISO 8601 UTC
```
Times of day are floating wall-clock minutes after midnight (`timeMin`, 0 to 1439). They follow the phone's local zone. A 7:00 am alarm rings at 7:00 am wherever you are.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- The scheduling contract (C1 to C17) runs on the shared engine (F6). Today owns the `alarms`, `tasks`, `saver` and `brief` planners only. Channels are D15. Quiet hours fold into one summary (D13). Budget is 450 (D16).
- Kinds `habit`, `alarm`, `task` and `brief` ship in P1 (D12). `alarm` and `task` have per item switches and no Pings row.
- The recap alarm leaves the alarms store. LEARN owns the recap planner and its times (D18). The Alarms row "Weekly recap" opens `RecapTimes`.
- Dates and times come from `src/lib/time.ts` and `src/lib/format.ts` in P1 (F3, F4). `today/dates.ts` is deleted in P4 once unused.
- Snackbars are `toast()` from `src/ui/feedback.tsx` and haptics are `haptic.*` (F9, F11).

## Absurd or funny today

1. **A stranger's streak on day one.** A new install opens with Wake up 24, Pooja 41, Gym 12, "Paath pooja" and "Office" habits, and a main streak of 24 (`src/features/habits/store.ts:15-57`). The user has not done anything. A real user laughs, then distrusts every number. Fix: empty first run, seed only behind the demo switch. P1.
2. **Seeded tasks and reminders about someone else's life.** "Plan Mumbai trip", "Send photos to Nani", "Call Asha", "Car PUC expires" are in every install (`src/features/tasks/store.ts:90-114`). Reminders for "Call Asha" point at a person who is not in the user's Squad. Fix: empty stores, demo-only seed. P1.
3. **Seeded alarms that will ring.** On first launch eight alarms exist and seven are on, including Wake up at 6:00, Gym 6:50 and a 9 pm Vitamin D (`src/features/alarms/store.ts:60-69`). The next Main open schedules them (`src/features/alarms/sync.ts:19`). A new user gets a 9 pm "Vitamin D" alarm for a medicine they never entered. This is a health-adjacent false prompt. Fix: no alarms until a habit or the user creates one (SCOPE: "A new habit has no alarm until you add one"). P1.
4. **Three alarm switches that do nothing.** "Ring in quiet hours", "Ring until I tick it" and "Skip on holidays" save a boolean and nothing reads it (grep of `quietHours`, `ringUntilTicked`, `skipHolidays` finds only `AlarmEdit.tsx:49-51` and the type). The Sound row cycles four names with no audio behind them (`AlarmEdit.tsx:54`). Snooze cycles "5 min, 3 times" and nothing snoozes (`:55`). The user trusts an alarm to wake them. Fix: implement the contract in Alarms below, hide what P1 cannot honour. P1 and P3.
5. **Quiet hours are a label.** Alarms shows "10 pm to 6 am" (`src/app/Alarms.tsx:38`) and the setting is only displayed. Alarms at 9:30 pm and the 12 am wish ignore it. SCOPE promises other alerts go into one morning and one night summary. Fix: quiet-hours algorithm and digest. P1.
6. **Time steppers instead of a clock.** Every time is a minus and plus button in 5 or 15 minute steps (`src/features/today/parts.tsx:134-154`). Setting 6:50 pm from 7:00 am takes 142 taps. Fix: native time picker on tap, keep the steppers as a nudge. P1.
7. **Due date picker is six fixed chips.** TodoEdit offers None, Today, Tomorrow, In 3 days, Next week, In 2 weeks (`TodoEdit.tsx:16`). You cannot set 20 December. Fix: date picker. P1.
8. **A reminder can only be set one week ahead.** RemindEdit shows seven day chips (`RemindEdit.tsx:77,86`). "Car PUC expires" in 18 days, which is the seed, cannot be recreated by a user. Fix: date picker. P1.
9. **Reminders that never ring.** Only Time reminders with a style other than Silent schedule anything (`RemindEdit.tsx:69`). Place and Person reminders save, show "Needs location. Uses some battery" (`:53`) and never fire because no geofence or Squad hook exists. Silent reminders produce no ping at all, while a Silent alarm does ping quietly. A past time saves and silently schedules nothing (`schedule.ts:110`). Fix: honest copy, real person trigger in P2, place trigger in P3, a saved-but-not-scheduled warning. P1 to P3.
10. **Ticked reminders still ping.** Ticking a reminder sets `doneOn` and never cancels its notifications (`tasks/store.ts:150-153`). A "Call Asha" you finished still buzzes at 6 pm. Deleting a task keeps its linked reminder alive and pinging (`tasks/store.ts:140`, `TodoEdit.tsx:85`). Fix: lifecycle rules below. P1.
11. **Monthly reminders drift.** `dueDate` adds months with `setMonth`, so 31 January rolls to 3 March then stays on the 3rd forever (`tasks/store.ts:79`). A yearly 29 February reminder lands on 1 March. Fix: clamp to month end, test with leap days. P1.
12. **Streaks rewrite the past.** Streak and day state are recomputed from today's habit list and target (`streak.ts:36-54`). Delete a habit, change the target from 3 to All, or change a habit's days, and last month's lit days turn into misses and the streak can drop to 0 with no action by the user. Fix: day snapshots frozen at settlement. P1.
13. **Best streak goes up when you mis-tap.** Ticking sets `best = max(best, n)` and unticking never lowers it (`habits/store.ts:85`). Tick Read on day 7 by accident, untick it, and best stays 7 and the full-screen celebration already fired. Ticking again fires it again. Fix: derive best from history, store celebrated milestones. P1.
14. **A freeze that gets wasted.** With one freeze and two missed days, the first missed day burns the freeze and the second still resets the streak (`habits/store.ts:108-117`). The user loses both. If you tick yesterday before noon on a frozen day, the freeze is not refunded. Fix: all-or-nothing freeze rule and a replay-based settle. P1.
15. **Settle only runs when you open Main.** `settle()` is called from one `useEffect` on Main (`index.tsx:63`). Open the app from a notification into Streak after three missed days and the screen shows stale freezes. The app left open past midnight keeps yesterday's date until something re-renders (`now` is computed per render, `index.tsx:61`). Fix: root-level settle on launch, resume and a midnight timer. P1.
16. **"See day 30" for a day you have not reached.** The Habit button opens a full-screen "30 day streak. A whole month straight. You ate." at day 24 (`Habit.tsx:78`). It is a fake celebration. Fix: replace with a preview that says "Day 30 is 6 days away" or remove. P1.
17. **"1 days strong".** Night brief prints `${n} days strong` with no plural rule (`Brief.tsx:49`). Same family: `${open.length} habits`, "1 to go". Fix: one plural helper. P1.
18. **"Rest day. Nothing planned." on an empty app.** A user with no habits sees this on Main (`index.tsx:106`) as if they had set up a routine. Fix: real empty state with an Add habit button. P1.
19. **Main count disagrees with Tasks.** Main says "5 open" (`index.tsx:71`) and Tasks says "4 to do, plus 1 main quest" (`Todo.tsx:37,42`). Two screens, two answers for one number. Fix: one selector in the stats layer. P1.
20. **Main "x of y" and the flame disagree.** "3 of 5" counts every scheduled habit (`index.tsx:66`). The flame lights at the target (1, 3 or all). A user at "3 of 5" with target All has an unlit flame and no hint why. Fix: show the target on the chip or the header sub ("3 of 5. 3 lights the flame"). P1.
21. **Notes row shows 28.** The Main "Notes" row trails with the total note count (`index.tsx:79`). It is not a useful signal. Fix: show notes edited today or hide the trail. P1.
22. **Home screen lacks half its promise.** SCOPE says Today holds routine, tasks, meds, water, events and people to call. Main shows habits, one event and three fixed rows (`index.tsx:75-80`). No water, no next dose, no overdue calls. Fix: computed rows from the stats layer. P1.
23. **The Brief reads partial data.** The morning brief ignores tasks, medicine and water. The night brief ignores tasks and reminders (`Brief.tsx:37-55`). "Asha thinks you ghosted her" is built from a reminder with a Person trigger, not from the Squad call gap, and says "them" where the artboard says "her" (`:44`). Fix: computed brief spec below. P1.
24. **Brief picks the first two habits by list order.** `planned.filter(h => h.time >= 390).slice(0,2)` is not sorted by time and the cutoff 6:30 am is hard-coded (`Brief.tsx:39`). Reorder the Routine and the Brief changes. At 3 am it says "Gym at 7:00" even after 7:00 pm. Fix: sort, use the current time. P1.
25. **Log off logs nothing.** The night button "Log off" and morning "Let's go" are links to Main (`Brief.tsx:63`). Nothing is closed, nothing is scheduled. There is no 6:00 am Brief notification at all, although SCOPE promises one. Fix: Brief alarm kind, review stamp. P1.
26. **Hold to open is the only way into a task.** In Tasks and Reminders a tap ticks the row and a long press opens it (`Todo.tsx:20`, `Tasks.tsx:37`). Users tap to open, tick by accident, and get no undo. The only hint is a screen reader hint. Fix: tap opens, the check circle ticks, with undo snackbar. P1.
27. **Linked note opens an unrelated note.** The TodoEdit row "Linked note" navigates to `NoteEdit` with no id, and shows the project name as the note title (`TodoEdit.tsx:78`). Fix: real link by `noteId`, picker. P1.
28. **Can't make an existing task the main quest.** The Main quest toggle exists only while creating (`TodoEdit.tsx:84`). Steps cannot be edited, reordered or deleted (`:65`). The estimate field has no input anywhere (`tasks/store.ts:17`). Fix: edit everything. P1.
29. **Deletes with no confirm and no undo.** Delete task (`TodoEdit.tsx:85`), Delete reminder (`RemindEdit.tsx:109`), Delete alarm (`AlarmEdit.tsx:57`) and Delete habit (`HabitAdd.tsx:67`) remove the record at once. Deleting a habit also erases its history. Fix: confirm sheet for habits (history loss), snackbar undo for the rest, soft delete. P1.
30. **Birthday wishes switch is decorative.** The seeded "Birthday wishes" alarm toggles on and off, and Squad checks only the ping kind (`src/features/squad/logic.ts:123`), not this alarm. Turning it off does not stop the wish. It also has no notification ids so it is "stale" on every Main open (`sync.ts:19`). Fix: single source of truth. P1.
31. **The Water alarm cannot be edited.** AlarmEdit for an interval alarm only edits the gap (`AlarmEdit.tsx:42`). Start and end times are fixed at 9 am and 8 pm. SCOPE: "such as every 90 minutes from 9 am to 8 pm". It also ignores the chosen days and keeps pinging "Drink a glass now" after the goal is hit (`schedule.ts:77`). Fix: start, end, days fields and goal-aware suppression. P1.
32. **The recap alarm lies.** The monthly notification says "Your week in numbers" (`schedule.ts:87`) and its time is hard-coded to 9:00 on the 1st (`:89`). Fix: the recap leaves the alarms store and gets its own planner and two times (D18, LEARN Report section H). P1.
33. **Streak saver fires on rest and Sick days.** It sends "Your day is not lit yet. Tick one more habit." whenever `dayState` is not 'lit', and a rest day is 'rest' (`alarms/actions.ts:8`, `schedule.ts:79-84`). Fix: skip on rest. P1.
34. **A saver scheduled last night still fires today.** The saver is a one-off DATE notification. If you tick the last habit from the Habit screen, Main is not mounted so it is never moved (`sync.ts` is only used in `index.tsx:69`). You get nagged for a lit day. Fix: reschedule on every tick through the root reconcile. P1.
35. **Alarms can be orphaned.** Notification ids are stored after the async schedule call (`alarms/actions.ts:15-16`). Toggle quickly, kill the app, or fail mid-way and the notification exists with no id on file. It rings forever with no way to cancel it. Fix: deterministic identifiers and a reconcile pass. P1.
36. **Permission is asked at a random moment.** The first alarm toggle or reminder save triggers the system permission prompt (`schedule.ts:18-21`). Denial is silent. Switches stay on and nothing rings. Fix: ask in onboarding, show a banner on denial. P1.
37. **Back goes to Settings.** Alarms says "Settings" on the back link (`Alarms.tsx:36`) but the screen is reached from Reminders ("Wake-up calls", `Tasks.tsx:68`). Tapping back lands somewhere unexpected. The artboard asks for Settings, so keep it, and open question 7 asks the owner. P1.
38. **Sentence reads oddly.** Celebrate headline for a habit reads "day pooja streak" or "day wake streak" (`Celebrate.tsx:41`). Fix: "Pooja, 7 day streak". P1.
39. **Tiny or short touch targets.** The day-mode chip on Main is 28 high (`index.tsx:90`). The "x of y" link has no minimum size (`:96`). The habit row is a fixed 54 and clips long names (`:35`). The time label has `numberOfLines={1}` and a fixed width (`:36`), so big text truncates the time. Fix: 44 minimum, `minHeight`, wrap. P1.
40. **Indian sample voice for every user.** Seeds use "Paath pooja", "Nani", "Asha", "Rohan", "Mumbai trip", a PUC certificate (`tasks/store.ts:94-111`, `habits/store.ts:16-20`). A user in another country sees a culture they did not pick. Fix: demo only, and onboarding starter habits are neutral (Wake up, Gym, Read, Water). P1.
41. **12 hour only.** `fmtTime` always prints "7:00 am" (`dates.ts:71`) and English month and weekday names are hard-coded (`dates.ts:3-6`). A 24 hour phone or a non-English locale gets the wrong style. The week is Monday first for everyone. Fix: locale-aware formatters, first-weekday setting. P4.
42. **Notification taps from a cold start do nothing.** The root only adds a response listener (`src/app/_layout.tsx:41`) and never reads the last response, so tapping an alarm while the app is closed opens Today and ignores `to`. It also drops ids, so Habit opens nothing specific. Fix: handle cold start and pass params. P1.
43. **No notification actions.** The alarm says "Tap to tick it" (`schedule.ts:73`) but tapping opens Main and you still need to find the row. Fix: Done and Snooze actions. P3 (P1 opens the habit directly).

## Screens

### Main (`src/app/index.tsx`)
- Purpose: Today home. Shows the date and day mode, the main streak chip, today's habits to tick, and a few rows into tasks, reminders, notes and the next event.
- Works today:
  - Ticks a habit via `tickHabit` with haptics and milestone celebration (`index.tsx:34`, `habits/actions.ts:18-31`).
  - Shows streak chip with lit or unlit flame and opens Streak (`index.tsx:20-29,86`).
  - Lists only habits scheduled for today and not paused by mode (`index.tsx:65`, `streak.ts:20`).
  - Computes "x of y" and the habit timeline connectors (`index.tsx:66,104`).
  - Shows the next calendar event with time and the open task and due reminder counts (`index.tsx:71-80`, `today/next.ts:13`).
  - Runs `settle()` once on mount and re-arms alarms via `useAlarmSync` (`index.tsx:63,69`).
  - Mode chip opens Modes and shows "Rest day" or "Habits are paused" when nothing is scheduled (`index.tsx:90,106`).
- Fake or broken today:
  - Seeded streak, habits and counts on a fresh install (`habits/store.ts:73-74`).
  - Counts are inconsistent with other screens (items 19, 20, 21 above).
  - No rollover: `now` is read at render time only (`index.tsx:61`). No resume refresh.
  - Fixed-height rows and 28 high chip (item 39).
  - Subscribes to the whole habits store with `useHabits()` (`index.tsx:54`), so any tick re-renders everything.
  - Not a single computed row for water, medicine or calls (item 22).
- Spec for real behaviour:
  1. First run shows an empty Today. Card copy: "No habits yet. Add your first one." with a primary button "Add a habit" (opens HabitAdd). Rows below still show Tasks and Reminders with "0 open" and "0 today". Demo switch (P1 S1 in REVIEW) fills the artboard values.
  2. The header streak chip reads `mainStreak().n`. When `n` is 0 the flame is gray. Accessibility label: "Streak, 24 days, lit" or "Streak, 23 days, not lit". Tap opens Streak.
  3. The right counter reads `done of planned`. When the target is 1 or 3 and the target is below planned, the day line in the hero reads "Tick 3 and the flame lights." (or "1 more and the flame lights." once started) and, once lit, "Flame is lit. The rest is a bonus.". When target is All the same lines count every habit, and a full day reads "All 5 done. Go be unproductive.". `planned` excludes habits with `counts` false only for the flame math, not for the list.
  4. Habit rows render in time order, not insertion order. Ties break by Routine order. Row uses `minHeight: 54` and wraps long names. The time cell is `minWidth: 72`, no `numberOfLines`. Touch target 44 minimum, whole row is the tap area.
  5. Tick toggles. Second tap unticks with no confirm. After an untick that lowers a lit flame, show a snackbar "Flame unlit. Undo" for 4 seconds.
  6. Ticking today's last needed habit lights the flame. If the new main streak or the habit streak hits a milestone, open Celebrate once per streak run (see Streak spec rule S9).
  7. Day mode chip: height 44 hit area (visible pill may stay 28 with `hitSlop`). Label is the mode chip text and role "link".
  8. When mode pauses every habit, show "{Mode} day. Habits are paused." and the streak chip keeps its number (rest, not break).
  9. Rows under "Next up" come from the stats layer: next event today or tomorrow, Tasks `open` (shared selector `tasksOpen`, includes the main quest and the Tasks header uses the same number), Reminders `due today` (incl. overdue, count excludes done), Water `x of y L` when a water goal exists, Medicine next dose when the medicine store has an active dose today, Calls overdue "Asha, 12 days" when Squad has any. Rows with nothing to show are hidden, except Tasks and Reminders which always show. The Notes row shows "Edited today" count or no trail.
  10. Day rollover: a `useDayKey()` hook re-renders Main at local midnight and on `AppState` change to active. It uses a timeout to the next local midnight and recomputes after DST shifts. Settle runs at each change.
  11. Settle runs once per app start and per day change from the root, not from Main (see Streak S6).
  12. Alarm repair runs from the root reconcile (Alarms contract). Main no longer owns it.
  13. Loading: stores hydrate from AsyncStorage before first paint (root gate). If hydration fails, show "Couldn't load your data. Try again." with a Retry button and never write over the stored data.
  14. Offline: Main reads only local stores and works fully offline. A sync badge arrives in P2 on the header only.
  15. Time zone change while running: recompute `now` on `AppState` active. A habit's `timeMin` is floating.
  16. Huge data: 50 habits render in a `FlatList`-less card is acceptable up to 30, above 30 switch to virtualised list. Habit names wrap and never truncate.
  17. Accessibility: reading order is header, streak chip, quick add, date, mode chip, counter, habit rows, Next up rows. Row `accessibilityLabel` is `${name}, ${time}, ${streak} day streak`, state "checked" via `accessibilityState`. Reduce motion turns off the flame flicker.
  18. Quick add button label "Quick add" stays. 44 pt.
- Data model: owns no records. Reads `Habit`, `HabitTick`, `DaySnapshot`, `Todo`, `Reminder`, `ModeSpan` (below) and cross-feature selectors `eventNext`, `waterToday`, `medNextDose`, `callsOverdue`, `notesEditedToday`.
- Dependencies: expo-router, react-native-reanimated (Flame), expo-haptics, `AppState`, zustand stores, `src/lib/stats.ts` (P1), `useDayKey` in `src/lib/time.ts`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Main-01 | P1 | component | Fresh install, demo off | Main renders | Shows "No habits yet. Add your first one." and an "Add a habit" button, no streak number above 0 |
| TODAY-Main-02 | P1 | e2e (Playwright) | Fresh install | Tap "Add a habit" | HabitAdd opens with empty name |
| TODAY-Main-03 | P1 | component | Demo on, 5 habits, 3 ticked, target 3 | Render | Counter "3 of 5", chip label "Streak, 24 days, lit" |
| TODAY-Main-04 | P1 | unit | Habits with times 10:00, 06:00, 07:00 in list order | `todayRows()` | Sorted 06:00, 07:00, 10:00 |
| TODAY-Main-05 | P1 | component | Habit name 80 characters, font scale 2 | Render | Name wraps, row height grows, time not truncated, no `numberOfLines` on time |
| TODAY-Main-06 | P1 | component | One habit | Tap the row twice | Ticked then unticked, snackbar "Flame unlit. Undo" appears if the flame was lit |
| TODAY-Main-07 | P1 | component | Snackbar visible | Tap Undo | Habit ticked again, flame lit |
| TODAY-Main-08 | P1 | unit | Open tasks 4 plus 1 main quest | `tasksOpen()` | 5, and Tasks screen header reads from same selector |
| TODAY-Main-09 | P1 | component | Mode Sick pauses all habits | Render | "Sick day. Habits are paused." and streak chip keeps its number |
| TODAY-Main-10 | P1 | unit | Fake timers at 23:59:59 on 2026-12-10 | Advance 2 seconds | `useDayKey()` returns 2026-12-11 and settle ran once |
| TODAY-Main-11 | P1 | unit | Clock jumps over DST (Europe/Berlin 2027-03-28) | Advance across 02:00 | Day key changes exactly once at local midnight |
| TODAY-Main-12 | P1 | component | App state goes to active after 2 days | Event fires | Habit list, date and counts match the new day |
| TODAY-Main-13 | P1 | component | Target 3, 5 planned | Render | Day line shows "Tick 3 and the flame lights." |
| TODAY-Main-14 | P1 | component | Water goal 2.5 L, 1.2 L drunk | Render | Row "Water, 1.2 of 2.5 L" shown |
| TODAY-Main-15 | P1 | component | No overdue calls | Render | No Calls row |
| TODAY-Main-16 | P1 | component | Store hydration throws | Render | Shows error card with Retry, store not overwritten |
| TODAY-Main-17 | P1 | component | Day mode chip | Measure hit area | At least 44 by 44 |
| TODAY-Main-18 | P4 | component | Screen reader on | Focus rows in order | Order matches requirement 17 and each habit row reads name, time and streak |
| TODAY-Main-19 | P1 | e2e (Maestro) | Fresh APK, notifications granted | Add habit Gym 7:00, tick it | Row filled, chip shows 1 and lit if target is 1 |
| TODAY-Main-20 | P4 | component | 40 habits | Render | Habits render in a `FlatList` and fewer than 40 rows mount on first render |
| TODAY-UpNext-01 | P1 | unit | Nothing with a time left today | Next thing asked | Null, so no line shows |
| TODAY-UpNext-02 | P1 | unit | A habit, a reminder, a dose and an event today | Next thing asked | The earliest one ahead wins across all four kinds |
| TODAY-UpNext-03 | P1 | unit | Ticked habit, done reminder, all day event | Next thing asked | They are skipped |
| TODAY-UpNext-04 | P1 | unit | Medicine with some doses taken | Next thing asked | Taken doses use up the earliest slots |
| TODAY-UpNext-05 | P1 | unit | Two things at the same minute, now | Next thing asked | Counts as ahead; medicine first on a tie |
| TODAY-UpNext-06 | P1 | unit | A habit at 6:30 pm | Line built | "Next: Gym at 6:30 pm" |
| TODAY-UpNext-10 | P1 | component | A habit at 6:30 pm, now 9 am | Today opens | The hero says "Next: Gym at 6:30 pm" |
| TODAY-UpNext-11 | P1 | component | An 11 am event and a 6:30 pm habit | Today opens | The hero names the event |
| TODAY-UpNext-12 | P1 | component | Only a habit that has passed | Today opens | No Next line |
| TODAY-Sheet-01 | P1 | component | A habit row | Long press | Sheet with Skip today, See streak and Edit, nothing ticked; See streak opens Habit |
| TODAY-Sheet-02 | P1 | component | The habit sheet | Edit | HabitAdd opens with the habit id |
| TODAY-Sheet-03 | P1 | component | Habit on Today | Long press, Skip today, long press, Undo skip | Row greys with a Skipped tag, then returns |
| TODAY-Sheet-04 | P1 | component | Habit ticked today | Long press | No Skip today |

- Data model: none owned.

### Streak (`src/app/Streak.tsx`)
- Purpose: The main flame screen. Streak number, week flames, month calendar, next milestone, per habit streaks, freezes, and the daily target.
- Works today:
  - Computes the main streak and its start date (`Streak.tsx:23`, `streak.ts:59-72`).
  - Week of flames and month calendar with done, missed, rest and freeze labels (`Streak.tsx:39-42`, `streak.ts:104-112`, `parts.tsx:27-105`).
  - Next milestone progress bar (`Streak.tsx:44-47`, `streak.ts:74`).
  - Per habit flames link to Habit (`Streak.tsx:51-59`).
  - Streak freezes row and a tap-to-cycle daily target (`Streak.tsx:62-65`).
- Fake or broken today:
  - Rewrites history on habit or target edits (item 12, `streak.ts:36-54`).
  - Target cycles 1, 3, All, 1 on tap with no description, and a change recomputes every past day (`Streak.tsx:16,64`).
  - Freeze rules wasteful and settle only on Main (items 14, 15).
  - `litInMonth` helper and calendar sub copy "Every lit day this month" is hard-coded and does not say how many (`Streak.tsx:26,42`).
  - "Tick one habit and the fire starts" shows even when no habits exist (`Streak.tsx:36`).
  - Habit strip is a flat row of all habits: more than 6 habits squeeze (`Streak.tsx:50-59`). Habits with `counts` false are shown as if they count.
  - Milestones above 365 are n + 100 (`streak.ts:74`).
  - `best` for the main flame is stored (`mainBest`) but never displayed.
- Spec for real behaviour:
  1. **Definitions.** A day is `DayKey` in the phone's local zone. A habit is *scheduled* on a day when `day >= activeFrom`, its weekday is on, it is not archived, and it is not paused by that day's mode. A day is *rest* when the number of scheduled habits that count is 0. *needed* = `target === 'all' ? planned : min(target, planned)`. A day is *lit* when `done >= needed` and `needed > 0`. Otherwise it is *open*.
  2. **Habit streak (S1).** Count today if ticked. Walk back from yesterday. A ticked day adds 1. An unscheduled, paused or frozen day is skipped. A scheduled, unticked, unfrozen day ends the run. Today unticked never ends the run until midnight passes. A ticked unscheduled day still adds 1 (rest-day bonus, current behaviour `streak.ts:28`) and is tested so it stays.
  3. **Main streak (S2).** Same walk over day states. Lit adds 1. Rest and frozen are skipped. Open ends the run. Today open does not end the run. A day that is rest and not lit never increments, so a Sick week holds the number steady.
  4. **Snapshots (S3).** When a day closes, store a `DaySnapshot` with planned ids, needed, done ids, target, mode and state. Streak math for closed days reads snapshots only. Edits to habits, days, `counts` or target apply from today forward. Deleting a habit soft-deletes it and its ticks stay. Today is computed live.
  5. **New habit on a lit day (S4).** A habit created today with `activeFrom` today counts in today's `planned` unless today is already lit. If today is already lit it gets `activeFrom` tomorrow for flame math but can still be ticked for its own streak.
  6. **Settle (S5, S6).** `replay()` is a pure function over snapshots. It returns `{ frozen, freezes, litRun, mainBest, habitBest }`. It runs on app start, on resume, at local midnight and after any backfill. It is idempotent. The stored `settledThrough` never moves backwards. If the phone clock goes back, nothing is processed twice.
  7. **Earning freezes (S7).** One freeze per 7 lit days in a row since the last break. Rest and frozen days do not break the run and do not count toward it. The count is 7 lit days, not 7 calendar days. Cap 2. At the cap the earned freeze is lost and the run counter still resets to 0 for the next 7 (`litRun % 7`).
  8. **Spending freezes (S8).** Find each run of consecutive open days that ends at yesterday. If the run length is at most the freezes in hand and the streak was alive (n > 0 before the run), spend one freeze per day, oldest first, and mark those days frozen. If the run is longer than the freezes in hand, spend none, the streak resets to 0, `litRun` resets to 0, and best stays. A freeze is never used on a day before the first lit day. Tick yesterday before noon on a frozen day: remove the freeze mark and refund one freeze, capped at 2.
  9. **Milestones (S9).** 7, 14, 30, 50, 100, 365. Celebrate fires once per `(scope, runStart, n)`. Scope is a habit id or `main`. Untick and re-tick the same day does not fire again. A backfill that crosses a milestone queues the celebration for the next time the app opens. If both a habit and the main flame hit a milestone on one tick, show main first, then habit on dismiss.
  10. **After 365 (S10).** Next milestone is the next multiple of 365. Open question 3 asks the owner.
  11. **Best (S11).** `best` is derived: the maximum run length found by the replay, per habit and for main. Untick can lower the value back. Displayed on Habit as "best". Main best appears on Streak as a new line under the number only when `best > n`: "Best 41". (New copy, open question 4.)
  12. **Target change (S12).** Tapping "Keep it lit with" opens a sheet with three radio rows: "1 habit a day", "3 habits a day", "All habits", each with one line explaining. Changing it never touches closed days. The change takes effect today.
  13. **Time zone (S13).** Day keys are local at tick time. Crossing zones can skip or repeat a calendar day. A skipped day is an open day and Travel mode or a freeze covers it. No history rewrite on zone change.
  14. **DST and leap day (S14).** `addDays` uses calendar arithmetic, never 24 hour math. 2028-02-29 exists. 2027-03-01 minus one day is 2027-02-28. DST days have 23 or 25 hours and still count as one day.
  15. **Empty state.** No habits: "Add a habit to start a streak." with a button "Add a habit". Hide week flames and calendar sub line.
  16. **Calendar sub copy.** "{n} lit days this month" or "No lit days this month".
  17. **Habit strip.** Wrap to two rows above 5 habits. Habits with `counts` false show a small outline flame and the label reads "Not counted".
  18. Accessibility: each calendar day has a label with date and state (exists, `parts.tsx:58`). Flame hero reads "24 day streak, since 15 November". Progress bar has `accessibilityValue`.
  19. Loading and error: pure and local, no loading state. A corrupt log shows the empty state and the replay logs an error to the P4 error sink.
- Data model:
```ts
type Habit = Rec & { name: string, short: string, timeMin: number, days: boolean[], pauseIn: Mode[], counts: boolean, icon: HabitIcon, order: number, activeFrom: DayKey, archivedAt: string | null }
type HabitTick = Rec & { habitId: string, day: DayKey, doneAt: string, source: 'tap' | 'backfill' | 'notification' | 'quickadd' | 'widget' }
type DaySnapshot = Rec & { day: DayKey, planned: string[], done: string[], needed: number, target: 1 | 3 | 'all', mode: Mode, state: 'lit' | 'rest' | 'open' | 'frozen' }
type FreezeEvent = Rec & { day: DayKey, kind: 'earned' | 'spent' | 'refunded' }
type Celebration = Rec & { scope: string, runStart: DayKey, n: number, shownAt: string | null }
type StreakPrefs = { target: 1 | 3 | 'all', settledThrough: DayKey }
```
  Ticks are one record each so that two phones ticking different habits never conflict (P2).
- Dependencies: `src/features/habits/streak.ts` rewritten around snapshots, `useDayKey`, `AppState`, `expo-haptics`. No new packages.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Streak-01 | P1 | unit | Habit ticked today and 3 days before, daily | `habitStreak` | 1 plus skip to yesterday: streak 1 if yesterday missed |
| TODAY-Streak-02 | P1 | unit | Habit ticked yesterday, not today, daily | `habitStreak` today | Streak equals yesterday's run, not 0 |
| TODAY-Streak-03 | P1 | unit | Weekly Mon to Fri habit, ticked Fri, Mon | `habitStreak` on Mon | Weekend skipped, run continues |
| TODAY-Streak-04 | P1 | unit | Habit ticked on a Sunday it does not schedule | `habitStreak` | Counts as +1 |
| TODAY-Streak-05 | P1 | unit | Day with mode Sick pauses the habit | `habitStreak` | Paused day skipped, not a break |
| TODAY-Streak-06 | P1 | unit | Target 3, planned 5, done 3 | `dayState` | 'lit' |
| TODAY-Streak-07 | P1 | unit | Target 3, planned 2, done 2 | `dayState` | 'lit' (needed is min) |
| TODAY-Streak-08 | P1 | unit | Target 'all', planned 0 | `dayState` | 'rest' |
| TODAY-Streak-09 | P1 | unit | Sick pauses all habits | `mainStreak` over that week | Number holds, no increment, no break |
| TODAY-Streak-10 | P1 | unit | Closed days snapshotted, user deletes a habit | `mainStreak` | Unchanged |
| TODAY-Streak-11 | P1 | unit | Closed days snapshotted, target changes 3 to 'all' | `mainStreak` | Unchanged for closed days, today uses 'all' |
| TODAY-Streak-12 | P1 | unit | Habit created today while today is lit | `dayState(today)` | 'lit' stays lit |
| TODAY-Streak-13 | P1 | unit | 7 lit days, freezes 0 | `replay` | freezes 1, litRun 7 |
| TODAY-Streak-14 | P1 | unit | Freezes 2, 7 more lit days | `replay` | freezes 2, no overflow |
| TODAY-Streak-15 | P1 | unit | 1 freeze, 1 missed day | `replay` | Day frozen, freezes 0, streak continues |
| TODAY-Streak-16 | P1 | unit | 1 freeze, 2 missed days in a row | `replay` | No freeze spent, streak 0, best kept |
| TODAY-Streak-17 | P1 | unit | 2 freezes, 2 missed days in a row | `replay` | Both frozen, freezes 0, streak continues |
| TODAY-Streak-18 | P1 | unit | Day frozen, user ticks it before noon next day | `replay` | Freeze refunded (cap 2), day lit |
| TODAY-Streak-19 | P1 | unit | Clock moves back one day after settle | `settle` | No double processing, `settledThrough` unchanged |
| TODAY-Streak-20 | P1 | unit | App unopened for 40 days, 0 freezes | `settle` | Streak 0, one pass, idempotent on second call |
| TODAY-Streak-21 | P1 | unit | Tick then untick day 7 | `best` | Returns to prior best, no celebration state left |
| TODAY-Streak-22 | P1 | unit | Milestone 7 already celebrated for this run | Untick and re-tick | `shouldCelebrate` false |
| TODAY-Streak-23 | P1 | unit | Backfill yesterday makes run 14 | Next app open | One queued celebration for 14 |
| TODAY-Streak-24 | P1 | unit | Habit and main both reach 7 | Tick | Main celebration first, habit after dismiss |
| TODAY-Streak-25 | P1 | unit | 366 day run | `nextMilestone` | 730 (per open question 3 default) |
| TODAY-Streak-26 | P1 | unit | TZ Europe/Berlin, day 2027-03-28 | `addDays('2027-03-27', 1)` and diff | Next day, diff 1 |
| TODAY-Streak-27 | P1 | unit | 2028-02-29 | `addDays('2028-02-28', 1)`, `addDays('2028-03-01', -1)` | '2028-02-29' both ways |
| TODAY-Streak-28 | P1 | unit | Habit `since` today, nothing earlier | `habitStreak` | 0 or 1, never counts earlier days as missed |
| TODAY-Streak-29 | P1 | component | No habits | Render Streak | "Add a habit to start a streak." and a button |
| TODAY-Streak-30 | P1 | component | Tap "Keep it lit with" | Sheet opens, pick "All habits" | Sheet shows three rows, selected row checked, closed days unchanged |
| TODAY-Streak-31 | P1 | component | 24 day streak | Render | Hero label "24 day streak, since 15 November" |
| TODAY-Streak-32 | P1 | component | 7 habits | Render | Strip wraps to two rows, every flame at least 44 high |
| TODAY-Streak-33 | P1 | component | Rest day mode, all paused | Render calendar | Cell label "rest", not "missed" |
| TODAY-Streak-40 | P1 | unit | 3 habits, 1 or 2 or 3 ticked, none planned | Today line | "2 more habits light today." / "1 more habit lights today." / "Lit today. Come back tomorrow." / "Rest day. Your streak holds." |
| TODAY-Streak-41 | P1 | component | 1 of 1 habit open today | Render | Hero line and freeze row "You earn one every 7 lit days" |
| TODAY-Streak-34 | P1 | e2e (Playwright) | Demo on | Open Streak from Main chip | Streak shows same number as chip |
| TODAY-Streak-60 | P1 | unit | Sample data | Each weekday | Day streak 24, today lit |
| TODAY-Skip-01 | P1 | unit | Habit skipped today | `isSkipped` for today and yesterday | True today, false yesterday |
| TODAY-Skip-02 | P1 | unit | Habit run of 3, skipped today, day closes | `habitRun` before and after closing, then tick tomorrow | Run stays 3, then 4 |
| TODAY-Skip-03 | P1 | unit | Same gap with no skip | `habitRun` after the day closes | 0 |
| TODAY-Skip-04 | P1 | unit | Target All, two habits, one skipped | `dayInfo` | Skipped habit not planned, needed 1 |
| TODAY-Skip-05 | P1 | unit | Main streak of 3, only habit skipped today | `mainStreak` next day | Not broken |
| TODAY-Skip-06 | P1 | unit | Skipped, then Undo skip | `unskipHabit` | Habit planned again |
| TODAY-Skip-07 | P1 | unit | Skip twice | `skipHabit` x2 | One live record |
| TODAY-Skip-08 | P1 | unit | Skipped habit, tick it | `tickHabit` | Skip removed |
| TODAY-Skip-09 | P1 | unit | Habit already ticked today | `skipHabit` | No skip written |
| TODAY-Skip-10 | P1 | unit | Habit skipped today | `habitCell` for today | Label "skipped", not missed |
| TODAY-Skip-11 | P1 | unit | Habits store at version 2 | Migrate to 3 | `skips` is `[]`, other keys kept, an existing list kept |

### Celebrate (`src/app/Celebrate.tsx`)
- Purpose: Full-screen flame when a milestone is hit.
- Works today:
  - Big flame with a gentle flicker that respects reduce motion (`Celebrate.tsx:15-23`).
  - Shows the streak number and a line from `celebrateLine` (`Celebrate.tsx:40-43`, `streak.ts:114-124`).
  - Week flames for the habit or the main flame (`Celebrate.tsx:32,44`).
  - "Stay locked in" goes to Main (`Celebrate.tsx:36`).
- Fake or broken today:
  - Trusts the `n` URL param, so any link can show "365" (`Celebrate.tsx:31`). The Habit screen uses this for a future day (item 16).
  - Headline "day pooja streak" (item 38).
  - Fires again after untick and re-tick (item 13).
  - No back route: android back from Celebrate goes to the previous screen and may re-trigger from a stack. No share action.
  - The line "You ate." repeats for 7, 14, 30 and for every non-milestone `n`.
- Spec for real behaviour:
  1. Celebrate only opens from `tickHabit`, from the queued celebrations list on app open, or from the Habit "Preview" button (requirement 6). The `n` param is checked: `n` must be a milestone and must be less than or equal to the real streak, else the screen redirects to Main.
  2. Headline for a habit: "{Short name}, {n} day streak". Main: "{n} day streak". Copy line: keep `celebrateLine`. For non-milestone `n` the line is "{n} days straight. Keep going."
  3. Plural: "1 day" and "n days" everywhere.
  4. Mark `Celebration.shownAt` on first render so a reopen via back stack shows the screen once. After `shownAt` is set, the same `(scope, runStart, n)` redirects to Main.
  5. "Stay locked in" calls `back('Main')` and clears the screen from the stack (`router.dismissTo`). Hardware back does the same.
  6. Habit "See day 30" becomes a preview row: "Day 30 is 6 days away". No full screen. (Replaces item 16. Artboard shows the button, open question 5.)
  7. Reduce motion: no flicker. Haptic success only once, only on native.
  8. A queued celebration also sends no notification. The saved queue is shown at the next app open, once, before Main.
  9. Accessibility: headline has `accessibilityRole="header"` (exists). Button 54 high. Flame decorative, hidden from the reader.
  10. Edge: two queued celebrations show in order main, then habits by streak length.
  11. Edge: milestone reached at 23:59 and screen opened after midnight still shows the right `n` since it is read from the celebration record, not recomputed.
  12. Offline and error: purely local. If the record is missing the screen redirects to Main.
- Data model: reads `Celebration` (owned by Streak).
- Dependencies: reanimated, expo-haptics, expo-router.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Celebrate-01 | P1 | unit | Habit streak 6, param n=30 | Open Celebrate | Redirects to Main |
| TODAY-Celebrate-02 | P1 | unit | Real streak 7, param n=7 | Open | Shows 7 |
| TODAY-Celebrate-03 | P1 | component | Habit short "Pooja", n=7 | Render | Headline "Pooja, 7 day streak" |
| TODAY-Celebrate-04 | P1 | component | n=1 | Render | "1 day streak" |
| TODAY-Celebrate-05 | P1 | component | Celebration already `shownAt` | Open | Redirects to Main |
| TODAY-Celebrate-06 | P1 | component | Reduce motion on | Render | No animated style applied |
| TODAY-Celebrate-07 | P1 | component | Tap "Stay locked in" | Press | Main is shown, Celebrate is not in the stack |
| TODAY-Celebrate-08 | P1 | e2e (Playwright) | Demo on, ticking day 6 habit to 7 | Tick | Celebrate opens once, second tick after untick does not |
| TODAY-Celebrate-09 | P1 | unit | Two queued celebrations | App open | Main first, then habit |
| TODAY-Celebrate-10 | P1 | component | Font scale 2 | Render | Number and line wrap, button visible |
| TODAY-Celebrate-11 | P1 | e2e (Maestro) | Seeded 6 day run | Tick last habit | Haptic and screen, "Stay locked in" returns to Today |

### Brief (`src/app/Brief.tsx`)
- Purpose: Morning plan and night review, computed from the day's data.
- Works today:
  - Segment switch Morning and Night, default by clock (`Brief.tsx:22`).
  - Morning lines: next two habits, today's event, a Person reminder due, tomorrow's birthday (`Brief.tsx:38-46`).
  - Night lines: streak lit or not, open habits, water left, tomorrow's first habit (`:47-55`).
  - Header sub shows the date or "x of y done" (`:58`).
- Fake or broken today:
  - Not computed from tasks, medicine, calls or water in the morning (item 23, 24).
  - No notification at 6:00 am or at night (item 25).
  - Buttons only navigate (`:63`).
  - Line keys are the line text, so identical lines collide (`:61`).
  - Plural bug, hard-coded 6:30 cutoff, list-order sort (items 17, 24).
  - "some point today" for all-day events reads oddly (`:42`).
  - Default segment uses a fixed 15:00 cutoff.
- Spec for real behaviour:
  1. **Pure builder.** `buildBrief(part, input, now) -> { title, sub, lines, cta }`. `input` is a snapshot from the stats layer. No store reads inside the builder. Lines are `{ id, text, to?, params? }`. A line with `to` is tappable.
  2. **Segment.** Morning before 15:00 local, Night from 15:00. Route param `part` overrides. Opening from the morning notification forces Morning. From the night one, Night.
  3. **Morning lines, in priority order, max 5.**
     - M1 Mode: if mode is not Normal, "Travel day. Gym and office rest." (Mode name plus SUB text from Modes). Skip for Normal.
     - M2 Habits: planned and not done, time >= now, sorted by time. One: "{Name} at {h:mm}." Two or more: "{A} at {h:mm}, then {b lowercase}." If none remain, skip. At 6:00 am with the artboard data: "Gym at 7:00, then office." (Wake and Pooja are earlier.) Rule: show the first two upcoming after now. Before wake time `now` is treated as the wake habit time.
     - M3 Events: up to 2 of today's events, timed: "{Title} at {h:mm am}." All day: "{Title} is on today."
     - M4 Tasks: main quest open: "Main quest: {title}, {k} steps left." Else due today count > 0: "{n} task due today." or "{n} tasks due today." Overdue count > 0 appends "{m} late." (New copy.)
     - M5 Medicine: next dose today from the medicine store: "{Name} at {h:mm am}." Only when a dose is saved. Never calculates a dose.
     - M6 People: top overdue call by days past gap: "{Name} thinks you ghosted {them or her or him}." (Squad provides pronoun if the user filled it, else "them".)
     - M7 Birthdays: "{Name} turns a year older at midnight." for tomorrow's birthday. Today's birthday: "It's {Name}'s birthday today." 29 February people use their chosen date (28 Feb or 1 Mar) in non-leap years.
     - M8 Water: skip unless water goal exists: "{x} of {goal} litres so far." only after 12:00.
     - M9 Empty: if no lines, "Clear day. Make it count." If there are no habits at all: "Nothing planned yet. Add a habit." with cta "Add a habit".
  4. **Night lines, max 5.**
     - N1 Streak: lit: "Streak is lit. {n} {day or days} strong." Not lit, needed-done = k: k=1 "Streak is not lit yet. One more tick." k>1 "Streak is not lit yet. {k} more ticks." Rest day: "Rest day. Streak is safe." Not lit and a freeze is in hand: append "A freeze has your back."
     - N2 Open habits: "{A}, {b} and {c} are still open." One open: "{A} is still open." More than 3: "{A}, {b} and {n-2} more are still open." Only habits scheduled today.
     - N3 Tasks and reminders: open tasks due today n>0: "{n} task still due." or "{n} tasks still due." Reminders not ticked and due today: "{n} reminder not ticked."
     - N4 Water: left = max(0, goal - drunk). "{x} litres of water to go." where x is the left value in litres with up to 2 decimals and "litre" when exactly 1. Done: "Water goal done."
     - N5 Medicine: doses logged vs saved today, if the medicine store has doses: "{n} dose still open." Never suggests.
     - N6 Tomorrow: first of habits and events tomorrow by time: "Tomorrow starts at 6:00 am." If an event comes first: "Tomorrow starts with {title} at {time}."
     - Header sub: "{done} of {planned} done" counted on habits scheduled today.
  5. **CTA.** Morning "Let's go" and Night "Log off" go to Main. Pressing records a `BriefLog` for the part and day (once per day per part). Night also writes `reviewedOn` that stats and Report read ("Reviewed 5 of 7 nights").
  6. **Notifications.** Two alarm kinds `brief` with `part: 'morning' | 'night'`. Defaults: morning at the wake habit's time or 6:00 am, night at 9:30 pm. Body is static ("Your plan for today is ready." and "Close out your day.") because the system sends it with the app closed. Content is computed on open. Tap opens Brief with `part`. Ping kind `brief` (P4 adds the kind, P1 uses `streak` temporarily).
  7. **Live update.** The Brief recomputes on focus, on day change and on store change. Ticking a habit from a line tap (M2) updates in place.
  8. **Keys.** Use `line.id`. Duplicate text is allowed.
  9. **Edge cases.** Midnight rollover while open: the screen re-renders with the new day. Time zone change: lines recompute with the new `now`. A user with 100 tasks gets counts only. A very long event title wraps. Names are first names only and never truncated. Mode Sick and Travel: habits paused so M2 is empty and N2 is empty.
  10. **Empty state.** No data at all: "Nothing here yet. Add a habit or a task." with an "Add a habit" button, no filler hero lines.
  11. **Accessibility.** Header, segment (radio group), lines read in order, each tappable line is a link. Hero text 22 on lavender keeps AA contrast.
  12. **Offline.** All local.
  13. **Errors.** If a stats selector throws, drop that line and log the error. The screen never crashes.
- Data model:
```ts
type BriefLog = Rec & { day: DayKey, part: 'morning' | 'night', openedAt: string }
type BriefLine = { id: string, text: string, to?: string, params?: Record<string, string> }
```
  `BriefLine` is derived, never stored.
- Dependencies: `src/lib/stats.ts`, `habits`, `tasks`, `calendar` (events), `squad` (birthdays, calls overdue), `water`, `medicine`, alarms feature for the Brief kind.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Brief-01 | P1 | unit | Habits Gym 7:00, Office 10:00, now 06:05 | `buildBrief('morning')` | First line "Gym at 7:00, then office." |
| TODAY-Brief-02 | P1 | unit | Same habits, listed in reverse order | Build | Same line (sorted by time) |
| TODAY-Brief-03 | P1 | unit | Now 15:00, Gym 7:00 done | Build morning | No habit line |
| TODAY-Brief-04 | P1 | unit | One planned habit left | Build | "{Name} at {h:mm}." |
| TODAY-Brief-05 | P1 | unit | Main quest with 5 steps, 2 done | Build morning | "Main quest: {title}, 3 steps left." |
| TODAY-Brief-06 | P1 | unit | 1 task due today | Build | "1 task due today." singular |
| TODAY-Brief-07 | P1 | unit | Overdue calls top person Asha, no pronoun | Build | "Asha thinks you ghosted them." |
| TODAY-Brief-08 | P1 | unit | Birthday tomorrow for Rohan | Build morning | "Rohan turns a year older at midnight." |
| TODAY-Brief-09 | P1 | unit | Birthday on 29 Feb, year 2027, chosen date 28 Feb | Build on 2027-02-27 | Line "turns a year older at midnight" |
| TODAY-Brief-10 | P1 | unit | Birthday today | Build morning | "It's Rohan's birthday today." |
| TODAY-Brief-11 | P1 | unit | No data, no habits | Build morning | "Nothing planned yet. Add a habit." and cta "Add a habit" |
| TODAY-Brief-12 | P1 | unit | Day lit, streak 1 | Build night | "Streak is lit. 1 day strong." |
| TODAY-Brief-13 | P1 | unit | Day lit, streak 24 | Build night | "Streak is lit. 24 days strong." |
| TODAY-Brief-14 | P1 | unit | Needed 3, done 2 | Build night | "Streak is not lit yet. One more tick." |
| TODAY-Brief-15 | P1 | unit | Needed 3, done 0, one freeze | Build night | "Streak is not lit yet. 3 more ticks. A freeze has your back." |
| TODAY-Brief-16 | P1 | unit | Rest day | Build night | "Rest day. Streak is safe." |
| TODAY-Brief-17 | P1 | unit | Open habits Office, Read | Build | "Office and read are still open." |
| TODAY-Brief-18 | P1 | unit | 5 open habits | Build | "A, b and 3 more are still open." |
| TODAY-Brief-19 | P1 | unit | Goal 2500, drunk 1250 | Build night | "1.25 litres of water to go." |
| TODAY-Brief-20 | P1 | unit | Goal 2500, drunk 1500 | Build night | "1 litre of water to go." |
| TODAY-Brief-21 | P1 | unit | Goal met | Build | "Water goal done." |
| TODAY-Brief-22 | P1 | unit | Tomorrow first habit 6:00, event 5:30 | Build night | "Tomorrow starts with {event} at 5:30 am." |
| TODAY-Brief-23 | P1 | unit | 8 candidate lines | Build | Exactly 5 lines, priority order kept |
| TODAY-Brief-24 | P1 | component | Two lines with the same text | Render | No key warning, both shown |
| TODAY-Brief-25 | P1 | component | Clock 14:59 then 15:00 | Open without param | Morning then Night |
| TODAY-Brief-26 | P1 | component | Param part=night at 08:00 | Open | Night segment |
| TODAY-Brief-27 | P1 | component | Press "Log off" | Press twice same day | One `BriefLog` for night and Today opens |
| TODAY-Brief-28 | P1 | component | Tap a habit line | Press | Habit ticked, line disappears |
| TODAY-Brief-29 | P1 | unit | Selector throws | Build | That line is dropped, rest render |
| TODAY-Brief-30 | P1 | unit | Mode Sick, all paused | Build both | No habit lines, mode line present on morning |
| TODAY-Brief-31 | P1 | e2e (Maestro) | Morning Brief alarm at 06:00, emulator clock set, app killed | Tap the notification | Brief opens on Morning |
| TODAY-Brief-32 | P1 | e2e (Playwright) | Demo on | Open Brief, switch to Night | Lines match computed values for the seeded day |
| TODAY-Brief-33 | P4 | component | Screen reader | Focus lines | Lines read in order, links announced |

### Modes (`src/app/Modes.tsx`)
- Purpose: Pick the day mode (Normal, Travel, Sick, Fasting, Holiday) and how long it lasts.
- Works today:
  - Five radio rows with sub text (`Modes.tsx:8-14,24`).
  - Setting a mode spreads `modeDays` from today to the end day and clears future days (`today/store.ts:20-26`).
  - A mode past its end falls back to Normal (`store.ts:37-40`).
  - Row to Brief and a note about medicine (`Modes.tsx:25-29`).
- Fake or broken today:
  - "Ends" cycles four values on tap, no picker, and "In 3 days" is 2 days ahead (`store.ts:7`).
  - Switching to Normal or ending a mode erases future paused days but keeps past `modeDays` forever, no cap on growth (`store.ts:23`).
  - Mode changes do not touch alarms. SCOPE: "Reminders adapt". Sick should silence gym alarms. Nothing does.
  - The copy "Streaks pause. They never die." is a promise: freezes plus pauses can still end a streak when habits are not paused by the chosen mode (Fasting pauses nothing by default).
  - A mode chosen at 11 pm "Tonight" covers 1 hour.
  - Mode is global, not per day. No calendar view.
  - "Medicine alarms stay on unless you turn them off" gives no way to turn them off here.
- Spec for real behaviour:
  1. **Ends options** are a picker row group: "Tonight", "Tomorrow night", "In 3 days", "In a week", "Pick a date". The first four map to end days 0, 1, 2, 6 as now. The label "In 3 days" means three calendar days including today (end day = today + 2). Copy stays as the artboard. "Pick a date" uses the date picker (P1, adds a row not on the artboard, open question 6).
  2. **Night boundary.** "Tonight" means until local midnight. After 22:00 the sub text under Ends reads "Ends in {n} hours". Mode end uses day keys, so DST needs no special case.
  3. **Spans.** Store `ModeSpan { from, to, mode }` as records, not `modeDays` map entries. `modeFor(day)` reads spans. Past spans are kept for history (the streak replay needs them). Changing today's mode ends the current span yesterday and starts a new one.
  4. **Alarm effects (P1).** Alarms with a `habitId` are skipped on days where the habit is paused. Alarms of ping `medicine` and `wish` always ring. Fasting adds nothing yet. Alarm reconcile runs when the mode changes.
  5. **Notification on end.** Optional. When a Sick or Travel span ends, ping at 8:00 am the day after: "Sick mode ended. Back to normal?" with a tap to open Modes. Ping kind `streak` for P1. Open question 6 asks if this is wanted.
  6. **Confirmation.** Choosing Sick or Travel for 3 or more days shows a one line confirm: "Pause {n} habits for {x}?" with Cancel and Pause. Normal needs no confirm.
  7. **Edge cases.** Ending on a past day is impossible. Mode set at 23:58 and midnight passes: the span still covers the chosen end day. Time zone change: spans are day keys, so travelling east may drop the first hours of the new day into the old span until `useDayKey` ticks.
  8. **Empty state.** None needed, five fixed rows.
  9. **Accessibility.** Radio group role, each row 44 or more, the selected state announced.
  10. **Offline.** Local.
- Data model:
```ts
type ModeSpan = Rec & { mode: Mode, from: DayKey, to: DayKey, reason: 'user' | 'auto' }
```
- Dependencies: `habits` (pauseIn), `alarms` reconcile, date picker (P1).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Modes-01 | P1 | unit | Today 2026-12-10, Sick, end "In 3 days" | `modeFor` | Sick on 10, 11, 12, Normal on 13 |
| TODAY-Modes-02 | P1 | unit | Sick span active | Change to Normal | Current span ends yesterday, future days Normal, past days still Sick |
| TODAY-Modes-03 | P1 | unit | Sick tonight | Day rolls over | Mode Normal on the new day |
| TODAY-Modes-04 | P1 | component | Choose Sick, end "In a week" | Confirm | Confirm text "Pause 3 habits for a week?" then span saved |
| TODAY-Modes-05 | P1 | component | Choose Normal | Tap | No confirm |
| TODAY-Modes-06 | P1 | component | Tap Ends | Open | Picker rows listed with "Pick a date" |
| TODAY-Modes-07 | P1 | unit | Habit alarm, mode pauses habit | Reconcile | No notification scheduled for that day |
| TODAY-Modes-08 | P1 | unit | Medicine alarm in Sick mode | Reconcile | Still scheduled |
| TODAY-Modes-09 | P1 | component | Screen reader | Focus a row | Reads "Sick, Only medicine, water and rest, selected" |
| TODAY-Modes-10 | P1 | component | Normal mode | Render, pick Sick | No Ends row in Normal; Ends appears once a mode is on |
| TODAY-Modes-10 | P1 | e2e (Playwright) | Demo on | Pick Sick, return to Main | Main shows "Sick day" and paused habits message |
| TODAY-Modes-11 | P1 | unit | Sick span from 2026-12-31 to 2027-01-01, and a second span ending 2026-12-31 | `modeFor('2027-01-01')` | Sick for the first span. Normal when only the second span exists |

### Routine (`src/app/Routine.tsx`)
- Purpose: List of all habits (The grind). Reorder by hold and drag, open a habit, add one.
- Works today:
  - Lists every habit with days and time, header count with plural (`Routine.tsx:13-16`).
  - Drag reorder with PanResponder, plus screen reader Move up and Move down actions (`DragRows.tsx:25-48`, `Routine.tsx:17`).
  - Plus button to HabitAdd (`Routine.tsx:13`).
- Fake or broken today:
  - No empty state, empty card renders nothing (`Routine.tsx:14`).
  - Paused or non-counting habits look the same as active ones.
  - Order only affects Routine, Main sorts by insertion order (`index.tsx:65`).
  - Reorder persists to an array index with no `order` field: sync would conflict (`habits/store.ts:95-101`).
  - Long press is the only way to start reorder and it is not discoverable except the note below.
  - The `Done` button appears only while editing, with no way to cancel a mid-drag.
  - `trail` is capped at 55% width and wraps (fine). Sub shows days only, not streak or alarm.
- Spec for real behaviour:
  1. Empty state: "No habits yet. Tap + to add one." plus a button "Add a habit". Starter suggestions (Wake up, Gym, Read, Water) appear as chips under the text only on first run. Chips create the habit with default time and no alarm.
  2. Rows show name, days text, time. Paused-today habits show sub "Paused today". Habits with `counts` false show "Not counted".
  3. Order is stored as `order` (float rank) so a move writes one record. Main and Brief sort by time, Routine by `order`.
  4. Drag keeps the current behaviour. Accessibility actions stay.
  5. Archived habits (soft deleted) do not appear. P1 adds "Archived" row at the bottom when any exist, opening a list with Restore.
  6. Header sub "{n} habit" or "{n} habits" via the shared plural helper.
  7. Edge: 100 habits use a virtualised list and the drag disables above 60 with Move up and down actions only.
  8. Offline and loading: local.
  9. Accessibility: row label `${name}, ${days}, ${time}` (exists). Plus button label "Add habit" 44 pt (exists).
- Data model: `Habit` (see Streak). `order: number`.
- Dependencies: DragRows, habits store.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Routine-01 | P1 | component | No habits | Render | "No habits yet. Tap + to add one." and starter chips |
| TODAY-Routine-02 | P1 | component | Tap chip "Gym" | Press | Habit Gym created, no alarm created |
| TODAY-Routine-03 | P1 | component | 1 habit | Render | Header sub "1 habit" |
| TODAY-Routine-04 | P1 | unit | Move habit index 0 to 2 | `moveHabit` | Only the moved record gets a new `order` and `updatedAt` |
| TODAY-Routine-05 | P1 | component | Screen reader, row 1 | Action Move down | Row moves, announcement made |
| TODAY-Routine-06 | P1 | component | Habit paused today | Render | Sub "Paused today" |
| TODAY-Routine-07 | P1 | component | Archived habit exists | Render | "Archived" row at bottom, Restore returns it |
| TODAY-Routine-08 | P4 | component | 100 habits | Render | Virtualised, drag disabled above 60 |
| TODAY-Routine-09 | P1 | e2e (Playwright) | Demo on | Reorder via keyboard actions | Main list order follows time, Routine follows new order |

### Habit (`src/app/Habit.tsx`)
- Purpose: One habit: streak, best, month score, calendar, alarm link, fix yesterday.
- Works today:
  - Streak, best (`max(h.best, n)`) and month percentage (`Habit.tsx:43-44,66-67`).
  - Month calendar with done, missed, rest, paused and freeze labels (`Habit.tsx:71`, `streak.ts:93-101`).
  - Alarm row with "N min before", "At start", Off or Add (`Habit.tsx:25-29,74`).
  - "Fix yesterday until noon" ticks yesterday if scheduled and before noon (`Habit.tsx:46,75`).
  - "Habit not found" screen (`Habit.tsx:39-41`).
- Fake or broken today:
  - "See day 30" fake celebration (item 16).
  - `best` is stored and inflates on mis-taps (item 13).
  - `monthScore` and `monthSub` duplicate the same math (`streak.ts:77-88`, `Habit.tsx:48-54`).
  - Fix yesterday has no feedback, no undo, and only one day back. Yesterday frozen: the freeze is not refunded.
  - "this month" percent shows 0% for a habit created today.
  - No way to tick today here. No way to untick yesterday.
  - Tapping a calendar day does nothing.
  - Month sub "Gym: 6 of 7 so far. Sundays rest" uses `short` which is the first word of the name, so "Paath pooja" shows "Paath" (`HabitAdd.tsx:39`).
- Spec for real behaviour:
  1. Stats read from the replay: `now` streak, `best`, `this month` percent. A habit with no planned days yet this month shows "No data" under the percentage ("0%" is wrong).
  2. Top card has a tick button for today ("Done today" / "Mark done") so the habit can be ticked here. 44 pt.
  3. Calendar: tapping a past day within the fix window (yesterday before noon) ticks it. Other past days are read-only and show a tip: "Fix yesterday until noon today." (existing row copy).
  4. Fix yesterday: ticks with `source: 'backfill'`, shows snackbar "Yesterday ticked. Undo". If yesterday was frozen, the freeze is refunded and the snackbar reads "Yesterday ticked. Freeze back". Not offered when the habit was not scheduled yesterday, is paused, or after 12:00 local.
  5. Remove "See day {next}" (replace with a non-tappable line "Day {next} is {k} days away"). Open question 5 if the owner wants the preview animation kept.
  6. Alarm row: trail "At start", "10 min before", "Off", "Add". Add opens AlarmEdit at the habit's own time (owner, 13 Dec: same time as the habit). No habit alarm exists by default.
  7. Header: name wraps, sub "{days}, {time}".
  8. `short` is user-editable in HabitAdd ("Short name", max 8 characters, default the first word).
  9. Edge: habit created today shows best 0 or 1, month "No data" until a planned day closes.
  10. Edge: habit archived while viewing: the screen shows "Habit not found" with back to The grind.
  11. Edge: deleted habit link from a notification opens "Habit not found" and a button "Back to Today".
  12. Accessibility: stat blocks read "24 days now", "41 best", "86 percent this month".
  13. Offline: local.
- Data model: `Habit`, `HabitTick`.
- Dependencies: streak replay, alarms store, snackbar helper (P4 shared), expo-router params.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Habit-01 | P1 | unit | Habit created today | `monthScore` | `planned 0`, percent null and UI "No data" |
| TODAY-Habit-02 | P1 | component | Habit streak 6 | Render | No "See day" button, line "Day 7 is 1 day away" |
| TODAY-Habit-03 | P1 | component | 11:59, yesterday scheduled | Tap Tick yesterday | Tick saved, snackbar with Undo |
| TODAY-Habit-04 | P1 | component | 12:00, yesterday scheduled | Render | No tick action, row shows no trail |
| TODAY-Habit-05 | P1 | unit | Yesterday frozen, user ticks it | Backfill | Freeze refunded, `freezes` +1 capped at 2 |
| TODAY-Habit-06 | P1 | component | Habit not scheduled yesterday | Render | No fix action |
| TODAY-Habit-07 | P1 | component | Tap Undo | Press | Yesterday unticked, freeze re-spent if refunded |
| TODAY-Habit-08 | P1 | component | Habit with no alarm | Render | Alarm trail "Add" and opens AlarmEdit with `habit` param |
| TODAY-Habit-09 | P1 | component | Habit archived | Open by id | "Habit not found" and "Back to Today" button |
| TODAY-Habit-10 | P1 | component | Name "Paath pooja", short "Pooja" | Render calendar sub | "Pooja: 4 of 5 so far." |
| TODAY-Habit-11 | P1 | component | Tap the today tick button | Press | Today ticked, flame lit, streak +1 |
| TODAY-Habit-30 | P1 | component | Open habit with an alarm | Render, Skip today | Skip explained before; alarm row shows its time; after skip the streak-holds note |
| TODAY-Habit-12 | P1 | e2e (Playwright) | Demo on | Open Habit from Streak strip | Streak number equals strip number |
| TODAY-Habit-13 | P4 | component | Screen reader | Focus stats | "24 days now" etc |

### HabitAdd (`src/app/HabitAdd.tsx`)
- Purpose: Create or edit a habit: name, time, days, alarm, pause modes, counts toward flame, icon.
- Works today:
  - Name card, time and day pills, save disabled until a name and one day exist (`HabitAdd.tsx:36-47`).
  - Edit mode fills fields and has Delete (`:27-32,67`).
  - Optional alarm on create at 10 minutes before (`:44-46,55`).
  - Pause in chips toggle (`:57,61-66`), counts toggle (`:58`), icon cycles (`:59`).
- Fake or broken today:
  - Time is a stepper (item 6).
  - Icon cycles by tap with no preview, seven icons only.
  - `short` is auto from the first word and not editable (`:39`).
  - Save calls `back('Routine')` before the alarm is saved, so a failed alarm is silent (`:43-46`).
  - Editing a habit's days, time or `counts` rewrites history (item 12).
  - Delete has no confirm and erases the history (item 29). Uses `router.dismissTo` then removes (`:67`).
  - Duplicate names allowed. Name length unbounded.
  - Default sub "Edit uses this screen too" on the new screen is dev copy shown to users (`:50`). Artboard copy, but it reads as a note to engineers. Open question 8.
  - Row "Pause in" has `to: 'Modes'` but toggles chips instead (`:57`).
  - The row Alarm on a new habit toggles "10 min before" on and off with no way to choose the time here.
- Spec for real behaviour:
  1. Name: required, trimmed, max 40 characters, wraps. Duplicate name of an active habit shows "You already have a habit called {name}." and still allows save.
  2. Time: tap the big time to open the native time picker (12 or 24 hour by phone setting). The minus and plus buttons stay as 5 minute nudges. Label "Time".
  3. Days: pills as now. At least one required. Under the pills: `{n} days a week. Rest days never break the streak.` (artboard).
  4. Alarm: on a new habit the row opens a small choice: "No alarm", "At start", "10 min before", "30 min before". Default "No alarm". Selecting one creates the alarm through the alarm contract on save. On edit the row opens AlarmEdit.
  5. Pause in: tapping expands the chips (current). Label under: "Days in these modes skip this habit. The streak waits for you." (exists).
  6. Counts toward day streak: toggle. When turned off for the last counting habit, a one line warning "No habit counts. Your flame stays gray." appears.
  7. Icon: row opens a 7-icon chooser grid, not a cycle.
  8. Short name: appears under the name card as a small field "Short name (shown on Streak)" with default first word, max 8 characters.
  9. Save: awaits the habit write, then the alarm, then navigates. If the alarm fails (permission denied) the habit is saved and a banner on Routine says "Habit saved. Alarm needs notification access." with Open settings.
  10. Edit takes effect from today. Past days keep their snapshot. A change of `days` that removes today's weekday after ticks exist keeps today's tick.
  11. Delete: confirm sheet "Delete {name}? Its {n} days of history go to Archived. You can restore it." with Cancel and Delete. Delete archives. Permanent delete exists only in Archived with a second confirm.
  12. Cancel with unsaved changes asks "Discard changes?" only when the form is dirty.
  13. Edge: a habit with `activeFrom` tomorrow when today is lit (Streak S4).
  14. Edge: very long name wraps in the NameCard without a character counter overlap.
  15. Edge: creating a habit at 23:59 sets `activeFrom` today.
  16. Accessibility: each row labelled with its value, pills are checkboxes (exists), Save is a button 44 pt, errors announced.
  17. Offline: local.
- Data model: `Habit` (Streak) and a linked `Alarm` (Alarms) via `habitId`.
- Dependencies: `@react-native-community/datetimepicker` (P1), alarm actions, snackbar helper.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-HabitAdd-01 | P1 | component | Empty name | Render | Save disabled |
| TODAY-HabitAdd-02 | P1 | component | Name 41 characters | Type | Input capped at 40 |
| TODAY-HabitAdd-03 | P1 | component | All days off | Render | Save disabled |
| TODAY-HabitAdd-04 | P1 | component | Existing "Gym" | Type "Gym" | Duplicate warning shown, Save enabled |
| TODAY-HabitAdd-05 | P1 | component | Tap time | Press | Native time picker opens (mock) and sets 06:50 |
| TODAY-HabitAdd-06 | P1 | component | Time 06:50, tap plus | Press | 06:55 |
| TODAY-HabitAdd-07 | P1 | component | Choose "10 min before", save | Save | Habit saved, alarm created at 06:40 on same days |
| TODAY-HabitAdd-08 | P1 | component | Choose "No alarm", save | Save | No alarm record created |
| TODAY-HabitAdd-09 | P1 | component | Notifications denied | Save with alarm | Habit saved, banner on Routine says "Alarm needs notification access." |
| TODAY-HabitAdd-10 | P1 | component | Edit habit with 30 closed days | Change days | Closed day snapshots unchanged |
| TODAY-HabitAdd-11 | P1 | component | Tap Delete | Open sheet | Text includes number of history days, Cancel works |
| TODAY-HabitAdd-12 | P1 | component | Confirm Delete | Press | Habit archived, ticks kept, appears in Archived |
| TODAY-HabitAdd-13 | P1 | component | Dirty form, tap Cancel | Press | "Discard changes?" shown |
| TODAY-HabitAdd-14 | P1 | component | Turn off counts for only habit | Toggle | Warning line "No habit counts. Your flame stays gray." |
| TODAY-HabitAdd-15 | P1 | component | Short name field | Type 9 chars | Capped at 8 |
| TODAY-HabitAdd-16 | P1 | e2e (Maestro) | Android emulator | Add Gym 7:00 with alarm, wait for 06:40 | Notification arrives (system clock set) |
| TODAY-HabitAdd-17 | P1 | e2e (Playwright) | Fresh web build | Add habit then open Main | Habit shows in the list |
| TODAY-HabitAdd-18 | P4 | component | Screen reader | Focus pills | Each reads weekday and checked state |

### Todo (`src/app/Todo.tsx`)
- Purpose: Tasks, work to finish. A main quest on top, side quests below, split by To do and Done.
- Works today:
  - Main quest hero with due word and step progress (`Todo.tsx:43-55`).
  - Seg To do and Done (`Todo.tsx:13,56`).
  - Tap toggles, long press opens (`Todo.tsx:20`).
  - Empty copy "Nothing left. You ate." and "Nothing done yet. Tick one." (`:60`).
  - Header "n to do, plus 1 main quest" (`:42`).
- Fake or broken today:
  - Tap ticks, long press opens (item 26). No undo.
  - Seeded tasks (item 2).
  - Ticking a task with steps does not tick its steps and unticking a step resets `done` (`tasks/store.ts:130,141`).
  - Overdue tasks show only a date like "3 Dec", no flag (`dates.ts:50-57`).
  - Done tasks never clear, no archive, no date done. Done list grows forever and is unsorted.
  - Sorting: no order by due or priority. Priority has no visual signal.
  - A done main quest drops into the side list silently (`Todo.tsx:35-36`).
  - Header uses `open` for non-main only while Main uses all (item 19).
  - The note "Side quests. Tick one and it moves to Done." stays even when empty.
  - Ticking does not cancel the linked reminder (item 10).
- Spec for real behaviour:
  1. Tap on a row opens TodoEdit. The circle on the left (44 pt hit area) toggles done. Long press is removed. Row `accessibilityRole` is button, the circle is a checkbox with its own label "Mark {title} done".
  2. Undo: toggling shows a snackbar "{title} done. Undo" for 4 seconds.
  3. Sort To do: overdue first, then due soonest, then priority High to Low, then created order. No due date goes last. Done: most recent first by `doneAt`.
  4. Overdue: due date before today and not done shows the due word in the sub color with text "Late, {n}d" (not danger red, that token is for emergencies). Today shows "Today".
  5. Priority: High shows a small "High" text in the row sub after the project. Low and Medium show nothing.
  6. Completing a task with steps ticks all steps. Unticking a task unticks none and keeps step state, and reopens the task. Ticking the last step completes the task. Unticking any step reopens it.
  7. Completing a task cancels its reminder's pending notifications. Reopening restores them if still in the future.
  8. Main quest: only one open at a time. When the main quest is completed, show a one time hero "Main quest done. You ate." then it moves to Done. The next main quest must be picked by the user. The header sub says "{n} to do" when no main exists, and "{n} to do, plus 1 main quest" otherwise, where n excludes the main quest. Main screen shows `n + 1` as "open" with the same wording `{open} open` (both read `tasksOpen`, TODAY-Main-08).
  9. Empty states: To do tab with no tasks at all: "No tasks yet. Tap + to add one." With tasks all done: "Nothing left. You ate." Done tab empty: "Nothing done yet. Tick one." Remove the Note when the list is empty.
  10. Done tab has "Clear done" button when more than 10 done tasks. It archives tasks done more than 7 days ago (soft delete). Confirm sheet.
  11. Edge: due date in another time zone. Due is a `DayKey`. After the phone's zone changes, "Today" is the new local today.
  12. Edge: 1000 tasks use a virtualised list.
  13. Edge: long title wraps, project wraps under it.
  14. Offline: local. P2 sync merges by record.
  15. Accessibility: hit areas 54 rows, circle 44, snackbar announces and is dismissible.
- Data model:
```ts
type Todo = Rec & { title: string, project: string, estimateMin: number | null, due: DayKey | null, priority: 'Low' | 'Medium' | 'High', main: boolean, steps: Step[], doneAt: string | null, reminderId: string | null, noteId: string | null, order: number }
type Step = { id: string, title: string, doneAt: string | null }
```
  Steps live inside the task record. Two phones editing different steps of one task resolve by last write on the whole task (P2 open question 9).
- Dependencies: tasks store, alarms (cancel reminder), notes store (link), snackbar helper, stats.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Todo-01 | P1 | component | Fresh install | Render | "No tasks yet." with an "Add a task" button |
| TODAY-Todo-02 | P1 | component | A task | Tap the row | TodoEdit opens, task not ticked |
| TODAY-Todo-03 | P1 | component | A task | Tap the circle | Ticked and snackbar with Undo |
| TODAY-Todo-04 | P1 | component | Snackbar | Press Undo | Task open again |
| TODAY-Todo-30 | P1 | component | Box at top | Type, Enter | Task added, toast with Undo, box clears |
| TODAY-Todo-31 | P1 | component | Box at top | Add button, empty then typed | Empty files nothing; typed files one |
| TODAY-Todo-05 | P1 | unit | Tasks: due tomorrow Low, due today High, no due, overdue | Sort | Overdue, today, tomorrow, no due |
| TODAY-Todo-06 | P1 | component | Task due 3 days ago | Render | Sub shows "Late, 3d" |
| TODAY-Todo-07 | P1 | unit | Task with 3 steps, 1 done | Complete task | All 3 steps done |
| TODAY-Todo-08 | P1 | unit | Done task with steps | Untick one step | Task reopens |
| TODAY-Todo-09 | P1 | unit | Last step ticked | `toggleStep` | Task done and doneAt set |
| TODAY-Todo-10 | P1 | unit | Task with reminder | Complete | Reminder notifications cancelled |
| TODAY-Todo-11 | P1 | unit | Completed task with future reminder | Reopen | Reminder rescheduled |
| TODAY-Todo-12 | P1 | component | Main quest completed | Render | One-time message, quest moves to Done |
| TODAY-Todo-13 | P1 | unit | 4 side tasks plus main | `tasksOpen` and header | open 5, header "4 to do, plus 1 main quest" |
| TODAY-Todo-14 | P1 | component | 12 done tasks | Tap Clear done and confirm | Only tasks done over 7 days ago archived |
| TODAY-Todo-15 | P1 | component | Done tab empty | Render | "Nothing done yet. Tick one." |
| TODAY-Todo-16 | P1 | component | Title 120 chars, font scale 2 | Render | Wraps, circle stays 44 |
| TODAY-Todo-17 | P1 | e2e (Playwright) | Demo on | Create task, tick it, see in Done | Moves between tabs |
| TODAY-Todo-18 | P4 | component | 1000 tasks | Render | Virtualised list under 100 ms to first paint |
| TODAY-Todo-19 | P4 | component | Screen reader | Focus a row | Reads title, project, due, priority, state |

### TodoEdit (`src/app/TodoEdit.tsx`)
- Purpose: Create a task or edit one: steps, progress, due, priority, project, reminder, linked note, main quest.
- Works today:
  - New task flow with Save, existing tasks save live (`TodoEdit.tsx:33-35,52-56`).
  - Steps: add, tick, progress bar and sub text (`:36-51,64-71`).
  - Due via chips, priority cycle, project text (`:73-83`).
  - Remind me row opens RemindEdit with `task` or `id` (`:77`).
  - Main quest toggle at create (`:84`).
  - Title can be prefilled by `title` param (`:23,27`).
- Fake or broken today:
  - Items 7, 27, 28, 29 above.
  - Estimate field exists in data but has no control (`tasks/store.ts:17`).
  - Project is a free text field that saves on every keystroke so "Home" and "home" become different projects (`:75`).
  - Stored task edits save live but a new task uses Save: Cancel on new is just back and discards without a warning.
  - Step add commits on blur, so tapping Save after typing a step may lose focus order (`:68`).
  - No step delete, rename or reorder.
  - Saving a new task with a reminder is impossible until it exists (`:76`).
  - Delete task leaves its reminder alive (item 10).
- Spec for real behaviour:
  1. Title required, trimmed, max 120. A new task with an empty title cannot Save.
  2. Steps: each row has tick, text (tap to edit inline), delete (swipe or accessibility action "Delete step"), drag handle for reorder. Add step field at the bottom. Enter adds another step. Max 50 steps.
  3. Progress bar and sub as today. All steps done: "All steps done. You ate." Main: "Main quest complete. You ate."
  4. Due: row opens the native date picker (Android `DateTimePickerAndroid`, web `<input type="date">`). A "None" clear button inside the sheet. Quick chips Today, Tomorrow, Next week stay above the picker.
  5. Priority: row opens three radio rows Low, Medium, High (not cycle).
  6. Project: a picker of existing projects (case-insensitive, deduped) plus "New project" text field. Max 30 characters.
  7. Estimate: row "Estimate" with chips 5 min, 10 min, 30 min, 1 hour, 2 hours, custom minutes field. Stored in minutes.
  8. Remind me: available on new tasks too. For a new task the reminder draft is held and saved with the task. Opens RemindEdit with `task` param. Trail shows the reminder's `shortDue` and time.
  9. Linked note: row opens a note picker (list of notes, search) and a "New note" action. Trail shows the note title, never the project. Tapping the trail opens `NoteEdit` with the id.
  10. Main quest toggle available on new and existing tasks. Turning it on moves the old main quest to a normal task and shows a one line toast "{Old} is now a side quest."
  11. Auto-save for existing tasks stays. New tasks use Save. Cancel on a dirty new task asks "Discard this task?"
  12. Delete: snackbar "Task deleted. Undo" for 6 seconds. Soft delete. Reminder cancelled and soft deleted with it, restored on undo.
  13. Edge: title with only emoji allowed. Edge: due date today and time passed: still "Today". Edge: leap day due 2028-02-29.
  14. Accessibility: each row labelled with its value, step rows are checkboxes with "Delete step" action, keyboard "done" adds the step.
  15. Offline: local. Errors: a failed write shows "Couldn't save. Try again."
- Data model: `Todo`, `Step` (see Todo).
- Dependencies: datetimepicker, notes store (link), RemindEdit, snackbar helper.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-TodoEdit-01 | P1 | component | New task, empty title | Render | Save looks enabled, pressing it is refused (see -40) |
| TODAY-TodoEdit-02 | P1 | component | Add step "Pack bag" then Enter | Type | Step added, input stays focused |
| TODAY-TodoEdit-30 | P1 | component | Saved task | Mark done | Done, toast with Undo, back to list |
| TODAY-TodoEdit-31 | P1 | component | Done task / new task | Render | Reopen task; no Mark done on a new task |
| TODAY-TodoEdit-32 | P1 | component | Task | Tap Tomorrow, Today, Today | Due set, switched, cleared |
| TODAY-TodoEdit-03 | P1 | component | Step row | Accessibility action Delete step | Step removed |
| TODAY-TodoEdit-04 | P1 | component | 3 steps | Drag step 3 to 1 | Order saved |
| TODAY-TodoEdit-05 | P1 | component | Tap Due | Pick 2026-12-20 (mock picker) | Trail shows "Sunday, 20 December" |
| TODAY-TodoEdit-06 | P1 | component | Due set | Tap None in sheet | Due cleared |
| TODAY-TodoEdit-07 | P1 | unit | Projects "Home" and "home" | Project list | One entry "Home" |
| TODAY-TodoEdit-08 | P1 | component | Tap Estimate chip 30 min | Press | `estimateMin` 30 |
| TODAY-TodoEdit-09 | P1 | component | New task | Tap Remind me, save reminder | Task saves with `reminderId` |
| TODAY-TodoEdit-10 | P1 | component | Linked note "Trip" | Render | Trail "Trip", tap opens that note |
| TODAY-TodoEdit-11 | P1 | component | No linked note | Render | Trail "Add", does not show project |
| TODAY-TodoEdit-12 | P1 | unit | Existing main quest A, set B main | Save B | A.main false, toast text shown |
| TODAY-TodoEdit-13 | P1 | component | Existing task | Toggle Main quest | Task becomes main |
| TODAY-TodoEdit-14 | P1 | component | Delete task | Press Delete | Snackbar with Undo, task and its reminder soft deleted |
| TODAY-TodoEdit-15 | P1 | component | Undo after delete | Press Undo | Task and reminder restored and rescheduled |
| TODAY-TodoEdit-16 | P1 | component | Dirty new task, Cancel | Press | "Discard this task?" |
| TODAY-TodoEdit-17 | P1 | unit | Due 2028-02-29 | Display | "Tuesday, 29 February" |
| TODAY-TodoEdit-18 | P1 | e2e (Playwright) | Fresh web | Create task with 2 steps, tick one | Progress "1 of 2 steps done" |
| TODAY-TodoEdit-19 | P4 | component | Screen reader | Focus step | Reads title, done state, "Delete step" action |
| TODAY-TodoEdit-40 | P1 | component | New task, title empty | Press Save | Buzzes once, nothing saved, red "Name it first." under the name, gone once a title is typed |

### Tasks (`src/app/Tasks.tsx`)
- Purpose: Reminders. Pings by time, place or person, in Today, Upcoming and All.
- Works today:
  - Seg Today, Upcoming, All, sorted by next due then done (`Tasks.tsx:50-57`).
  - Tap ticks, long press edits (`:37`).
  - Trail shows time, "Any time", short date or Done (`:17-22`).
  - Header "n due today. You got this." or "All done. You ate." (`:61`).
  - Wake-up calls row with count of alarms on (`:68`).
- Fake or broken today:
  - Seed (item 2), long press (item 26), ticked reminders still ping (item 10), monthly drift (item 11).
  - "Wake-up calls: 6 on" counts every alarm kind including recap and birthday (`:52`).
  - `trail` for Place and Person always says "Any time" when due (`:20`).
  - Note "Birthdays, medicine, calls and expiry dates land here by themselves" is a promise. No code adds those reminders (grep finds no writer except RemindEdit).
  - The Today list keeps showing overdue reminders from earlier days that were never ticked, with no "late" label and no way to dismiss all.
  - Row `maxWidth: '40%'` can wrap a long date weirdly.
  - Empty copy is the same for All and Today.
  - Reminders from tasks show the task title in `from`, not a link.
- Spec for real behaviour:
  1. Tap a row opens RemindEdit, the circle ticks (same pattern as Todo).
  2. Ticking cancels the pending notifications for that occurrence. For repeating reminders it keeps the schedule for the next occurrence (the schedule is a repeating trigger, so it simply continues). For one-off reminders it cancels and reopening reschedules if the time is in the future.
  3. Snackbar "{title} done. Undo".
  4. Overdue: due before today and not ticked shows "Late, {n}d" and sits under a "Late" group header at the top of Today. A "Clear late" button moves all late one-offs to Done after confirm.
  5. Header sub: "{n} due today. You got this." Late reminders count. "All done. You ate." when zero.
  6. Segments as now. Upcoming excludes today and late. All sorts by next due.
  7. Empty copy: Today "Nothing due. Tap + to add one." Upcoming "Nothing coming up." All "No reminders yet. Tap + to add one."
  8. Trail: Time reminders show the time if due today, short date otherwise. Place shows the place name. Person shows the person's first name. Done shows "Done".
  9. Auto reminders: reminders created by other features carry `source` (`squad`, `medicine`, `calls`, `expiry`, `task`, `user`) and `sourceId`. Row sub shows "From Squad", "From Glow, after dinner" etc. Tapping the row opens RemindEdit, the sub is a link to the source screen. The Note line stays but until each source exists, it reads "Reminders from tasks and people show up here." (honest copy, P1). It reverts to the artboard text when Squad, Glow and Stash write reminders (P2 and P3).
  10. Wake-up calls row: count only user-visible alarms `kind` in (time, interval, saver, brief) and `on`. Trail "{n} on". Zero: "None on".
  11. Notification permission banner at the top when notifications are denied: "Alerts are off. Reminders will not ring." with "Open settings".
  12. Edge: time zone change shifts "today", the list re-evaluates on `useDayKey`.
  13. Edge: 500 reminders use a virtualised list.
  14. Edge: a repeating reminder ticked today stays visible as Done today and next appears tomorrow.
  15. Accessibility: same pattern as Todo.
  16. Offline: local.
- Data model:
```ts
type Reminder = Rec & { title: string, trigger: 'Time' | 'Place' | 'Person', date: DayKey, timeMin: number | null, place: string | null, personId: string | null, repeat: 'Never' | 'Every day' | 'Every week' | 'Every month' | 'Every year', nudgeMin: 0 | 5 | 10 | 30 | 60, style: 'Silent' | 'Notification' | 'Alarm', snoozeMin: 5 | 10 | 30 | 60, list: 'Home' | 'Work' | 'Personal' | 'Errands', note: string, photoUri: string | null, doneOn: DayKey | null, source: 'user' | 'task' | 'squad' | 'medicine' | 'calls' | 'expiry', sourceId: string | null, todoId: string | null, lastScheduledAt: string | null }
```
  The `notifIds` array is dropped. Notification identifiers are derived (Alarms contract C1).
- Dependencies: alarms schedule, Squad (person), notes, snackbar helper, stats.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Tasks-01 | P1 | component | Fresh install | Render Today | "Nothing due. Tap + to add one." |
| TODAY-Tasks-02 | P1 | component | Reminder | Tap row | RemindEdit opens, not ticked |
| TODAY-Tasks-03 | P1 | component | Tap circle | Press | Ticked, notifications for the occurrence cancelled (spy) |
| TODAY-Tasks-04 | P1 | unit | Daily reminder ticked today | Compute due | Today shows Done, next occurrence tomorrow |
| TODAY-Tasks-05 | P1 | unit | Monthly on 31 Jan, ticked | `dueDate` | 28 Feb (2027), then 31 Mar |
| TODAY-Tasks-06 | P1 | unit | Yearly on 29 Feb 2028, ticked | `dueDate` | 28 Feb 2029 |
| TODAY-Tasks-07 | P1 | component | Reminder due yesterday, not ticked | Render Today | Appears under "Late", trail "Late, 1d" |
| TODAY-Tasks-08 | P1 | component | Tap Clear late, confirm | Press | Late one-offs moved to Done, repeats untouched |
| TODAY-Tasks-09 | P1 | component | 3 alarms: 2 time on, 1 recap on | Render | Row trail "2 on", recap not counted |
| TODAY-Tasks-10 | P1 | component | Notifications denied | Render | Banner with "Open settings" |
| TODAY-Tasks-11 | P1 | component | Person trigger, person Asha | Render | Trail "Asha" |
| TODAY-Tasks-12 | P1 | component | Source `squad` | Render | Sub "From Squad", links to Squad |
| TODAY-Tasks-13 | P1 | component | Font scale 2, long date | Render | No overlap, wraps |
| TODAY-Tasks-14 | P1 | unit | Phone zone changes, day changes | `useDayKey` | Today list recomputed |
| TODAY-Tasks-15 | P1 | e2e (Playwright) | Fresh web | Add reminder, tick, see in Done | Row shows "Done" |
| TODAY-Tasks-16 | P4 | component | 500 reminders | Render | Virtualised |
| TODAY-Tasks-17 | P1 | component | Undo after tick | Press | Reminder open, notifications restored if future |

### RemindEdit (`src/app/RemindEdit.tsx`)
- Purpose: Create or edit a reminder: title, trigger (time, place, person), repeat, early nudge, style, snooze, list, note and photo.
- Works today:
  - Lime name card and trigger seg (`RemindEdit.tsx:81-82`).
  - Time trigger: 7 day chips and a 15 minute stepper (`:84-89`).
  - Repeat, nudge, style, snooze, list cycle by tap (`:94-101`).
  - Note and photo (`:56-58,102-108`).
  - Save schedules a notification (daily, weekly, monthly, yearly or one-off) and an early nudge (`:61-75`, `schedule.ts:96-120`).
  - Delete cancels notifications (`:109`).
  - Prefills from a task (`:37-41`).
- Fake or broken today:
  - Items 8, 9, 10, 29.
  - Place and Person do not schedule anything. Place copy "Needs location. Uses some battery" is a false promise (`:53`).
  - Silent style skips scheduling (`:69`), unlike a Silent alarm (`schedule.ts:36`).
  - Snooze and List are stored and never used, Snooze has no UI effect (`schedule.ts` has no snooze).
  - Navigates away before scheduling completes, no failure message (`:68-75`). A second `saveReminder` call at the end re-writes the record and can race with an edit.
  - The "Style" row has `to: 'AlarmEdit'` and cycles inline (`:97`).
  - Time reminders in the past save and never ring (`schedule.ts:110`).
  - Default `nudge` is "10 min before" and `snooze` "1 hour" on a new reminder (`:28`), so every new reminder double pings by default.
  - Every ping is kind `squad` (`schedule.ts:98`), so turning off Squad pings silences reminders.
  - The photo URI is a picker cache path that can vanish (`:57`).
  - Person is free text, not linked to a Squad person.
  - Reminder time is a stepper (item 6).
- Spec for real behaviour:
  1. Title required, trimmed, max 120.
  2. **Time trigger.** Date row opens a date picker. Time row opens a time picker. Steppers stay as 15 minute nudges. Date may be today or later. A past date and time shows "That time has passed. Pick a later time." and Save stays enabled only if the repeat is not Never (a repeating reminder starts at its next occurrence).
  3. **Person trigger.** Person is a picker of Squad people (id stored). Meaning: "Next time I open {Name}" shows this reminder on the person's page in Squad. It also pings once, at 9:00 am the next day if the person page has not been opened (open question 10). P1 ships it as an in-app prompt only. P2 adds the ping.
  4. **Place trigger.** P1 hides the Place option when location is not available in this build. Segment shows only Time and Person. P3 adds Place with expo-location geofencing, an explicit permission prompt with rationale, and honest copy "Needs location. Uses some battery". Existing saved Place reminders show "Place reminders arrive in a later update" and are kept.
  5. **Repeat.** Never, Every day, Every week, Every month, Every year. A picker sheet, not a cycle. Month day above 28 uses the clamp rule. Feb 29 yearly follows the person's pick if it is a birthday, else 28 Feb in non-leap years.
  6. **Early nudge.** Default None for new reminders. Options None, 5, 10, 30 min, 1 hour. Nudge body "Soon: {title}".
  7. **Style.** Silent, Notification, Alarm. Silent schedules a quiet notification on the `silent` channel (consistent with alarms). The row opens a picker sheet, not AlarmEdit. Remove `to: 'AlarmEdit'`.
  8. **Snooze.** Options 5 min, 10 min, 30 min, 1 hour. Snooze is honoured through the alarm contract C12 (follow-up notifications). Default 10 min.
  9. **List.** Picker of Home, Work, Personal, Errands. Used as a filter chip on Reminders (P4). Stored only until then, so the row is hidden in P1 to avoid a control that does nothing. Open question 11.
  10. **Note and photo.** Photo is copied into the app document directory on pick. A deleted source file does not break the reminder. Max 1 photo.
  11. **Save flow.** Save writes the record, then awaits scheduling, then navigates. If scheduling fails or permission is denied, the reminder is saved and the user sees "Saved. This one will not ring until alerts are on." with Open settings, and the Reminders banner stays.
  12. **Single write.** Save does one store write. Scheduling reads the saved record. No second `saveReminder`.
  13. **Delete.** Snackbar with Undo. Notifications cancelled and restored on undo.
  14. **Edit.** Editing reschedules all notifications for this reminder via the reconcile pass.
  15. **Task link.** From a task, title and due prefill. Saving updates `todo.reminderId`. Completing the task cancels this reminder (Todo 7).
  16. **Ping kind.** All reminders use kind `task` from P1 (D12). Each reminder has its own on switch. No reminder rides `squad`.
  17. **Edge cases.** DST: a 02:30 reminder on the spring forward day fires at 03:30 (Android handles wall clock) and the test asserts the scheduled instant is not skipped. Time zone change: a one-off at "7 pm" stays 7 pm local (floating). Midnight: a reminder at 00:00 fires at the start of its date. Max 400 scheduled reminder notifications, then new ones show "Too many reminders scheduled" and save without notifications.
  18. **Accessibility.** Every row has a label with value, pickers return focus to the row, date and time announced in words.
  19. **Offline.** Local.
- Data model: `Reminder` (Tasks).
- Dependencies: `@react-native-community/datetimepicker`, `expo-notifications`, `expo-file-system` (photo copy), `expo-image-picker` (exists), Squad store.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-RemindEdit-01 | P1 | component | Empty title | Render | Save looks enabled, pressing it is refused (see -40) |
| TODAY-RemindEdit-02 | P1 | component | Tap Date, pick 2026-12-28 | Press | Date row "Mon 28" and 18 days ahead allowed |
| TODAY-RemindEdit-03 | P1 | component | Time earlier today, repeat Never | Save | Message "That time has passed. Pick a later time." |
| TODAY-RemindEdit-04 | P1 | component | Time earlier today, repeat Every day | Save | Saves, next occurrence tomorrow |
| TODAY-RemindEdit-05 | P1 | unit | New reminder | `blank()` | nudge None, snooze 10 min |
| TODAY-RemindEdit-06 | P1 | unit | Time trigger, style Silent | Save | A notification is scheduled on channel `silent` |
| TODAY-RemindEdit-07 | P1 | unit | Nudge 30 min, date 2026-12-10 19:00 | Save | Two schedules: 18:30 and 19:00 |
| TODAY-RemindEdit-08 | P1 | unit | Monthly, day 31 | Schedule | February schedule lands on 28 or 29 |
| TODAY-RemindEdit-09 | P1 | unit | Yearly 29 Feb 2028 | Schedule 2029 | Fires 28 Feb 2029 |
| TODAY-RemindEdit-10 | P1 | unit | Scheduling throws | Save | Record saved, message and banner shown, no second write |
| TODAY-RemindEdit-11 | P1 | component | Notifications denied | Save | Saved with message "will not ring until alerts are on" |
| TODAY-RemindEdit-12 | P1 | component | Build without location | Render seg | Only Time and Person |
| TODAY-RemindEdit-13 | P1 | component | Person trigger | Pick Asha | Saves `personId` of Asha |
| TODAY-RemindEdit-14 | P1 | unit | Photo picked | Save | File copied into app documents, URI points there |
| TODAY-RemindEdit-15 | P1 | component | Delete | Press, then Undo | Reminder and notifications restored |
| TODAY-RemindEdit-16 | P1 | component | From task with due 2026-12-15 | Open | Title and date prefilled |
| TODAY-RemindEdit-17 | P1 | unit | Edit reminder time | Save | Old notifications gone, new ones present (reconcile) |
| TODAY-RemindEdit-18 | P1 | unit | Phone TZ changes from Berlin to Kolkata | Reconcile | One-off 19:00 reschedules to 19:00 Kolkata |
| TODAY-RemindEdit-19 | P1 | unit | Europe/Berlin, 2027-03-28 02:30 | Schedule | Fires, not skipped |
| TODAY-RemindEdit-20 | P1 | unit | 400 scheduled reminders | Add one more | Saved, message "Too many reminders scheduled" |
| TODAY-RemindEdit-21 | P1 | e2e (Maestro) | Android emulator, notifications granted | Add reminder in 2 minutes, kill app | Notification arrives and tap opens Reminders |
| TODAY-RemindEdit-22 | P1 | e2e (Maestro) | Same | Tick the reminder before it fires | Notification does not arrive |
| TODAY-RemindEdit-23 | P3 | e2e (Maestro) | Place trigger Home, mock location | Enter geofence | Notification arrives |
| TODAY-RemindEdit-24 | P2 | e2e (Maestro, two emulators) | Person trigger, two phones | Person opens page | Reminder shows on the person page |
| TODAY-RemindEdit-25 | P4 | component | Screen reader | Pick time | Announces "7:00 pm" |
| TODAY-RemindEdit-40 | P1 | component | New reminder, title empty | Press Save | Buzzes once, nothing saved, red "Name it first." under the title, gone once typed |

### Alarms (`src/app/Alarms.tsx`)
- Purpose: List of every alarm and ping schedule with an on or off switch, plus quiet hours.
- Works today:
  - List of alarms with title, sub and a switch (`Alarms.tsx:16-29,37`).
  - Switch calls `setAlarmOn`, which schedules or cancels (`alarms/actions.ts:11-17`).
  - Quiet hours row opens Pings (`Alarms.tsx:38`).
  - Plus opens AlarmEdit (`Alarms.tsx:36`).
- Fake or broken today:
  - Items 3, 4, 5, 30, 32, 33, 35, 36.
  - Seeded eight alarms (`alarms/store.ts:60-69`).
  - No empty state, no grouping, no way to see which alarm is ringing next.
  - No warning when permission is denied or exact alarms are blocked.
  - No sort: alarms appear in insertion order.
  - `short('10:00 pm')` is a string hack for settings times (`Alarms.tsx:14`). Settings store times as strings, alarms as minutes (`lib/settings.ts:22`).
  - Back label "Settings".
- Spec for real behaviour:
  1. **List.** Sort by next fire time ascending, off alarms last. Group headers are not added (artboard is a flat card). Empty state: "No alarms yet. Add one with +." Habit alarms are created only by the user (SCOPE).
  2. **Row.** Title is the time (or "Every 90 min" for interval, "Sunday 8 pm" for the recap row, which reads the recap store and opens `RecapTimes` (D18), "9:30 pm" for brief). Sub is label, days, style. Interval sub: "Water. 9 am to 8 pm. Silent". Wake-up calls header and copy stay.
  3. **Switch.** Toggling calls `setAlarmOn`, which writes `on` then runs the reconcile pass. No separate id bookkeeping. Rapid toggles are serialised by the reconcile mutex.
  4. **Status line.** Under each on alarm that cannot ring, show a second sub line: "Not ringing. Notifications are off." or "May ring late. Exact alarms are off." Tap opens the matching system settings.
  5. **Banner.** Top of the screen shows a single banner when POST_NOTIFICATIONS is denied, when exact alarms are blocked, or when the system battery optimisation is on and an alarm style is Alarm. Each banner has one action. See the scheduling contract.
  6. **Quiet hours.** Row trail reads the saved window formatted by the phone's clock style, for example "10 pm to 6 am". It opens Pings (artboard). Settings store minutes (`quietFromMin`, `quietToMin`) in P1.
  7. **Next ring.** Under the header sub, show "Next: {label}, {when}" computed from the reconcile output. Hidden when none.
  8. **Delete** lives in AlarmEdit only.
  9. **Edge cases.** 60 alarms: the list virtualises and a budget message appears when the 450 notification budget is reached ("Too many alarms. Turn some off.").
  10. **Accessibility.** Switch has role switch, label "{label} alarm", state, 44 pt (exists). Row link label reads title and sub.
  11. **Offline.** Local.

#### The alarm and reminder scheduling contract (Android)
This section is Today's part of the one notify engine (`src/lib/notify`, P1-FOUNDATIONS F6, decision D11). The engine owns identity, diffing, channels, quiet hours, the budget, permissions, tap routing and the Inbox. Today owns four planners: `alarms`, `tasks` (reminders and nudges), `saver` (streak saver) and `brief`. Every other group registers its own planners on the same engine in P1.

- **C1 Identity.** Every request has a stable `key` `<kind>:<ownerId>:<slot>`. The engine passes `lokin:<key>` as the OS `identifier`. `slot` is the weekday (0 to 6, Monday first), the interval index, or a `Day` for date chains. The stored `notifIds` arrays are removed. Desired state is computed from stores. The engine diffs it against the ledger and `getAllScheduledNotificationsAsync()`.
- **C2 Reconcile pass.** The engine's `reconcile()` runs on app start, on `AppState` active, on time zone change, after a change in any store a planner `needs` (debounced 500 ms), at local midnight and after a permission change. One run at a time, guarded by a mutex. Later calls queue a single follow-up. It returns `{ scheduled, cancelled, kept, dropped, problems, nextFire }`. A failure never blocks the UI.
- **C3 Channels.** The engine creates the D15 channel set in `ensureChannels()` at start: `alarm_v1`, `alarm_novib_v1`, `reminder_v1`, `silent_v1`, `medicine_v1`, `digest_v1`. Ids carry a version suffix because sound and importance cannot change after creation. Style Alarm uses `alarm_v1` (or `alarm_novib_v1` when vibrate is off, because the per notification `vibrate` field is ignored on Android 8 and up, `schedule.ts:41` relies on it today). Style Notification uses `reminder_v1`. Style Silent uses `silent_v1`. Custom alarm sounds wait for licensed files (Open question 14). Until then the Sound row is hidden.
- **C4 Permissions.**
  - POST_NOTIFICATIONS (Android 13+, API 33) is requested in onboarding (REVIEW S2 step) with a rationale card, and again on first alarm or reminder creation if still undetermined. On denial the user sees the Alarms and Reminders banner, switches still save, and affected rows show "Not ringing". If `canAskAgain` is false the banner opens app settings through `Linking.openSettings`.
  - SCHEDULE_EXACT_ALARM (declared in `app.json:26`) is needed for sharp times. On Android 14 (API 34) it is denied by default on fresh installs. Check the state at start and on resume. Request through the existing helper path (`src/features/auth/perms.ts:38`), which opens the system "Alarms and reminders" page. If the expo-notifications SDK 58 API has no getter, add a 20 line Expo module `canScheduleExactAlarms()` (`AlarmManager.canScheduleExactAlarms`). Verify against SDK 58 docs before building. If denied, schedule anyway as inexact and mark time-critical alarms "May ring late". Open question 13 asks whether to switch to USE_EXACT_ALARM, which grants automatically but needs a Play policy justification and is fine for a sideloaded APK.
  - USE_FULL_SCREEN_INTENT (P3, true ring-until-ticked). Not declared today.
  - Battery optimisation: link to the existing request (`perms.ts:41`). Show a banner only when an Alarm style alarm is on. Doze defers inexact alarms but exact alarms with `setExactAndAllowWhileIdle` still fire.
  - DND: `bypassDnd` on a channel only works after the user grants Do Not Disturb access. The channel creation does not request it. Show an info row on medicine and wish alarms: "Do Not Disturb may hide this one." with a button to the access page (SCOPE edge case).
- **C5 Trigger mapping.**

| Alarm or reminder | Expo trigger | Notes |
|---|---|---|
| Every day at time | `DAILY` | one id |
| Some weekdays | `WEEKLY` x n | `weekday = ((i + 1) % 7) + 1` (Expo counts 1 as Sunday, `schedule.ts:56`) |
| One-off | `DATE` | must be in the future, else skipped and flagged |
| Monthly day 1 to 28 | `MONTHLY` | |
| Monthly day 29 to 31 | `DATE` chain, next 12 months, clamp to month end | refilled by reconcile |
| Yearly, not 29 Feb | `YEARLY` | |
| Yearly 29 Feb | `DATE` chain, 28 Feb in non-leap years (birthdays follow the person's choice) | |
| Interval (water) | `DATE` chain for the next 48 hours, refilled | respects days, start, end and skips after goal reached |
| Streak saver | `DATE` for the next due evening only | skipped on rest days and when lit |
| Skip on holidays | `DATE` chain for the next 14 days | a DAILY trigger cannot skip a date |
| Quiet-hours move | see C9 | |
| Follow-ups (snooze, ring until ticked) | `DATE` +N min x k | cancelled when ticked |

- **C6 Budget.** The engine keeps at most 450 scheduled (D16). Priority order when over: medicine, wish, alarm, task, nudges, follow-ups, interval, digest kinds. Lower priority ones are dropped and reported in `problems`.
- **C7 Reboot and kill.** `RECEIVE_BOOT_COMPLETED` is declared (`app.json:24`). expo-notifications restores its scheduled triggers after a reboot. Verify on a device with an `adb reboot` check, since Maestro cannot reboot. DATE chains and the streak saver run out when the app is not opened for a long time. The next launch refills them through C2. A force stop clears all alarms on Android until the next launch. Document this in Settings under Alarms: "If you force stop lokin, open it once to restore alarms." A `lastReconcileAt` is shown on a small info line in Alarms. Boot with the app never opened after install: nothing to restore.
- **C8 Ping switches.** Today's requests use kinds `habit` (habit alarms, saver, follow-ups), `alarm` (wake-up calls not linked to a habit), `task` (reminders and nudges), `water` (the interval alarm) and `brief` (D12). The engine drops a request whose kind is off. `alarm` and `task` have no Pings row: each alarm and reminder has its own switch. Today the switch is read only at schedule time (`schedule.ts:69`), so flipping it on Pings changes nothing until a save.
- **C9 Quiet hours.** The engine applies D13. Window `[quietFromMin, quietToMin)`, may span midnight, local wall clock. An occurrence inside the window rings only if its request has `quiet: 'bypass'`: kinds `medicine` and `wish`, and alarms with `quietHours: true`. Otherwise it folds into one summary at quiet end on `digest_v1`: "{n} things while you were away." with the first 5 titles as the body. The window is half open, so a 6:00 am wake alarm with quiet end 6:00 am rings. Mode overrides: none.
- **C10 Taps.** Notification data carries `{ to, kind, ownerId }`. The root reads `getLastNotificationResponseAsync` on cold start and adds the listener while running (the listener alone, `_layout.tsx:41-44`, misses cold starts). Routes get params: `Habit { id }`, `Brief { part }`, `Tasks`, `Todo`, `Water`, `Report`. Each routes through `go(name, params)`.
- **C11 Actions.** Category `habit` with actions Done and Snooze, category `reminder` with Done and Snooze. P1: actions open the app and run the action in the foreground listener. P3: background handling with expo-task-manager so Done ticks without opening.
- **C12 Snooze and ring until ticked.** Snooze values "5 min, 3 times" mean three follow-ups at +5, +10, +15 min unless the habit or reminder is ticked or the follow-up is dismissed. "Ring until I tick it" with snooze Off uses the same chain at 5 minutes, up to 3. Only the next occurrence gets follow-ups. A tick cancels them. P3 adds a true insistent alarm screen with a full-screen intent, foreground service and looping `USAGE_ALARM` audio. Until then, the AlarmEdit toggle text reads "Ring again until I tick it" so it does not promise an unstoppable ring.
- **C13 Holidays.** "Skip on holidays" reads Calendar events of kind `Day off` or `Holiday` for that date. P1 supports this through the DATE chain. If the Calendar has none, the toggle is still honest because the rule reads "no holiday on file".
- **C14 Inbox.** The engine writes Inbox items (F7). With the app closed, JS cannot push. On launch the engine backfills one item per ledger fire time that passed since the last run, for kinds that were on (cap 50), deduped by `key@fireAt`.
- **C15 Time zone and DST.** Alarm times are wall-clock. On start and on resume the module stores the current IANA zone and offset. A change triggers a full reconcile because the OS may keep the old absolute time for the pending trigger. DST days: a wall-clock time that does not exist (02:30 on spring forward) fires at the next valid instant. A repeated hour (autumn) fires once.
- **C16 Web.** The engine schedules nothing on web. `reconcile()` returns `problems: ['web']` and screens show the banner "Alerts work in the app, not in the browser."
- **C17 Observability.** The module logs a compact record of each reconcile (counts and problems) to the P4 error sink. Alarms shows "Last checked {time}".

- Data model:
```ts
type AlarmKind = 'time' | 'interval' | 'saver' | 'brief' // 'recap' moves to the recap store (D18)
type Alarm = Rec & { label: string, kind: AlarmKind, timeMin: number, endMin: number | null, gapMin: number | null, days: boolean[], style: 'Silent' | 'Notification' | 'Alarm', sound: 'default' | 'bells' | 'chime' | 'bird' | 'classic', snooze: { gapMin: 5 | 10, times: 0 | 3 | 5 }, vibrate: boolean, ringUntilTicked: boolean, quietHours: boolean, skipHolidays: boolean, on: boolean, ping: PingKind, to: string, habitId: string | null, part: 'morning' | 'night' | null }
```
  `birthday` is no longer an alarm kind. Birthday wishes belong to Squad (P2 contract). The seeded "Birthday wishes" alarm is removed from the list, and the Midnight screen owns the switch.
- Dependencies: `expo-notifications`, `expo-task-manager` (P3), `expo-intent-launcher` or `Linking` for system pages, `@react-native-community/datetimepicker`, a 20 line Expo module for exact alarm and DND state (only if the SDK 58 API lacks it), AppState, calendar store (holidays), settings store.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-Alarms-01 | P1 | component | Fresh install | Render | "No alarms yet." with an "Add an alarm" button |
| TODAY-Alarms-02 | P1 | unit | Alarm times 07:00, 06:00 on, 05:00 off | Sort | 06:00, 07:00, 05:00 |
| TODAY-Alarms-03 | P1 | unit | Daily alarm 07:00 | `desired()` | One DAILY id `lokin:alarm:a1:0` |
| TODAY-Alarms-04 | P1 | unit | Alarm Mon, Wed, Fri | `desired()` | Three WEEKLY with weekdays 2, 4, 6 |
| TODAY-Alarms-05 | P1 | unit | Alarm on Sunday | `desired()` | WEEKLY weekday 1 |
| TODAY-Alarms-06 | P1 | unit | Desired has {A,B}, scheduled has {B,C} | `reconcile` | Creates A, cancels C, keeps B |
| TODAY-Alarms-07 | P1 | unit | Two reconcile calls at once | Run | Mutex serialises, second runs once after the first |
| TODAY-Alarms-08 | P1 | unit | Toggle on, off, on within 100 ms | Run | Final state one set of ids, no orphans |
| TODAY-Alarms-09 | P1 | unit | Ping kind `water` off | `reconcile` | All water ids cancelled |
| TODAY-Alarms-10 | P1 | unit | Ping kind back on | `reconcile` | Water ids back |
| TODAY-Alarms-11 | P1 | unit | Quiet 22:00 to 06:00, alarm 22:30, quietHours false | `desired()` | No individual notification, digest at 06:00 includes it |
| TODAY-Alarms-12 | P1 | unit | Same alarm with quietHours true | `desired()` | Delivered at 22:30 |
| TODAY-Alarms-13 | P1 | unit | Medicine alarm 23:00 in quiet window | `desired()` | Delivered |
| TODAY-Alarms-14 | P1 | unit | Quiet end 06:00, alarm 06:00 | `desired()` | Delivered (half open) |
| TODAY-Alarms-15 | P1 | unit | Quiet 08:00 to 17:00 (not spanning midnight), alarm 12:00 | `desired()` | In window, digest at 17:00 |
| TODAY-Alarms-16 | P1 | unit | Snooze "5 min, 3 times" | `desired()` | Follow-ups +5, +10, +15 min for next occurrence only |
| TODAY-Alarms-17 | P1 | unit | Habit ticked | Reconcile | Follow-ups for that habit cancelled, saver moves to tomorrow |
| TODAY-Alarms-18 | P1 | unit | Day mode Sick pauses habit | `desired()` | Habit alarm skipped for those days, medicine alarm kept |
| TODAY-Alarms-19 | P1 | unit | skipHolidays, holiday on 2026-12-25 | `desired()` | DATE chain omits 25 Dec |
| TODAY-Alarms-20 | P1 | unit | Saver, day is rest | `desired()` | No saver |
| TODAY-Alarms-21 | P1 | unit | Saver, day lit | `desired()` | Saver for tomorrow only |
| TODAY-Alarms-22 | P1 | unit | Interval 9:00 to 20:00 gap 90, goal reached | `desired()` | No more pings today |
| TODAY-Alarms-23 | P1 | unit | Interval days Mon to Fri, today Saturday | `desired()` | None today |
| TODAY-Alarms-24 | P1 | unit | 460 desired notifications | `desired()` | 450 kept by priority, `problems` lists dropped |
| TODAY-Alarms-25 | P1 | unit | Zone changes | Resume | Full reconcile runs |
| TODAY-Alarms-26 | P1 | unit | Europe/Berlin 2027-03-28, alarm 02:30 | `desired()` | Fires at 03:30 equivalent, not dropped |
| TODAY-Alarms-27 | P1 | unit | Europe/Berlin 2027-10-31, alarm 02:30 | `desired()` | Fires once |
| TODAY-Alarms-28 | P1 | unit | Birthday alarm record in old store | Migrate | Removed from alarms, Squad switch set from it |
| TODAY-Alarms-29 | P1 | unit | Monthly day 31 | `desired()` | DATE chain: 31 Jan, 28 Feb, 31 Mar |
| TODAY-Alarms-30 | P1 | unit | Leap year chain, yearly 29 Feb | `desired()` | 29 Feb 2028, 28 Feb 2029 |
| TODAY-Alarms-31 | P1 | component | Notifications denied | Render | Banner "Alerts are off." with Open settings, rows say "Not ringing" |
| TODAY-Alarms-32 | P1 | component | Exact alarms blocked, style Alarm on | Render | "May ring late. Exact alarms are off." |
| TODAY-Alarms-33 | P1 | component | Web | Render | Banner "Alerts work in the app, not in the browser." |
| TODAY-Alarms-34 | P1 | unit | Cold start response with `{ to: 'Habit', ownerId }` | Root mounts | Habit opens with the id |
| TODAY-Alarms-35 | P1 | unit | Engine start | First schedule call | The seven channels (D15 six plus Water) exist before it |
| TODAY-Alarms-36 | P1 | unit | Vibrate off, style Alarm | `desired()` | Uses `alarm_novib_v1` |
| TODAY-Alarms-37 | P1 | e2e (Maestro) | Android emulator, permission granted | Add alarm in 2 minutes, kill app | Notification arrives, tap opens the habit |
| TODAY-Alarms-38 | P1 | e2e (Maestro) | Alarm on, toggle off | Wait past time | Nothing arrives |
| TODAY-Alarms-39 | P1 | e2e (Maestro) with `adb` via `runScript` | Alarms scheduled | `adb reboot`, wait | `dumpsys alarm` still lists them |
| TODAY-Alarms-40 | P1 | e2e (Maestro) with `adb` via `runScript` | Alarms scheduled | Force stop then launch | Reconcile restores all |
| TODAY-Alarms-41 | P1 | unit | Fired occurrences since last open | Launch | Inbox items pushed once each, deduped, capped 50 |
| TODAY-Alarms-42 | P3 | e2e (Maestro) | Ring until ticked, full-screen build | Ignore for 1 minute | Still ringing, tick stops it |
| TODAY-Alarms-43 | P3 | e2e (Maestro) | Notification action Done | Tap Done | Habit ticked, app not opened |
| TODAY-Alarms-44 | P4 | component | Screen reader | Focus a row then its switch | Row link then switch with state |

### AlarmEdit (`src/app/AlarmEdit.tsx`)
- Purpose: Create or edit one alarm: label, time, days, style, vibrate, ring options, sound, snooze.
- Works today:
  - Habit-prefilled new alarm (at the habit's time) (`AlarmEdit.tsx:24`).
  - Big time card and day pills, interval mode edits the gap (`:41-45`).
  - Style seg and toggles (`:46-52`).
  - Save schedules through `saveAlarm` (`:32-36`, `alarms/actions.ts:20-28`).
  - Delete cancels notifications (`:57`, `actions.ts:30-33`).
- Fake or broken today:
  - Items 4, 6, 31, 32.
  - Ring, quiet, holiday toggles, Sound and Snooze do nothing.
  - The title on a stored or habit alarm is not editable (`:40`) and there is no preview or test ring.
  - `back('Alarms')` fires before `await saveAlarm` so a failure is invisible (`:34-35`).
  - A habit alarm created from the Habit screen keeps `habitId` forever. Deleting the habit leaves the alarm ringing with a stale label.
  - Days with all off silently saves `on: false` (`:35`).
  - The default new alarm is style Alarm with Temple bells and "5 min, 3 times" (`alarms/store.ts:57,89`) so a new alarm is loud.
  - Time is a stepper (item 6).
  - Sound cycles with no audio.
- Spec for real behaviour:
  1. Time: tap the big time to open the time picker. Minus and plus nudge 5 minutes. For interval alarms the card shows three rows: Start, End, Gap (each a picker) and day pills.
  2. Days: pills as now. All off: Save disabled and the sub says "Pick at least one day".
  3. Label: always editable. Habit alarms show the habit name as default and let the user override.
  4. Style: Silent, Notification, Alarm as now. Alarm style with exact alarms blocked shows the line "May ring late. Exact alarms are off." with a button.
  5. Vibrate: honoured through the channel (C3).
  6. Ring until I tick it: relabelled "Ring again until I tick it" in P1 and bound to C12. Ring in quiet hours: bound to C9. Skip on holidays: bound to C13.
  7. Sound: opens a picker with preview playback. P1 either ships four bundled files via the expo-notifications config plugin `sounds` option or reduces the list to "Default". Open question 14 asks which.
  8. Snooze: picker of Off, "5 min, 3 times", "10 min, 3 times", "5 min, 5 times" (artboard copy). Bound to C12.
  9. Test: a text button "Test this alarm" fires the notification in 5 seconds with the chosen channel. (New control, open question 15.)
  10. Save: await write, then await reconcile, then navigate. On failure show the error in place and stay on the screen.
  11. Delete: confirm sheet for habit alarms ("This habit loses its alarm."), snackbar Undo for others. Soft delete.
  12. Deleting or archiving a habit archives its alarm.
  13. Defaults for a new alarm: style Notification, Default sound, snooze Off, ring again off, vibrate on. A new alarm is never loud by surprise.
  14. Edge cases: time 00:00 fires at the start of the day. Interval end before start is rejected with "End must be after start." Gap minimum 30, maximum 240. Two alarms at the same minute both ring. Long labels wrap in the header and rows.
  15. Accessibility: pills are checkboxes, toggles are switches with 44 pt rows, picker rows announce current value.
  16. Offline: local.
- Data model: `Alarm` (Alarms).
- Dependencies: datetimepicker, expo-notifications (config plugin sounds), expo-audio (preview, already in app plugins), alarm contract.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
|---|---|---|---|---|---|
| TODAY-AlarmEdit-01 | P1 | component | New alarm | Render | Style Notification, snooze Off, sound default |
| TODAY-AlarmEdit-02 | P1 | component | All days off | Render | Save looks enabled, pressing it is refused (see -40), sub "Pick at least one day" |
| TODAY-AlarmEdit-03 | P1 | component | Tap time, pick 06:50 | Press | Time 6:50 am |
| TODAY-AlarmEdit-04 | P1 | component | Interval alarm | Render | Start, End, Gap and day pills shown |
| TODAY-AlarmEdit-05 | P1 | component | End before start | Save | "End must be after start." |
| TODAY-AlarmEdit-06 | P1 | component | Gap at 30, tap minus | Press | Stays 30 |
| TODAY-AlarmEdit-07 | P1 | component | Habit alarm | Edit label | Label saved, habit name unchanged |
| TODAY-AlarmEdit-08 | P1 | component | Save with scheduling failure | Press Save | Stays on screen with error, record saved |
| TODAY-AlarmEdit-09 | P1 | component | Style Alarm, exact blocked | Render | Warning line and button |
| TODAY-AlarmEdit-10 | P1 | component | Vibrate off, Save | Press | Alarm uses the no-vibration channel variant |
| TODAY-AlarmEdit-11 | P1 | component | Snooze picker | Pick "10 min, 3 times" | Value saved |
| TODAY-AlarmEdit-12 | P1 | unit | Habit archived | Archive | Its alarm archived and notifications cancelled |
| TODAY-AlarmEdit-13 | P1 | component | Delete habit alarm | Press | Confirm sheet "This habit loses its alarm." |
| TODAY-AlarmEdit-14 | P1 | component | Delete other alarm | Press | Snackbar Undo restores |
| TODAY-AlarmEdit-15 | P1 | component | Tap "Test this alarm" | Press | A notification is scheduled 5 s ahead on the chosen channel |
| TODAY-AlarmEdit-16 | P1 | component | Label 80 chars, font scale 2 | Render | Wraps |
| TODAY-AlarmEdit-17 | P1 | e2e (Playwright) | Fresh web | Create alarm, save | Appears in Alarms, banner "work in the app" |
| TODAY-AlarmEdit-18 | P1 | e2e (Maestro) | Android emulator | Create alarm in 2 min, Alarm style | Rings with alarm channel |
| TODAY-AlarmEdit-19 | P3 | e2e (Maestro) | Ring until ticked, full screen | Wait | Keeps ringing until tick |
| TODAY-AlarmEdit-20 | P4 | component | Screen reader | Focus toggles | Each reads label and state |
| TODAY-AlarmEdit-40 | P1 | component | Every day pill off | Press Save | Buzzes once, nothing saved, red "Pick at least one day", gone once a day is on |
| TODAY-AlarmEdit-40 | P1 | component | Habit at 7:00 am | Add alarm from it | Time starts at 7:00 am and saves 420 |

## Cross-feature contracts

Reads from other groups:
- Calendar: `useCalendar.events` for the next event and holidays (`today/next.ts:1,9`, Main, Brief, C13). Selector to add: `eventsOn(day)`, `holidaysOn(day)`.
- Squad: `useSquad.people` birthdays (`today/next.ts:2,33`), calls overdue (P1 stat `callsOverdue`), person records for Person reminders. Birthday wish scheduling stays in Squad (`squad/logic.ts:116-132`) and must read the ping switch only.
- Water: `useWater.goal`, `useWaterToday` (`Brief.tsx:9,25-26`). Water alarm suppression after goal.
- Medicine (Glow): next dose today and doses logged (stat `medNextDose`, `medOpenCount`). Today never computes a dose.
- Notes: `useNotes` count on Main (`index.tsx:60`) and note links from tasks.
- Settings: `quietFrom`, `quietTo` strings today (`lib/settings.ts:11,22`). Change to minutes.
- Inbox: `lib/inbox.ts` `PingKind` type. Alarms never push to Inbox today (grep of `features/alarms` finds no `useInbox`).
- Pings: `usePings` (`lib/notify.ts:10`).
- Stats layer (P1): `tasksOpen`, `tasksDueToday`, `tasksLate`, `remindersDueToday`, `remindersLate`, `habitRate(range)`, `mainStreak`, `bestStreak`, `litDays(range)`, `alarmsOn`, `briefReviewedNights(range)`.

Writes to other groups:
- Report (Brain) reads habit rate, best streak, lit days from this group. Today owns the selectors and Report only consumes.
- Water, Medicine and Squad pings: each group registers its own planner on the shared notify engine in P1 (D11). Today's alarm module is not a shared scheduler.
- Tasks write reminders for Squad, Glow and Stash through `useTasks.saveReminder` with `source` and `sourceId` (P2 and P3). Today does not accept direct notification calls from those groups after P4.
- QuickAdd (Today stack) calls `tickHabit`, `addTodo`, `saveReminder` and `parse` (`today/parse.ts`). The tick path must use the new `HabitTick` writer. Not in this spec's screen list.

Numbers shown here that another feature owns today (flag):
- Main "Notes" count (`index.tsx:79`) is a Notes number.
- Brief water litres (`Brief.tsx:51`) is a Water number.
- Brief "Asha thinks you ghosted her" comes from a Tasks reminder instead of the Squad call gap (`Brief.tsx:43-44`).
- Main upcoming event is a Calendar record (`index.tsx:75`).
- Tasks "Wake-up calls n on" is an Alarms number shown on the Reminders screen (`Tasks.tsx:52,68`).
- Habit "Alarm" row trail is computed from the Alarms store (`Habit.tsx:25-29`).
- Pings "Quiet hours" trail on Pings (`Pings.tsx:35`) and on Alarms (`Alarms.tsx:38`) must read the same setting.
- Main open tasks vs Todo header (item 19).

## Phase plan

### P1 Make it real
1. Add `useDayKey()` and `plural()` helpers (move to `src/lib` in P4). Makes pass: TODAY-Main-10, 11, 12, TODAY-Brief-13, TODAY-Streak-26, 27.
2. Empty stores and a demo switch. Each of habits, tasks, alarms exports `seed()` and `empty()`. Remove the seeded alarms. Makes pass: TODAY-Main-01, 02, TODAY-Todo-01, TODAY-Tasks-01, TODAY-Alarms-01.
3. Rewrite habit data as `Habit`, `HabitTick`, `DaySnapshot`, `FreezeEvent`, `Celebration` with a migration from the old `log` map. Makes pass: TODAY-Streak-10, 11, 12.
4. Pure streak module with replay: habit streak, main streak, freezes, best, settle. Makes pass: TODAY-Streak-01 to 09, 13 to 25, 28.
5. Root-level settle on launch, resume and midnight. Makes pass: TODAY-Streak-19, 20, TODAY-Main-12.
6. Celebration once rule, param check, headline. Makes pass: TODAY-Celebrate-01 to 10.
7. Streak screen sheets and copy (target sheet, empty, calendar sub, strip wrap). Makes pass: TODAY-Streak-29 to 33.
8. Habit screen: tick today, fix yesterday with undo and refund, no fake preview, No data. Makes pass: TODAY-Habit-01 to 11.
9. HabitAdd: time picker, alarm choice, delete to archive, short name, dirty confirm. Makes pass: TODAY-HabitAdd-01 to 15.
10. Routine empty state, starter chips, `order` field, archived row. Makes pass: TODAY-Routine-01 to 07.
11. Modes spans, ends picker, confirm, alarm skip. Makes pass: TODAY-Modes-01 to 09, 11.
12. Main: empty state, selectors, sorted rows, minHeight, 44 pt targets, computed rows. Makes pass: TODAY-Main-03 to 09, 13 to 17.
13. Stats layer entries for this group (`tasksOpen` and friends). Makes pass: TODAY-Main-08, TODAY-Todo-13.
14. Todo and TodoEdit: row tap opens, circle ticks, snackbar, sorting, overdue, step edit and delete, date picker, priority and project pickers, estimate, linked note, main quest. Makes pass: TODAY-Todo-01 to 17, TODAY-TodoEdit-01 to 18.
15. Reminder lifecycle (tick cancels, delete cancels, task completion cancels) and the `dueDate` clamp. Makes pass: TODAY-Tasks-03 to 06, TODAY-RemindEdit-08, 09.
16. Tasks screen: late group, clear late, empty copy, trails, banner, alarms count. Makes pass: TODAY-Tasks-07 to 14, 17.
17. RemindEdit: pickers, past time rule, Silent channel, default nudge None, single write, photo copy, hide Place, delete undo. Makes pass: TODAY-RemindEdit-01 to 22.
18. Scheduler module: `ensureChannels`, deterministic ids, `desired()`, `reconcile()` with mutex. Makes pass: TODAY-Alarms-03 to 10, 35, 36.
19. Quiet hours and digest, ping switch effect, saver rules, snooze follow-ups, holidays, interval window, budget. Makes pass: TODAY-Alarms-11 to 24.
20. Time zone, DST and leap tests, cold start tap, Inbox catch-up. Makes pass: TODAY-Alarms-25 to 30, 34, 41.
21. Permission flow and banners (notifications, exact alarms, web). Makes pass: TODAY-Alarms-31 to 33.
22. Alarms and AlarmEdit screens: sorted list, status line, interval fields, defaults, test button, save awaits, delete rules. Makes pass: TODAY-Alarms-01, 02, TODAY-AlarmEdit-01 to 18.
23. Brief builder and screen, `BriefLog`, Brief alarm kinds, copy rules. Makes pass: TODAY-Brief-01 to 32.
24. Honest copy sweep for this group (items 16, 17, 38, Place copy, Tasks note). Makes pass: TODAY-Tasks-12, TODAY-RemindEdit-12.
25. Manual `adb` scripts for reboot and force stop. Makes pass: TODAY-Alarms-39, 40.
26. Playwright and Maestro flows listed above. Makes pass: all e2e rows for P1.

### P2 Accounts and squad
1. Records carry `id`, `createdAt`, `updatedAt`, `deletedAt` (done in P1 data models) and expose `changesSince(cursor)` per store. Makes pass: sync contract tests (P2 harness).
2. Encrypt per record with the passphrase key. Test: round trip per type.
3. Habit ticks sync as separate records. Test: two phones tick different habits and both persist.
4. Person reminders ping and appear on the Squad page. Makes pass: TODAY-RemindEdit-24.
5. Shared reminders from Squad (birthdays) write `Reminder` with `source: 'squad'`.
6. Settle and replay run after a pull so merged ticks recompute streaks. Test: merged ticks yield the same streak on both phones.
7. Alarm schedules rebuild from synced alarms on the new phone through reconcile. Test: restore on a clean install schedules the same set.

### P3 Phone data
1. True ring until ticked: full-screen intent, foreground service, `USAGE_ALARM` audio, `USE_FULL_SCREEN_INTENT`. Makes pass: TODAY-Alarms-42, TODAY-AlarmEdit-19.
2. Notification actions Done and Snooze handled in the background with expo-task-manager. Makes pass: TODAY-Alarms-43.
3. Place reminders with expo-location geofencing. Makes pass: TODAY-RemindEdit-23.
4. Home widget ticks habits (feeds `HabitTick` source `widget`). Test in widget P3 plan.
5. Health Connect steps and sleep feed the Brief morning and night lines. Tests with fixtures.
6. Exact alarm and DND access native helper if the SDK lacks it.

### P4 Quality
1. Delete `today/dates.ts` once every import uses `src/lib/time.ts` and `src/lib/format.ts` (built in P1, F3 and F4). Test: grep finds no import of `today/dates`.
2. (Moved to P1) Ping kinds `habit`, `alarm`, `task`, `brief` (D12).
3. (Moved to P1) One notify engine for every group (D11).
4. Remove local snackbar and haptic copies in this group in favour of `src/ui/toast.tsx` and `src/lib/haptics.ts` (F9, F11).
5. Virtualised lists for habits, tasks, reminders, alarms. Makes pass: TODAY-Routine-08, TODAY-Todo-18, TODAY-Tasks-16, TODAY-Main-20.
6. Accessibility pass with screen reader scripts. Makes pass: TODAY-Main-18, TODAY-Brief-33, TODAY-Habit-13, TODAY-HabitAdd-18, TODAY-Todo-19, TODAY-TodoEdit-19, TODAY-RemindEdit-25, TODAY-Alarms-44, TODAY-AlarmEdit-20.
7. Backup and restore includes habits, ticks, snapshots, alarms and reminders. Test: restore then reconcile yields the same schedule and streaks.
8. Error sink receives reconcile problems and replay errors.
9. Coverage gate: unit tests for streak, dueDate, desired, quiet hours, brief builder above 90 percent lines.

## Open questions
1. Alarm style is the default for habit alarms in the artboard. Is a loud default acceptable, or should new alarms start as Notification (this spec chooses Notification)?
2. Freeze rule: all-or-nothing when missed days exceed freezes in hand (this spec) or spend freezes and still break?
3. After 365 days, which next milestone: every 365 days (this spec), every 100, or none?
4. May Streak show a "Best 41" line for the main flame? It is new copy.
5. The Habit "See day 30" button shows a celebration for a day not reached. Remove it (this spec) or keep it as a preview?
6. Add "Pick a date" to Modes Ends and an end-of-mode ping? Both are additions to the artboard.
7. Alarms back link says Settings but the screen is reached from Reminders. Keep the artboard, or make it contextual?
8. HabitAdd sub "Edit uses this screen too" reads like developer copy. Replace with "Name it, set a time, pick days."?
9. Steps live inside a task record. Is last write wins on the whole task acceptable for two phones, or should steps be separate records?
10. Person reminders: in-app only, or also a 9:00 am ping when the person page is not opened?
11. Keep the List field on reminders (Home, Work, Personal, Errands)? It does nothing today.
12. Resolved by D12: kinds `habit`, `alarm`, `task`, `brief` ship in P1.
13. Declare USE_EXACT_ALARM instead of SCHEDULE_EXACT_ALARM? It is auto-granted but needs a Play policy justification if the app ever ships on Play.
14. Alarm sounds: bundle four audio files (needs licensing) or reduce to one default?
15. Add a "Test this alarm" button to AlarmEdit? It is not on the artboard.
16. Defaults for Brief times: morning at the wake habit time (or 6:00 am), night at 9:30 pm. OK?
17. Night Brief "Log off": should it offer to move undone tasks due today to tomorrow? This is not on the artboard and is left out.
