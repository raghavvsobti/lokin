# Glow (health tab)

Screens: Health (`src/app/glow.tsx`), Water, GymPlan, GymDay, Exercise, ExercisePick, GymPlanEdit, Sips, SipAdd, Salon, SalonVisit, SalonAdd, Medicine, MedAdd, Sick, Body, Emergency. Features: `src/features/glow`, `water`, `gym`, `sips`, `salon`, `medicine`.

## Summary

Glow is the health and body tab: water, meals, medicine cabinet, caffeine, haircut log, gym plan, sickness check, sleep and steps, and the emergency card. The local logic mostly works (water undo and daily reset, gym session and rest timer, expiry parsing, caffeine maths). The group still reads as a demo for three reasons. Every store ships a stranger's life as first-run data. Sleep, steps and the "Health Connect" note are fake. Several health surfaces make claims the code does not keep: "checks allergies", "uses the emergency number of the country you are in", "opens without unlocking", "logs in one tap", "kept as a record". For a health tab those are safety bugs, not polish. This spec fixes honesty and safety first (P1), then sync (P2), Health Connect and contacts (P3), then tests and shared helpers (P4).

Conventions in this file: line numbers are from the build in `/home/claude/betterish` on 10 Dec 2026. Times of day are stored as `Min` (minutes after local midnight, D8) and shown in the phone's clock style with `formatTime`. Every `HHmm` field below is a `Min` number. Migration v2 converts the old strings with `parseClock`. Days are local `YYYY-MM-DD` keys. Timestamps are epoch milliseconds. Test levels: unit (Jest, pure functions), component (React Native Testing Library), e2e Playwright (web export, web-safe flows), e2e Maestro (Android emulator, native flows).

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Times of day are `Min` numbers, not `HH:mm` strings (D8). `HHmm` in the types below is a `Min`.
- Water, Sips, Salon, Medicine and Gym schedule through planners on the engine (D11). No record keeps a notification id. The engine writes Inbox items (D19).
- The HS health copy rules in this spec apply to every group (D30).
- `waterStep()` is the one water step helper for Glow, Widget and QuickAdd (D40).
- Selector names map to the canonical ids in F5.1 (`water.todayMl`, `medicine.dueToday`, `glow.sleepAvg`).
- No sample sleep, steps or meals outside demo (D31).

## Absurd or funny today

Each item gives what the user sees, why it matters, the fix and the phase.

1. **Someone else's life on day one.** Sees: water at 1.25 L, a lunch of "Dal, rice, bhindi, curd", 21 cups of coffee and chai, three salon visits at "Kut Kings" with barber Imran, a 13 day gym streak, four medicines, a past fever "Saw Dr Mehta" (`water/store.ts:33`, `glow/store.ts:49-53`, `sips/store.ts:78-86`, `salon/store.ts:35-39`, `gym/store.ts:53-62`, `medicine/store.ts:49-54`). Why: the user did none of it, and a streak and a sick history they never earned break trust at first open. Fix: every store starts empty, sample data only behind the demo switch. Phase: P1.
2. **The emergency card lists a medicine you never took.** Sees: "Current medicine: Vitamin D" on a fresh install (`Emergency.tsx:63`, `medicine/store.ts:50`). Why: wrong information on a screen a paramedic may read. Fix: card reads only the user's own active medicines, shows "None" when empty, and is never seeded. Phase: P1.
3. **"Sleep, steps and workouts come from Health Connect."** Sees: that note under seven nights of invented sleep and 6,240 steps (`Body.tsx:56`, `glow/store.ts:41-46`). Why: Health Connect is not installed, nothing writes `body`, and the numbers never change. Fix: P1 shows dashes and honest copy, P3 reads Health Connect. Phase: P1 and P3.
4. **Steps that freeze and then vanish.** Sees: "6,240 steps" on the Glow tab all day, then a blank row tomorrow because only the install day has data (`glow.tsx:67,98`). Why: looks broken. Fix: row shows real steps or nothing. Phase: P1 and P3.
5. **Undo does nothing on the first tap.** Sees: Undo on a bottle that already says 1.25 L, nothing happens, no message (`water/store.ts:33-34,42-46`, `Water.tsx:61`). Why: seeded ml has an empty log. Fix: remove the seed, disable Undo when there is nothing to undo. Phase: P1.
6. **Water has no memory.** Sees: yesterday's total is overwritten at the first tap of a new day (`water/store.ts:39-40`). Why: no 7 day average for the recap or Brief, and no history screen. Fix: store one record per drink. Phase: P1.
7. **A water reminder that never rings.** Sees: Pings says "Every 2 hours, 9 am to 9 pm" (`Pings.tsx:13`). Why: nothing schedules a water ping and SCOPE says a gap and a window you choose, such as 90 minutes. Fix: real scheduler with gap, start and end. Phase: P1.
8. **Two screens disagree on your goal.** Sees: Inbox seed says "1.2 of 3 litres" while the goal is 2.5 L (`lib/inbox.ts:31`, `water/store.ts:31`). Why: same number, two values. Fix: inbox copy built from the water selector at fire time. Phase: P1.
9. **Streak without a workout.** Sees: a brand new user with no sessions gets a "day streak" because rest days count as streak days (`gym/store.ts:168-174`). Why: SCOPE says rest days never break a streak, not that they create one. Fix: streak needs at least one real session. Phase: P1.
10. **"4 of 3 this week".** Sees: two workouts logged on one day count twice (`gym/store.ts:165`). Why: it counts log entries, not distinct days. Fix: count distinct days. Phase: P1.
11. **"About 55 min" from thin air.** Sees: a duration worked out as exercises times 9 minutes (`GymPlan.tsx:20`). Why: fake precision. Fix: show the median of the user's last 5 sessions of that day type, hide when there are none. Phase: P1.
12. **"0 new records".** Sees: the third stat reads "0 new records" with no meaning of "new" (`GymPlan.tsx:60`). Fix: "Best lift this week" or "No records yet". Phase: P1.
13. **Every day tile opens the whole plan editor.** Sees: tap Thursday, land on the editor for the week (`GymPlan.tsx:38`). Fix: tap opens that day's workout, long press opens edit. Phase: P1.
14. **One stick figure for 120 exercises.** Sees: a "Looping demo" tag on an identical drawing for every exercise, and a library note saying each has a looping demo (`Exercise.tsx:15-29`, `ExercisePick.tsx:73`). Why: promises a feature that is not there. Fix: real licensed images or remove the tag and the note. Phase: P1 (copy) and P3 (media).
15. **Form tips copied from the equipment.** Sees: only 10 exercises have their own tips. "Goblet squat" shows "Pick a weight you can control" (`gym/library.ts:16-38`). Why: reads like a cop out. Fix: write tips for all 120 or show tips only where written. Phase: P1.
16. **"Watch full video" opens a YouTube search page.** Sees: a list of results for "Squat proper form" (`library.ts:46`). Why: SCOPE says a link to a full video. Fix: curated video id per exercise, else label the button "Search YouTube". Phase: P1.
17. **Finish with nothing ticked wipes the session silently.** Sees: tap Finish, the screen closes, nothing saved, no message (`GymDay.tsx:32-35`, `gym/store.ts:126-127`). Fix: confirm sheet with "Save", "Discard", "Keep going". Phase: P1.
18. **A workout that crosses midnight vanishes.** Sees: start at 11:50 pm, finish at 12:10 am, the workout is lost because the session key holds the date (`gym/store.ts:85,118`). Fix: session keyed by id, dated by start. Phase: P1.
19. **"Last time 45 kg" is the plan, not what you lifted.** Sees: the logged weight is the planned weight at finish (`gym/store.ts:124`). Why: history shows no reps or real weights, so progress is fiction. Fix: log reps and weight per set. Phase: P1.
20. **A rest timer that cannot ring.** Sees: the timer buzzes only if the app is open and awake (`gym/timer.ts:17-27`). Why: you lock your phone between sets. Fix: schedule a notification for the end time. Phase: P1.
21. **Change a split and lose your plan.** Sees: tapping "PPL" or long pressing a day replaces your hand picked exercises with defaults, no confirm, no undo (`gym/store.ts:96,98-105`, `GymPlanEdit.tsx:37`). Why: the long press is explained only in a note. Fix: confirm and an Undo toast, plus a visible "Day type" row. Phase: P1.
22. **Save and Cancel that only half work.** Sees: edits apply live, Save only saves the rest time, and Cancel works only from the header (`GymPlanEdit.tsx:16-31`). Android back leaves the changes. Fix: draft state committed on Save, back asks to discard. Phase: P1.
23. **The library edits a day when you only wanted to browse.** Sees: "Exercise library" on Gym era opens a picker where Add changes the next workout day silently (`ExercisePick.tsx:22-25,37`, `GymPlan.tsx:65`). On an all rest plan it adds exercises to a rest day. Fix: browse mode without Add. Phase: P1.
24. **A gym alarm that is not an alarm.** Sees: "Gym alarm 6:50 am", a string with no alarm behind it (`gym/store.ts:93`, `GymPlanEdit.tsx:51`). Fix: link to a real alarm record or show "Off". Phase: P1.
25. **Sick mode does not protect your gym streak.** Sees: SCOPE says a fever does not kill the streak. Nothing connects Sick, Modes and gym (`gym/store.ts:161-192`). Fix: sick days count as rest. Phase: P1.
26. **Typing "9pm" sets 9:00 am.** Sees: free text time boxes fall back to 9:00 without telling you (`lib/notify.ts:29-30`, used by `Sips.tsx:65`, `SipAdd.tsx:33`, `MedAdd.tsx:38`). Why: for a medicine reminder this is dangerous. Fix: real time picker everywhere. Phase: P1.
27. **"Pick a usual next time and it logs in one tap."** Sees: tapping "Log" on a usual opens the full form (`SipAdd.tsx:69`, `Sips.tsx:73`). Fix: one tap logs, long press edits. Phase: P1.
28. **"Kept as a record" until 60 days pass.** Sees: the Paid row promises a record, the store deletes cups older than 60 days on every add (`sips/store.ts:97`, `SipAdd.tsx:58`). Fix: keep all cups, aggregate old ones only if size becomes a problem. Phase: P1.
29. **"Beans and tea leaves, 1 low".** Sees: a fixed "1 low" that never changes (`Sips.tsx:128`). Fix: read from the supplies stat or hide. Phase: P1.
30. **A flat white at 11:15 am when it is 9 am.** Sees: the seed cup sits in the future (`sips/store.ts:75,85`). Fix: no seed. Phase: P1.
31. **Rupees for everyone.** Sees: ₹ prefix, Indian digit grouping for steps and prices, Blue Tokai HSR Layout as a placeholder (`glow/dates.ts:69-77`, `SipAdd.tsx:42,58`, `SalonAdd.tsx:67`). Fix: currency from locale with a setting, `Intl.NumberFormat`. Phase: P1.
32. **Cups cannot be undone or deleted.** Sees: three big quick buttons that log a cup at once, no undo, no delete (`Sips.tsx:67-70,96-102`). Why: a pocket tap adds 95 mg. Fix: Undo toast and swipe to delete. Phase: P1.
33. **Everything you log becomes a "usual".** Sees: "Save as a usual" is ticked by default, so every new drink adds a row (`SipAdd.tsx:25`, `sips/store.ts:98`). Fix: default off, offer after the third time. Phase: P1.
34. **Last cup reminder missing.** Sees: Pings says "Before your last-cup time", nothing is scheduled (`Pings.tsx:16`). Fix: one shot ping 30 minutes before. Phase: P1.
35. **Average of 3 a day.** Sees: an integer average that includes today's unfinished day (`Sips.tsx:31`). Fix: one decimal over the last 7 complete days. Phase: P1.
36. **A caffeine limit of 1,000 mg.** Sees: the field accepts up to 1,000 (`Sips.tsx:127`). Fix: cap at 600 and show the default of 400 as a reference line. Phase: P1.
37. **Salon visits cannot be dated.** Sees: the Log a visit header shows today, no way to change it (`SalonAdd.tsx:26-27,44`). Why: you cannot log last week's cut. Fix: date picker. Phase: P1.
38. **Tip can be shown but never set.** Sees: "With tip" on the visit with no control to set it (`salon/store.ts:17`, `SalonAdd.tsx:65-71`). Fix: toggle row. Phase: P1.
39. **Place and barber in one comma box, shown in two orders.** Sees: you type "Kut Kings, Imran", the list shows "Imran, Kut Kings", the header shows "Kut Kings. Imran". A place such as "Blue Tokai, HSR Layout" breaks the split (`SalonAdd.tsx:36`, `salon/store.ts:58`, `SalonVisit.tsx:59`). Fix: two fields. Phase: P1.
40. **Cartoon heads standing in for photos.** Sees: "Before" always shows long hair, "After" a fade, whatever the visit was (`SalonVisit.tsx:61-62`). Fix: neutral empty tile with "Add photo". Phase: P1.
41. **"Remind me" opens a blank reminder.** Sees: a generic editor with nothing about haircuts (`Salon.tsx:30`). Fix: schedule a real ping for the due date. Phase: P1.
42. **A manicure resets your haircut countdown.** Sees: "Next haircut in 6 days" is computed from any visit (`salon/store.ts:61-66`). Fix: count only visits that include Haircut or Fade. Phase: P1.
43. **A broken link opens someone else's visit.** Sees: an unknown id falls back to the newest visit (`SalonVisit.tsx:35`). Fix: show "This visit is gone." for any unknown id. Phase: P1.
44. **Salon photos disappear.** Sees: photos stored as picker cache paths (`glow/photo.ts:7`). Fix: copy into the app document folder. Phase: P1.
45. **A reminder you set that never fires.** Sees: Vitamin D shows "9:30 pm" but `notifId` is null (`medicine/store.ts:50`). Why: the seed pretends to be scheduled. Fix: no seed, heal schedules on launch. Phase: P1.
46. **No Take button for Paracetamol, yet Sick says "No dose logged today".** Sees: only medicines with a time or "Take it" text get Take (`medicine/store.ts:85`, `Sick.tsx:42`). Why: the claim can never be false. Fix: every medicine can log a dose. Phase: P1.
47. **A second tap erases your doses.** Sees: Take toggles and removes all of today's doses, so you cannot log twice a day (`medicine/store.ts:60-68`). Stock drops by one per tap whatever the dose. Fix: dose log records, undo toast. Phase: P1.
48. **A reminder that fails silently.** Sees: no notification permission request, pings off or web returns null, the screen saves anyway (`MedAdd.tsx:37-39`, `lib/notify.ts:43-44`). Fix: permission flow and visible "No reminder" status. Phase: P1.
49. **Prescription medicine without a prescription.** Sees: no control for "prescribed" and no course dates. An antibiotic whose purpose contains "pain" would be suggested for fever (`medicine/store.ts:25,100`, `MedAdd.tsx:66-76`). Fix: prescribed toggle with course end date. Phase: P1.
50. **A cabinet you cannot clean.** Sees: `remove` exists and no screen calls it. Units are stuck on "tablets". "Warnings" are promised and the model has no such field (`medicine/store.ts:11-35,59`, `MedAdd.tsx:73`, `Medicine.tsx:38`). Fix: delete, unit picker, warnings field. Phase: P1.
51. **Sick starts a sickness when you only answer a question.** Sees: tapping No, or Yes, creates a sick record (`Sick.tsx:32-35`). The header says "Started today" before anything started (`Sick.tsx:26`). Fix: records start only from an explicit "Log it" action. Phase: P1.
52. **"Betterish checks expiry, allergies and your last dose first."** Sees: that line (`Sick.tsx:86`). The code checks expiry and stock only. `card.allergies` is never read (`medicine/store.ts:97-101`). Why: a false safety claim. Fix: build the allergy check or remove the word. Phase: P1.
53. **A fever suggestion with no dose and a green light.** Sees: "Paracetamol, In date. No dose logged today" (`Sick.tsx:37-43`). Why: reads as clearance to take it. The SCOPE rule says no saved dose means no suggestion. Fix: see the safety contract. Phase: P1.
54. **Substring matching.** Sees: "Folic acid" matches Acidity, "Gastro" matches gas, "Pain relief gel" matches fever (`medicine/store.ts:88-100`). Fix: user picks a symptom tag per medicine. Phase: P1.
55. **A red flag button that says Call and does not call.** Sees: "Call and show my card" opens the card, then you tap call again (`Sick.tsx:67`). Fix: dial first. Phase: P1.
56. **Fixed emergency number, copy says otherwise.** Sees: `tel:112` and the note "Uses the emergency number of the country you are in" (`Emergency.tsx:66,81`). Fix: number from region, with an editable override. Phase: P1.
57. **"Opens without unlocking, if you allow it."** Sees: that line. There is no setting and the lock gate has no bypass (`Emergency.tsx:65`, `lib/gate.tsx:17-60`). Fix: lock screen entry with a real switch. Phase: P1.
58. **Placeholder that looks like data.** Sees: grey "Mum, +91 98450 12345", "Penicillin", "Asthma", "B+" hints (`Emergency.tsx:12-21`). Why: in a quick glance it reads as saved. Fix: generic hints such as "Name, number". Phase: P1.
59. **Sickness diary is read only.** Sees: no end date, no note, no delete, no "what you took", only a month with no year (`Body.tsx:24-32`, `glow/store.ts:64-66`). Fix: diary screen with edit, delete, year. Phase: P1.
60. **Meal card with no past.** Sees: a food box per slot with fixed times 8:30 am, 1:30 pm, 5:00 pm, 8:30 pm, no history, only the last 40 entries kept, and at 2 am it asks about Breakfast (`glow/store.ts:9-15,61`). Why: the recap wants an "eat out count" and nothing can read it. Fix: meals record per slot, history, slot rules by user's meal times. Phase: P1.
61. **Numbers in 13 px.** Sees: chart axis labels and tile tags at 13 px (`Sips.tsx:44-47`, `GymPlan.tsx:40-41`, `parts.tsx:117`). Fix: minimum 14 for anything that carries a value. Phase: P4.
62. **No health connection between screens.** Sees: starting a sickness does not switch the day mode, medicine does not appear on Brief, workouts do not appear on Today. Fix: cross feature contracts below. Phase: P1.

## Health safety contract

These rules bind Medicine, MedAdd, Sick, Emergency and the medicine rows on Glow. Every rule has a test in the tables below. A change to any rule needs product owner sign off.

- HS-1 The app never calculates, suggests, converts, rounds or defaults a dose. Dose, gap and daily maximum are the user's own entries and are shown back verbatim under the label "From your label".
- HS-2 A medicine with no saved dose text never appears as a suggestion. It can appear in the cabinet.
- HS-3 Hidden from suggestions: expired stock, stock at zero, prescription medicine outside its course dates, any medicine matching a saved allergy, any medicine sharing an ingredient with one taken in the last 24 hours, any medicine already taken its "most doses in a day" in the last 24 hours.
- HS-4 The red flag question comes first, every time. The answer is held in memory only. It clears when the symptom changes, when the screen loses focus, and after 30 minutes. No medicine renders until the current answer is "No".
- HS-5 "Yes" shows the red panel, dials the emergency number first through the `tel:` link (the dialer opens, the user presses call), and offers the card second. No medicine renders.
- HS-6 "See a doctor" shows when a fever has run 72 hours or more, or the user marks "Getting worse". It shows above everything else on the screen.
- HS-7 The symptom "Other" never suggests medicine. It shows "Ask a doctor or pharmacist".
- HS-8 Copy rules. Banned in these screens: "safe", "recommend", "you should take", "you have", "probably", "likely", "dose for you", "diagnos" (the one fixed note "It does not diagnose." is allowed). Allowed verbs: "saved", "from your label", "logged", "ask your pharmacist".
- HS-9 Medicine reminders ring in quiet hours, on a high importance channel (`medicine`), and survive pings being off for other kinds. If the user turns the `medicine` ping off, the Medicine screen shows "Reminders are off" on every medicine that has a time.
- HS-10 Medicine, doses, illness and emergency card never leave the phone unencrypted. In P2 they sync only after client side encryption, and the user can switch health sync off.
- HS-11 Nothing here is clinical advice. Any change to the red flag list, the 72 hour rule or the interaction rules needs review by a pharmacist or doctor (open question 6).

## Shared types

Every record this group owns carries these four fields. Times are epoch ms. `deletedAt` set means a tombstone, and every selector filters tombstones out.

```ts
type Rec = {
  id: string,
  createdAt: number,
  updatedAt: number,
  deletedAt: number | null,
}
type Money = { minor: number, currency: string }   // 650 INR is minor 65000
type HHmm = number                                  // Min, minutes after midnight (D8). 1290 = 21:30
type DayKey = string                                // '2026-12-10', local
```

New files, all inside the group's features: `src/features/glow/format.ts` (money, number, clock and date formatting from `Intl`), `src/features/glow/time.ts` (day keys, week start, DST safe day maths), `src/features/glow/files.ts` (copy a picked photo into the document folder). Phase 4 moves the date helpers into `src/lib`.

## Screens

### Health (`src/app/glow.tsx`)

- Purpose: Glow tab root. Water, today's meal, medicine due, and doors to every other screen in the group.

**Works today**
- Water card reads the water store, quick add sends a quarter bottle or one glass, a chunky Skia arc fills with the day's progress and reads "Water, 50% of the goal"; the total counts up when it changes (`glow.tsx`).
- Medicine rows split into scheduled medicines with a Take button and medicines expiring within 30 days (`glow.tsx:71-84`, `medicine/store.ts:77,85`).
- Row subtitles for cups, next haircut and today's gym day are live (`glow.tsx:64-68,86,95-97`).
- Touch targets are at least 44 (`parts.tsx:58-66`, `glow.tsx:36-38`).

**Fake or broken today**
- Meal card slot times are fixed strings and the slot flips at 11, 16 and 19 with no night rule, so 2 am asks about Breakfast (`glow/store.ts:9-15`, `glow.tsx:46`). Meals older than 40 are dropped and nothing reads them (`glow/store.ts:61`).
- "Recharge" trail shows seeded steps (`glow.tsx:67,98`).
- "I feel sick" never shows an active sickness. "Nothing due today" shows even when the cabinet is empty (`glow.tsx:93,99`).
- Take toggles one dose and cannot log a second (`medicine/store.ts:60-68`).
- Day is read once per render and never ticks at midnight (`glow.tsx:47,67`).
- Every number is an in-file selector, there is no shared stats layer.

**Spec for real behaviour**
1. First run shows an empty Glow. Water 0 L of the goal, meal card empty, medicine group shows one row "Add your first medicine" that opens MedAdd, gym row "Pick a split", Recharge row trail "Not connected" until P3, sips row "No cups yet today", salon row "Log your first visit".
2. Water card reads `stats.waterToday()` and `stats.waterGoal()`. The quick button adds a quarter bottle or one glass, fires a light haptic, and shows a toast "Added 250 ml" with an Undo action that removes exactly that entry for 6 seconds.
3. Meal card picks its slot from the user's meal times (defaults 08:30, 13:30, 17:00, 20:30). The slot is the nearest window that has started. Between 00:00 and 04:59 the slot is last night's Dinner on yesterday's date. A meal record is written only when the user types food or taps a place. Empty text with the default place writes nothing. Text saves on blur and after 800 ms idle.
4. Medicine group lists every medicine with at least one reminder time or at least one dose logged in the last 7 days, plus medicines expiring in 30 days. A row with reminders shows "Take" until all doses planned today are logged, with the count "1 of 3" when more than one. After the last dose it shows "Taken 9:02 am". A long press on a taken row undoes the last dose. Expiry rows show "Expires in N days" or "Expired" and open MedAdd.
5. Empty cabinet shows "No medicine added yet." Cabinet with nothing due shows "Nothing due today".
6. Row subtitles come from stats: `cupsToday`, `salonNext`, `gymToday`, `sickActive`. When a sickness is active, the "I feel sick" row sub reads "Day 2. Fever" and the gym sub reads "Rest while sick" if Sick mode is on.
7. The Recharge trail shows today's steps when Health Connect is connected (P3), "Not connected" when not, and nothing before P3 ships the connect flow.
8. The screen listens to a shared `useToday()` hook that ticks on `AppState` active and at local midnight, so counts roll over without a reload. It uses `Intl` for the date, never a fixed time zone.
9. Accessibility: reading order is water, meal, medicine, rows. Each Take button reads "Take Vitamin D, 1 of 3". The water link reads "Open water, 1.25 litres of 2.5". Every row is at least 44 high, text wraps, nothing truncates a medicine name.
10. Offline: everything reads local stores. No spinner, no network call.

**Data model**: none owned. Reads `WaterEntry`, `Meal`, `Med`, `DoseLog`, `Illness`, `Visit`, `Cup`, `GymSession`.

**Dependencies**: `@/lib/stats` (new in P1), `@/lib/settings` (demo switch, meal times), `useToday` hook.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Health-01 | P1 | e2e (Playwright) | Fresh install, demo off | Open Glow | Water shows 0 L, medicine group shows "Add your first medicine", no seed text such as "Dal" or "Vitamin D" [R1] |
| GLOW-Health-02 | P1 | component | Water goal 2.5 L, bottle 1 L | Tap "¼ bottle" | Card shows 0.25 L and a toast with Undo [R2] |
| GLOW-Health-03 | P1 | component | Toast visible | Tap Undo | Total returns to 0 L and the entry is a tombstone [R2] |
| GLOW-Health-04 | P1 | unit | Time 02:10 on 11 Dec | `slotNow` | Slot Dinner, day 10 Dec [R3] |
| GLOW-Health-05 | P1 | unit | Times 10:59, 11:00, 15:59, 16:00, 18:59, 19:00 | `slotNow` | Breakfast, Lunch, Lunch, Snacks, Snacks, Dinner [R3] |
| GLOW-Health-06 | P1 | component | Meal card, empty | Tap "Eating out" with no food | Meal record exists with place "Eating out" and empty food [R3] |
| GLOW-Health-07 | P1 | component | Meal card, nothing touched | Leave the screen | No meal record written [R3] |
| GLOW-Health-08 | P1 | component | Med with 3 reminder times, 1 dose logged | Render | Row shows "Take" and "1 of 3" [R4] |
| GLOW-Health-09 | P1 | component | Med with 1 time, dose logged 9:02 am | Render | Row shows "Taken 9:02 am", long press undoes it [R4] |
| GLOW-Health-10 | P1 | component | Med expiring in 12 days | Render | Row shows "Expires in 12 days" and opens MedAdd [R4] |
| GLOW-Health-11 | P1 | component | Cabinet empty | Render | "No medicine added yet." [R5] |
| GLOW-Health-12 | P1 | component | Meds exist, none due | Render | "Nothing due today" [R5] |
| GLOW-Pull-01 | P1 | unit | Health Connect gave 6,420 steps and 7h 10m sleep today | `pulledLine` | "6,420 steps today, 7h 10m of sleep last night"; the Health Connect card shows it |
| GLOW-Pull-02 | P1 | unit | Older day only, hand-logged night, nothing | `pulledLine` | Names the day, ignores manual nights, empty text |
| GLOW-Health-13 | P1 | component | Active sickness day 2, Sick mode on | Render | Sick row "Day 2. Fever", gym row "Rest while sick" [R6] |
| GLOW-Health-14 | P1 | unit | Fake clock 23:59:50 then 00:00:10 | `useToday` ticks | Day key changes and water today is 0 [R8] |
| GLOW-Health-15 | P1 | unit | Locale de-DE | Format 1.25 L | "1,25 L" [R8] |
| GLOW-Health-16 | P1 | component | Screen reader on | Read the Take button | Label is "Take Vitamin D, 1 of 3" [R9] |
| GLOW-Health-17 | P1 | component | Medicine name of 60 characters, font scale 2 | Render | Name wraps, no ellipsis, row at least 44 [R9] |
| GLOW-Health-18 | P3 | e2e (Maestro) | Health Connect connected, 6,240 steps | Open Glow | Recharge trail "6,240 steps" [R7] |
| GLOW-Health-19 | P1 | component | Health Connect not available | Render | Recharge sub "Sleep, steps and gym" [R7] |
| GLOW-Health-20 | P1 | e2e (Playwright) | Airplane mode | Add water and log a dose | Both succeed, no error banner [R10] |
| GLOW-Week-01 | P1 | unit | No water entry this week | `waterWeek` | Null, so the stat is hidden, not shown as 0 |
| GLOW-Week-02 | P1 | unit | Entries from Tue, goal met on Tue only, today short | `waterWeek` | 1 of 2. Today counts only once its goal is met |
| GLOW-Week-03 | P1 | unit | Several drinks a day and a removed drink | `waterWeek` | Sums live drinks only |
| GLOW-Week-04 | P1 | unit | No medicine with a reminder time | `medsWeek` | Null |
| GLOW-Week-05 | P1 | unit | Two daily times, doses on some days | `medsWeek` | Due is every reminder time already passed, taken never passes due |
| GLOW-Week-06 | P1 | unit | Medicine added on Wed | `medsWeek` | Counts from Wed only |
| GLOW-Week-07 | P1 | unit | Dose taken early, or taken back | `medsWeek` | Early dose counts, taken back dose does not |
| GLOW-Week-08 | P1 | unit | No gym plan | `gymWeek` | Null |
| GLOW-Week-09 | P1 | unit | 3 planned days, 2 done this week, one last week, one discarded | `gymWeek` | 2 of 3 |
| GLOW-Week-10 | P1 | unit | Plan, nothing done | `gymWeek` | 0 of 3, a real zero |
| GLOW-Week-11 | P1 | unit | No manual sleep logs | `avgSleep` | Null |
| GLOW-Week-12 | P1 | unit | Manual nights in and out of the last 7 days | `avgSleep` | Averages the ones inside |
| GLOW-Week-13 | P1 | unit | Fresh install | `weekSummary` | Null, the card does not render |
| GLOW-Week-14 | P1 | unit | Only water has data | `weekSummary` | One stat, others hidden |
| GLOW-Week-15 | P1 | unit | All four have data | `weekSummary` | "1 of 1 water days on goal", "1 of 4 doses taken", "1 of 1 sessions done", "7h 12m average sleep", bar 0 to 1 |
| GLOW-Week-16 | P1 | unit | Bars high, middling, low, or sleep under 6 h | `weekLine` | A different dry line for each, sleep first |
| GLOW-Week-17 | P1 | unit | Any bars | `weekLine` | No em dash, no emoji |

### Water (`src/app/Water.tsx`)

- Purpose: log water against a daily goal with a bottle or glass, change size and goal.

**Works today**
- Bottle and glass modes, quarter, half and full taps, size pills in the SCOPE ranges (`water/store.ts:6-8`, `Water.tsx:47-49`).
- Daily reset on the first tap of a new day and Undo of the last tap (`water/store.ts:38-46`).
- Goal stepper in 0.25 L steps with clamps (`water/store.ts:37`, `Water.tsx:73-75`).
- Refill lines on the bottle for bottle mode (`Water.tsx:45`). On Android the bottle is a Skia tank (`water/Tank.native.tsx`) whose surface leans and sloshes with the phone tilt through the accelerometer. Web and tests use the SVG `Bottle`. Reduce motion is respected in both: no ripple, no slosh, level jumps.

**Fake or broken today**
- Seed 1,250 ml with an empty log, so Undo does nothing (`water/store.ts:33-34`). Undo is never disabled (`Water.tsx:61`).
- No history. A new day overwrites yesterday (`water/store.ts:39-40`).
- Goal change rewrites the meaning of past days because nothing stores past goals.
- No reminders, no entry list, no way to fix a wrong tap other than the last one.
- Sizes are five fixed pills. SCOPE says the user enters the size (`Water.tsx:70`).
- No note for people whose doctor limits fluids (SCOPE Rules, Water).
- Title "Hydration check" differs from the card title "Water" on Glow. The artboard owns the title, keep it.
- Day label uses a one time key at tap, midnight rollover shows 0 only after a reload of the selector (`water/store.ts:50`).

**Spec for real behaviour**
1. Each drink is a `WaterEntry` with `ml`, `at` and `day`. Today's total is the sum of live entries with `day` equal to today. The goal in force on a day is the last `goalHistory` item whose `from` is on or before that day.
2. Add buttons: bottle mode "¼ bottle", "½ bottle", "Full bottle", glass mode "Half glass", "1 glass", "2 glasses". Amount is the stored size times the fraction, rounded to 1 ml. Each tap gives a light haptic and a toast "Added 250 ml. Undo".
3. Undo removes the newest live entry of today and is disabled, with `accessibilityState.disabled`, when today has none. The toast Undo restores nothing else.
4. Size: pills plus an "Other" pill that opens a numeric field with the SCOPE range (bottle 500 to 2,000 ml, glass 150 to 400 ml). Out of range shows "Pick 0.5 to 2 L." or "Pick 150 to 400 ml." and does not save.
5. Goal: stepper in 0.25 L, min 0.5 L, max 5 L. A change writes a `goalHistory` item from today and leaves past days alone. A note under the goal reads "Told to limit fluids? Use your doctor's number."
6. Text under the total: remaining in bottles or glasses rounded up to a quarter ("1.5 bottles to go") and "Hydrated. Iconic." at or past goal. Past goal the total keeps counting and the bottle stays full.
7. Reminders: start time, end time and gap (30 to 240 min in 15 min steps, default 90 from 09:00 to 20:00). The scheduler writes one shot notifications for the next 48 hours with kind `water`, opening Water. It reschedules on app open, on each add, and on settings change. When the goal is met it cancels the rest of today. Body reads "1.2 L so far. A glass now?" using the live total. Quiet hours apply. Turning reminders on asks for notification permission. If denied the row reads "Notifications are off. Open settings" and nothing is scheduled.
8. Tap on the total opens "Today's drinks", a sheet listing entries with time and amount. Swipe or the row's Delete removes one with an Undo toast. A row can be edited to a past time today.
9. Midnight rollover: `useToday` ticks at local midnight. An entry added at 11:59 pm belongs to that day. DST changes do not move entries, `day` is stored at write.
10. The widget, QuickAdd and Brief call the same `addWater(ml)` and `stats.waterToday()`. No other store holds a water count.
11. Display uses `Intl.NumberFormat` for litres (decimal comma in many locales) and ml. No fluid ounces in this phase.
12. Empty drinks list reads "Dry so far. Go drink something.". The meal field placeholder is "What is on the plate?" (its label stays "What you ate"). Accessibility: bottle reads "Water bottle, 50% full". Add buttons read "Add ¼ bottle". Goal buttons read "Lower goal to 2.25 litres". Every control is at least 44. With reduce motion the level jumps and the wave stops.
13. Offline and large data: everything is local. A year of entries is under 3,000 records, selectors index by `day`.

**Data model**
```ts
type WaterPrefs = Rec & {
  mode: 'Bottle' | 'Glass',
  bottleMl: number,
  glassMl: number,
  goalHistory: { from: DayKey, goalMl: number }[],
  remind: { on: boolean, start: HHmm, end: HHmm, gapMin: number },
}
type WaterEntry = Rec & { ml: number, at: number, day: DayKey, source: 'app' | 'widget' | 'quickadd' }
```

**Dependencies**: `expo-notifications` (present), `@react-native-community/datetimepicker` (new, P1) for start and end, `src/lib/stats.ts`, `src/lib/notify` engine (the water planner returns `once` requests, D11), Pings screen row copy from `remind`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Water-01 | P1 | unit | Entries 250 on 9 Dec and 500 on 10 Dec | `waterOn('2026-12-10')` | 500 [R1] |
| GLOW-Water-02 | P1 | unit | Goal 2.5 L from 1 Dec, 3 L from 10 Dec | `goalOn('2026-12-09')` and `goalOn('2026-12-10')` | 2500 and 3000 [R1,R5] |
| GLOW-Water-03 | P1 | component | Bottle 1 L | Tap "½ bottle" | Entry of 500 ml, toast "Added 500 ml. Undo", haptic called [R2] |
| GLOW-Water-04 | P1 | component | Glass 150 ml | Tap "2 glasses" | Entry of 300 ml [R2] |
| GLOW-Water-05 | P1 | component | No entries today | Render | Undo is disabled [R3] |
| GLOW-Water-06 | P1 | component | Two entries today | Tap Undo twice | Total 0, third Undo disabled [R3] |
| GLOW-Water-07 | P1 | component | Entry added yesterday only | Render | Undo disabled, yesterday untouched [R3] |
| GLOW-Water-08 | P1 | unit | Bottle size input 2,100 | Validate | Error "Pick 0.5 to 2 L." and no save [R4] |
| GLOW-Water-09 | P1 | unit | Glass size input 149 and 150 | Validate | 149 rejected, 150 saved [R4] |
| GLOW-Water-10 | P1 | unit | Goal 0.5 L, press lower | Step | Stays 0.5 L [R5] |
| GLOW-Water-11 | P1 | unit | Goal 5 L, press raise | Step | Stays 5 L [R5] |
| GLOW-Water-12 | P1 | component | Goal screen | Render | Note "Told to limit fluids? Use your doctor's number." is present [R5] |
| GLOW-Water-13 | P1 | unit | Goal 2.5 L, bottle 1 L, 1.3 L drunk | Left text | "1.25 bottles to go" [R6] |
| GLOW-Water-14 | P1 | unit | Total at or above goal | Left text | "Hydrated. Iconic." and fill clamped to 100% [R6] |
| GLOW-Water-15 | P1 | unit | Remind 09:00 to 20:00 gap 90, now 10:00 | `planWater` | One shots at 10:30, 12:00, 13:30, 15:00, 16:30, 18:00, 19:30 for today, then tomorrow from 09:00 [R7] |
| GLOW-Water-16 | P1 | unit | Goal met at 14:00 | `planWater` | No more notifications scheduled for today [R7] |
| GLOW-Water-17 | P1 | component | Permission denied | Turn reminders on | Row reads "Notifications are off. Open settings", schedule not called [R7] |
| GLOW-Water-18 | P1 | component | Three entries | Open Today's drinks, delete one | Total drops, Undo toast restores it [R8] |
| GLOW-Water-19 | P1 | unit | Entry at 23:59:59 on 10 Dec, then clock 00:00:05 | Read today | Entry counted on 10 Dec, today is 0 [R9] |
| GLOW-Water-20 | P1 | unit | Entry written on a DST change day | Read | `day` equals the local date at write [R9] |
| GLOW-Water-21 | P1 | unit | QuickAdd parse "2 glasses" with glass 250 | Run | One entry of 500 ml, source `quickadd` [R10] |
| GLOW-Water-22 | P1 | unit | Locale de-DE | Format 1250 ml | "1,25 L" [R11] |
| GLOW-Water-23 | P1 | component | Screen reader | Focus Lower goal | "Lower goal to 2.25 litres" [R12] |
| GLOW-Water-24 | P4 | component | Reduce motion on | Render Bottle | No wave animation, level equals target at once [R12] |
| GLOW-Water-25 | P1 | unit | 3,000 entries | Compute today | Under 20 ms [R13] |
| GLOW-Water-26 | P1 | e2e (Playwright) | Fresh install | Open Water, tap "Full bottle", reload | Total 1 L persists [R1,R2] |
| GLOW-Water-27 | P1 | e2e (Maestro) | Reminders on | Wait for the notification | Tapping it opens Water [R7] |

### GymPlan (`src/app/GymPlan.tsx`)

- Purpose: Gym era home. Week at a glance, today's workout, week stats, what is next, the exercise library.

**Works today**
- Week tiles, today highlighted, done tick (`GymPlan.tsx:33-46`).
- Hero with today's day type, exercise count and focus, rest day variant (`GymPlan.tsx:47-55`).
- "Coming up" lists the next two training days (`GymPlan.tsx:22-29`).
- Biggest lift gain between the last two sessions (`gym/store.ts:176-185`).

**Fake or broken today**
- Duration "About N min" is `exercises * 9 / 5` rounded (`GymPlan.tsx:20`).
- "N of M this week" counts entries not days (`gym/store.ts:165`). Streak counts rest days and can start above zero with no workout (`gym/store.ts:168-174`).
- Third stat shows "0 new records" with no sense of period (`GymPlan.tsx:60`).
- Day tile tap opens the plan editor, not the day (`GymPlan.tsx:38`).
- Seeded 13 days of sessions (`gym/store.ts:53-62`).
- Sick and Travel modes are ignored (SCOPE Rules, Streaks).
- No first run state. `g.days[today]` assumes a plan always exists (`GymPlan.tsx:17`).
- "Exercise library" row opens a screen that can edit a day (`GymPlan.tsx:65`, `ExercisePick.tsx:22-37`).

**Spec for real behaviour**
1. First run has no plan. The hero reads "No plan. No pressure." with the line "Pick a split and we will build from there." and a button "Pick a split" that opens GymPlanEdit. Week tiles, stats and "Coming up" are hidden. The library row stays.
2. Tile tap on a training day opens GymDay for that day. Tile tap on a rest day does nothing except announce "Rest day". Long press, and the header Edit button, open GymPlanEdit with that day highlighted.
3. Hero shows today's day type, exercise count and focus. "About N min" shows only when at least 3 finished sessions of that day type exist, and uses their median rounded to 5. Rest day copy reads "Recover. Walk, stretch, sleep well" and has no button. With Sick mode on the hero reads "Sick mode is on. Rest up." and the button reads "Start anyway".
4. Stats: "this week" is distinct days with a finished session since Monday over planned training days. Streak counts consecutive local days ending today or yesterday where each day is a finished session, a planned rest day, or a Sick or Travel mode day. It needs at least one finished session in the run, otherwise 0. A planned day that is still ahead today does not break it. Best gain compares the heaviest logged set of the last two sessions of the same exercise, in the user's unit. When nothing qualifies the third stat reads "No records yet".
5. "Coming up" lists the next two training days with exercise count and opens that day.
6. The library row opens ExercisePick in browse mode (no day).
7. All weights format in the user's unit. 45 kg shows "99 lb" in lb mode, rounded to 0.5.
8. Today comes from `useToday()` and rolls at midnight.
9. Accessibility: each tile reads "Monday, Push, done" or "Tuesday, Pull". Tiles are at least 44 high. Stat labels are 14 px or larger.

**Data model**
```ts
type DayType = 'Push' | 'Pull' | 'Legs' | 'Upper' | 'Lower' | 'Full body' | 'Rest'
type GymPlan = Rec & {
  split: 'PPL' | 'Upper lower' | 'Full body' | 'Custom',
  days: { type: DayType, exercises: string[] }[],   // 7 items, Monday first
  units: 'kg' | 'lb',
  defaultRestSec: number,
  alarmId: string | null,
}
```
`exercises` holds exercise ids from the library (stable slugs such as `lat-pulldown`), not names.

**Dependencies**: `src/lib/stats.ts` (`gymWeek`, `gymStreak`, `gymBest`), day modes from `features/today/store` (`useMode`), `useToday`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-GymPlan-01 | P1 | e2e (Playwright) | Fresh install | Open Gym era | "No plan. No pressure.", "Pick a split" opens the editor [R1] |
| GLOW-GymPlan-02 | P1 | component | No plan | Render | No week tiles and no stats [R1] |
| GLOW-GymPlan-03 | P1 | component | Plan PPL, Thursday | Tap the Friday tile | GymDay opens with day 4 [R2] |
| GLOW-GymPlan-04 | P1 | component | Rest day tile | Tap | No navigation, announcement "Rest day" [R2] |
| GLOW-GymPlan-05 | P1 | component | Any tile | Long press | GymPlanEdit opens [R2] |
| GLOW-GymPlan-06 | P1 | unit | 2 finished Pull sessions | `typicalMinutes('Pull')` | null, hero hides the duration [R3] |
| GLOW-GymPlan-07 | P1 | unit | Pull sessions of 40, 50, 60 min | `typicalMinutes` | 50 [R3] |
| GLOW-GymPlan-08 | P1 | component | Sick mode on, training day | Render | "Sick mode is on. Rest up." and "Start anyway" [R3] |
| GLOW-GymPlan-09 | P1 | unit | Two sessions on one Monday | `weekStats` | thisWeek is 1 [R4] |
| GLOW-GymPlan-10 | P1 | unit | No sessions, plan has rest on Sunday | `gymStreak` on Sunday | 0 [R4] |
| GLOW-GymPlan-11 | P1 | unit | Sessions done Sat, Mon and Tue, Sunday is a planned rest, today Wed has a planned workout not yet done | `gymStreak` | 4 and today does not break it [R4] |
| GLOW-GymPlan-12 | P1 | unit | A missed planned Tuesday, no Sick mode | `gymStreak` | Resets to 0 [R4] |
| GLOW-GymPlan-13 | P1 | unit | Sick mode covers a missed Tuesday | `gymStreak` | Streak continues [R4] |
| GLOW-GymPlan-14 | P1 | unit | Heaviest set 40 kg then 42.5 kg | `gymBest` | +2.5 kg, in lb mode "+5.5 lb" [R4,R7] |
| GLOW-GymPlan-15 | P1 | component | No gains | Render | "No records yet" [R4] |
| GLOW-GymPlan-16 | P1 | component | Library row | Tap | ExercisePick opens in browse mode with no Add buttons [R6] |
| GLOW-GymPlan-17 | P1 | unit | 45 kg and lb mode | `weight` | "99 lb" [R7] |
| GLOW-GymPlan-18 | P1 | unit | Clock passes midnight Tue to Wed | `useToday` | Hero switches to Wednesday [R8] |
| GLOW-GymPlan-19 | P1 | component | Screen reader | Read a done tile | "Monday, Push, done" [R9] |
| GLOW-GymPlan-20 | P1 | component | Today Monday, Wed and Thu are training days, Tue rest | Render | "Coming up" lists Wednesday and Thursday with exercise counts and each opens that day [R5] |

### GymDay (`src/app/GymDay.tsx`)

- Purpose: do today's workout. Tick sets, run a rest timer, finish and log.

**Works today**
- Ticking a set toggles it and starts the rest timer with the exercise's rest (`GymDay.tsx:25-30`).
- Timer runs off a wall clock end time (`gym/timer.ts:17-27`). Set buttons are 44 and have checkbox roles (`GymDay.tsx:65-67`).
- Day param is validated to 0..6 (`GymDay.tsx:17`).
- Finish writes a log entry with minutes (`gym/store.ts:116-131`).

**Fake or broken today**
- Finish with no ticks discards the session and closes with no message (`GymDay.tsx:32-35`, `gym/store.ts:126-127`). No confirm for partial sessions.
- Session key includes today's date, so a session across midnight is lost (`gym/store.ts:85,118`).
- Logged weight is the plan, there is no reps or real weight per set (`gym/store.ts:124`).
- Timer state lives in a hook, so leaving the screen resets it. It only haptics, no notification (`gym/timer.ts:20-23`). The live region speaks every second (`GymDay.tsx:47`).
- Rest day shows a Finish button and an empty list (`GymDay.tsx:42,75`).
- No empty state when a training day has no exercises.
- Screen can sleep mid set.

**Spec for real behaviour**
1. A session is a record created by the first tick or the Start button. One active session at a time, stored in the gym store with its own id. It survives app kill, a locked phone and midnight. The session date is the local day of `startedAt`.
2. Each set row shows the number. A tap ticks the set with the planned reps and weight (or the last session's numbers when they exist). A long press, or the small edit icon next to the set group, opens a sheet with reps and weight fields for that set. The tick stores the real `reps`, `weightKg` and `doneAt`.
3. Rest timer lives in the store as `restEndsAt`. Ticking a set sets it from the exercise's rest (or the default). It schedules one local notification at that time on a low importance channel `gym-rest` titled "Rest over" body "Next set: Lat pulldown, set 2". Skip, Pause and a new tick cancel and replace it. In the foreground a haptic fires at zero. The big number is a live region that announces at 10 seconds and at 0 only.
4. Finish: if no set is ticked show a sheet "You have not ticked a single set." with "Discard", "Keep going". If some are ticked, finish at once. A toast "Workout saved. 52 min" gives Undo for 10 seconds that restores the active session. `minutes` is `endedAt - startedAt` rounded, minimum 1. Only ticked sets are logged.
5. Rest day: the header sub reads "Recover. Walk, stretch, sleep well", the Finish button is hidden, the card reads "Nothing to tick. Rest days never break your streak, so lie down."
6. Training day with no exercises: card "Empty day. Add something to lift." with a button "Add exercises" opening ExercisePick for that day.
7. Day param: not a number or outside 0 to 6 means today. A non-today day can be previewed and done, and the log date is the real date.
8. Keep the screen awake while a session is active (`expo-keep-awake`), released on finish, discard or leave.
9. Tapping an exercise name opens Exercise with `name` and `day` as today.
10. Accessibility: set buttons read "Lat pulldown, set 2 of 3, 45 kg, 12 reps, done". Timer reads "Rest timer, 1 minute 30". Everything is at least 44.
11. Edge cases: a session left open for over 12 hours asks "Finish this workout?" on next open and then logs it with `endedAt` at the last tick. Unit changes mid session convert the display only. Two sessions in one day are allowed and count as one day in stats.

**Data model**
```ts
type SetLog = { exerciseId: string, index: number, reps: number, weightKg: number, doneAt: number }
type GymSession = Rec & {
  date: DayKey,
  dayIndex: number,
  type: DayType,
  startedAt: number,
  endedAt: number | null,
  status: 'active' | 'done' | 'discarded',
  sets: SetLog[],
  restEndsAt: number | null,
  restNotifId: string | null,
}
```

**Dependencies**: `expo-notifications`, `expo-keep-awake` (new, P1), `expo-haptics`, a `gym-rest` Android channel, PingKind `gym` (app shell group adds it, P1).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-GymDay-01 | P1 | unit | No active session | Tick set 1 | Session created with `startedAt`, status active [R1] |
| GLOW-GymDay-02 | P1 | unit | Session started 23:50 | Finish at 00:10 next day | Logged with date of the start day and minutes 20 [R1] |
| GLOW-GymDay-03 | P1 | e2e (Maestro) | Active session | Kill and reopen the app | Same session and ticked sets are back [R1] |
| GLOW-GymDay-04 | P1 | component | Plan 12 reps 45 kg | Tick set 1 | Set stores reps 12 and 45 kg [R2] |
| GLOW-GymDay-05 | P1 | component | Last session 42.5 kg | Tick set 1 | Set stores 42.5 kg [R2] |
| GLOW-GymDay-06 | P1 | component | Set sheet open | Change to 10 reps 47.5 kg and save | Set stores 10 and 47.5 [R2] |
| GLOW-GymDay-30 | P1 | component | 2 of 3 bench sets ticked | Render GymDay | Bench card says "2 of 3 done"; untouched exercises say nothing |
| GLOW-GymDay-07 | P1 | unit | Tick with rest 90 s | `startRest` | Notification scheduled for now plus 90 s, previous id cancelled [R3] |
| GLOW-GymDay-08 | P1 | unit | Timer running | Skip | Notification cancelled, `restEndsAt` null [R3] |
| GLOW-GymDay-09 | P1 | component | Timer running, user leaves and returns | Render | Remaining time continues from `restEndsAt` [R3] |
| GLOW-GymDay-10 | P1 | component | Timer at 12 s then 10 s | Tick the clock | Live region announces only at 10 and 0 [R3,R10] |
| GLOW-GymDay-11 | P1 | component | No sets ticked | Tap Finish | Sheet "You have not ticked a single set." with Discard and Keep going [R4] |
| GLOW-GymDay-12 | P1 | component | 5 of 18 ticked | Tap Finish | Saved at once, toast "Workout saved. N min" with Undo [R4] |
| GLOW-GymDay-13 | P1 | component | Toast visible | Tap Undo | Session active again, log entry removed [R4] |
| GLOW-GymDay-14 | P1 | component | Rest day | Render | No Finish button, message shown [R5] |
| GLOW-GymDay-15 | P1 | component | Training day, no exercises | Render | "Empty day. Add something to lift." with "Add exercises" [R6] |
| GLOW-GymDay-16 | P1 | unit | Param "abc", "9", "-1" | Parse | Each returns today [R7] |
| GLOW-GymDay-17 | P1 | component | Active session | Mount and unmount | Keep awake activated then released [R8] |
| GLOW-GymDay-18 | P1 | component | Screen reader | Read set 2 | "Lat pulldown, set 2 of 3, 45 kg, 12 reps, not done" [R10] |
| GLOW-GymDay-19 | P1 | unit | Session open 14 h | App opens | Prompt "Finish this workout?" and end at last tick [R11] |
| GLOW-GymDay-20 | P1 | unit | Two finished sessions on Monday | `weekStats` | One day counted [R11] |
| GLOW-GymDay-21 | P1 | e2e (Playwright) | Plan seeded in the test | Tick two sets, Finish | GymPlan shows "1 of 3 this week" [R1,R4] |
| GLOW-GymDay-22 | P1 | component | Exercise card | Tap the name | Exercise opens with `name` and `day` [R9] |

### Exercise (`src/app/Exercise.tsx`)

- Purpose: one exercise. Demo, video link, sets, reps, weight, rest, form tips, swap.

**Works today**
- Lookup by name, sets and reps parsed from "3 × 12", weight with unit conversion, rest in seconds (`Exercise.tsx:44-55`).
- "Last time" reads the log (`Exercise.tsx:42,67`).
- Swap opens the picker with the day (`Exercise.tsx:62`).
- Looping figure respects reduce motion (`Exercise.tsx:19-24`).

**Fake or broken today**
- The demo is one drawing for every exercise, tagged "Looping demo" (`Exercise.tsx:15,26-28`).
- Tips are written for 10 of 120 exercises, the rest get equipment tips (`gym/library.ts:16-38`).
- "Watch full video" opens a search results page (`library.ts:46`, `Exercise.tsx:64`). A failed open is swallowed.
- An unknown or missing `name` silently shows another exercise (`Exercise.tsx:38-39`).
- Sets and reps are a free text row that silently clamps (`Exercise.tsx:49-53`). Weight and rest silently accept 0 or reset (`Exercise.tsx:54-55`).
- "Last time" is the planned weight, not a lifted one (see GymDay).
- Swap shows even when the exercise is not in the day (opened from the library).

**Spec for real behaviour**
1. The screen takes an exercise id. An unknown id shows "That exercise is not in the library." with a back button. No silent fallback.
2. Demo: P1 removes the "Looping demo" tag and the figure unless real media exists for the exercise. P3 plays a two frame image loop from a licensed set (see open question 5), still frame under reduce motion, with the credit line "Images: {source}" under it.
3. Video button: a curated video id per exercise opens `https://www.youtube.com/watch?v=` in the YouTube app, else the label reads "Search YouTube" and opens search. A failed open shows a toast "Could not open YouTube."
4. Fields: sets 1 to 10, reps 1 to 100, weight 0 to 500 kg (stored with 0.001 precision so 45 lb round trips), rest 10 to 600 s. Invalid input shows the field in the danger colour with a line "Sets: pick 1 to 10." and does not save. Valid input saves on blur. The sets and reps row accepts "3x12", "3 x 12", "3 × 12".
5. "Last time" shows the heaviest set of the last session as "Last time 42.5 kg for 12" and "First time" when none.
6. Form tips: show only the written tips. No tips means the section is hidden. A fixed line under the tips reads "Stop if something hurts."
7. Swap shows only when `day` is set and the exercise is in that day's plan.
8. Weight unit follows the plan. Switching units never changes the stored kg.
9. Accessibility: fields have labels equal to their row titles. Text 14 or larger. The tag text on the demo is not the only carrier of meaning.

**Data model**: owns `Exercise` (static library, versioned by `LIBRARY_VERSION`) and the plan's per-exercise settings.
```ts
type ExerciseCfg = Rec & { exerciseId: string, sets: number, reps: number, weightKg: number, restSec: number | null }
type LibraryExercise = {
  id: string, name: string, muscle: 'Back' | 'Chest' | 'Legs' | 'Arms' | 'Core' | 'Shoulders',
  gear: string, tips: string[], videoId: string | null, imageFrames: [string, string] | null,
}
```

**Dependencies**: `Linking`, P3 bundled or downloaded images (`expo-file-system`, `expo-image`), `expo-localization` not needed.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Exercise-01 | P1 | component | id "nope" | Render | "That exercise is not in the library." [R1] |
| GLOW-Exercise-02 | P1 | component | Exercise without media | Render | No "Looping demo" tag and no figure [R2] |
| GLOW-Exercise-03 | P3 | component | Exercise with frames, reduce motion on | Render | Shows frame 1 only, credit line present [R2] |
| GLOW-Exercise-04 | P1 | component | Video id set | Tap button | `Linking.openURL` called with the watch URL [R3] |
| GLOW-Exercise-05 | P1 | component | No video id | Render | Button reads "Search YouTube" [R3] |
| GLOW-Exercise-06 | P1 | component | `openURL` rejects | Tap | Toast "Could not open YouTube." [R3] |
| GLOW-Exercise-07 | P1 | unit | Inputs "3x12", "3 x 12", "3 × 12", "12" | Parse sets and reps | First three give 3 and 12, last is invalid [R4] |
| GLOW-Exercise-08 | P1 | unit | Sets 0, 11 | Validate | Error "Sets: pick 1 to 10." [R4] |
| GLOW-Exercise-09 | P1 | unit | Reps 101, weight 501, rest 9 | Validate | Each rejected with its own message [R4] |
| GLOW-Exercise-10 | P1 | unit | 45 lb entered | Store and read back in lb | 45 lb, stored 20.412 kg [R4,R8] |
| GLOW-Exercise-11 | P1 | component | Last session 42.5 kg x 12 | Render | "Last time 42.5 kg for 12" [R5] |
| GLOW-Exercise-12 | P1 | component | No history | Render | "First time" [R5] |
| GLOW-Exercise-13 | P1 | component | Exercise with no written tips | Render | Form tips section absent, "Stop if something hurts." absent [R6] |
| GLOW-Exercise-14 | P1 | component | Opened with no `day` | Render | No Swap button [R7] |
| GLOW-Exercise-15 | P1 | component | Opened with `day` and exercise in plan | Render | Swap button present [R7] |
| GLOW-Exercise-16 | P1 | component | Font scale 2 | Render | Everything wraps and fields stay at least 44 [R9] |

### ExercisePick (`src/app/ExercisePick.tsx`)

- Purpose: choose, swap or browse exercises from the library, by muscle group or search.

**Works today**
- 120 exercises in five groups, search by name or equipment, play tile opens the exercise (`gym/library.ts:8-14`, `ExercisePick.tsx:27-28,56`).
- Add or remove for a day, swap in place (`ExercisePick.tsx:30-38`).
- Rows are at least 64 high and buttons 44 (`ExercisePick.tsx:55,65`).

**Fake or broken today**
- One mode does three jobs. Opened from Gym era with no day it picks the next non-rest day and edits it (`ExercisePick.tsx:22-25,37`). On an all rest plan it edits a rest day.
- Back and Done always go to GymPlanEdit, even when the user came from Exercise (`ExercisePick.tsx:42`). Swap always returns to GymDay (`ExercisePick.tsx:34`).
- Swapping to an exercise already in the day deletes the original instead (`gym/store.ts:107`).
- Search ignores muscle group and does not cope with accents or extra spaces (`ExercisePick.tsx:28`).
- The note under the list promises demos (`ExercisePick.tsx:73`).
- Shoulder moves are filed under Chest and there is no Shoulders group (`library.ts:10`).

**Spec for real behaviour**
1. Three modes by params. `browse` (no `day`): rows have no Add button, a tap opens Exercise, header sub "Browse. 120 exercises". `pick` (`day`): Add or Added toggles, header sub "Picking for: Pull day. 4 added". `swap` (`day` and `swap`): buttons read "Swap in" or "Current".
2. Search matches name, equipment and muscle group, case and accent insensitive, trims spaces, debounced by 150 ms. Result rows show "Equipment. Muscle". No result reads "No exercise called “{q}”." Results render in a `FlatList`.
3. Swap to an exercise already in the day shows the button disabled as "In plan". The original is never removed by a swap.
4. Pick mode on a Rest day asks "This is a rest day. Make it a training day?" with "Make it Push" style options for the day types, then continues. Declining leaves the plan alone.
5. Back and Done return to whichever screen opened the picker through history. Swap returns to Exercise or GymDay, whichever called.
6. Haptic on every add and swap. A toast "Added Squat to Legs day" with Undo on pick.
7. Library data: add a Shoulders group and move shoulder moves into it (decision in open question 7). Until then the groups stay as they are.
8. The note under the list is replaced in P1 by "Tap the play tile to open an exercise." and returns to the demo wording only when P3 media exists.
9. Accessibility: each row has two controls with labels "Open Squat" and "Add Squat to Legs day". The Added state is announced. Rows are at least 64 high.

**Data model**: none owned. Writes `GymPlan.days[i].exercises`.

**Dependencies**: `gym/library.ts`, `FlatList`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-ExercisePick-01 | P1 | component | No `day` param | Render | No Add buttons, header "Browse. 120 exercises" [R1] |
| GLOW-ExercisePick-02 | P1 | component | Browse mode, all rest plan | Tap a row | Exercise opens, plan unchanged [R1] |
| GLOW-ExercisePick-03 | P1 | component | `day` 1 Pull | Tap Add on Squat | Plan day 1 contains `squat` and the header says "5 added" [R1] |
| GLOW-ExercisePick-04 | P1 | unit | Query "  Pull UP " | Search | Returns Pull-up [R2] |
| GLOW-ExercisePick-05 | P1 | unit | Query "dumbbell" and query "legs" | Search | Equipment match and muscle match both return rows [R2] |
| GLOW-ExercisePick-06 | P1 | component | Query "zzz" | Render | "No exercise called “zzz”." [R2] |
| GLOW-ExercisePick-07 | P1 | unit | Swap Squat to Lunges, Lunges already in day | Press | Button disabled "In plan", plan unchanged [R3] |
| GLOW-ExercisePick-08 | P1 | component | Swap Squat to Leg press | Press | Squat replaced at the same index [R3] |
| GLOW-ExercisePick-09 | P1 | component | `day` is a Rest day | Tap Add | Prompt to make it a training day, Decline leaves Rest [R4] |
| GLOW-ExercisePick-10 | P1 | component | Opened from Exercise | Tap Done | Returns to Exercise [R5] |
| GLOW-ExercisePick-11 | P1 | component | Pick mode | Tap Add | Toast with Undo, Undo removes it [R6] |
| GLOW-ExercisePick-12 | P1 | component | Render | Read the note | No mention of demos [R8] |
| GLOW-ExercisePick-13 | P1 | component | Screen reader | Focus Add on Squat | "Add Squat to Legs day" [R9] |
| GLOW-ExercisePick-14 | P4 | unit | Library | Check groups | Shoulder moves sit in Shoulders, each exercise in exactly one group [R7] |

### GymPlanEdit (`src/app/GymPlanEdit.tsx`)

- Purpose: choose a split, set each day's type and exercises, default rest, units and the gym alarm.

**Works today**
- Split presets, per day exercise count, Cancel restores a snapshot from the header (`GymPlanEdit.tsx:16-27`).
- Rest field clamps to 600 (`GymPlanEdit.tsx:27`). Units cycle row (`GymPlanEdit.tsx:53`).

**Fake or broken today**
- Edits apply to the persisted store as you type. Save only saves the rest time. Android back keeps the edits (`GymPlanEdit.tsx:20-31`).
- Choosing a split or long pressing a day wipes custom exercises with no confirm and no undo (`gym/store.ts:96,98-105`). The long press is explained only in a note (`GymPlanEdit.tsx:37,49`).
- Invalid default rest silently becomes 90 (`GymPlanEdit.tsx:27`).
- Gym alarm row shows a string that no alarm uses (`GymPlanEdit.tsx:51`, `gym/store.ts:93`).
- Units is a tap to cycle row, you cannot see the other choice (`GymPlanEdit.tsx:53`).

**Spec for real behaviour**
1. The screen edits a draft held in component state. Save writes the plan in one store action. Cancel, the header back and the Android back gesture ask "Discard changes?" with "Discard" and "Keep editing" only when the draft differs. No change leaves at once.
2. Choosing a split that replaces days that hold user picked exercises shows "Replace your plan? Your picks for each day will reset." with "Replace" and "Cancel". Replace gives an Undo toast for 10 seconds. "Custom" keeps the days as they are.
3. Each day row opens ExercisePick in pick mode. A chevron button "Day type" on each row opens a sheet with the seven types. The long press stays as a shortcut and the screen reader gets a custom action "Change day type". Changing type resets that day's exercises to the type default, after a confirm when they were customised.
4. Default rest: numeric, 10 to 600 s. Invalid input shows "Pick 10 to 600 seconds." and Save is blocked.
5. Units: a two option segmented control kg and lb. It changes display only.
6. Gym alarm row reads the linked alarm's time from the alarms store or "Off". Tap opens AlarmEdit with the title "Gym" and saves the alarm id in `alarmId`. Deleting the alarm elsewhere shows "Off".
7. A plan with no training day shows a note "No training days. That is a rest week." and still saves.
8. Accessibility: day rows read "Monday, Push, 6 exercises. Opens the library." with the custom action. Controls are at least 44.

**Data model**: writes `GymPlan` (see GymPlan).

**Dependencies**: `features/alarms` store for the link, `BackHandler` (Android back), confirm sheet from `@/ui`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-GymPlanEdit-01 | P1 | component | Draft changed | Tap Cancel | Prompt "Discard changes?", Discard leaves the stored plan unchanged [R1] |
| GLOW-GymPlanEdit-02 | P1 | component | Draft changed | Android back | Same prompt [R1] |
| GLOW-GymPlanEdit-03 | P1 | component | Draft untouched | Tap Cancel | Leaves with no prompt [R1] |
| GLOW-GymPlanEdit-04 | P1 | component | Draft changed | Tap Save | One store write, screen closes [R1] |
| GLOW-GymPlanEdit-05 | P1 | component | Custom picks on 3 days | Choose "Upper lower" | Confirm sheet "Replace your plan?" [R2] |
| GLOW-GymPlanEdit-06 | P1 | component | Replace confirmed | Tap Undo in toast | Previous days restored [R2] |
| GLOW-GymPlanEdit-07 | P1 | component | Any day | Tap the day type chevron | Sheet lists 7 types [R3] |
| GLOW-GymPlanEdit-08 | P1 | component | Day with customised exercises | Change type | Confirm, then defaults for the new type [R3] |
| GLOW-GymPlanEdit-09 | P1 | component | Screen reader | List custom actions on a day row | Contains "Change day type" [R3,R8] |
| GLOW-GymPlanEdit-10 | P1 | unit | Rest "9", "601", "90" | Validate | First two error "Pick 10 to 600 seconds.", last saves [R4] |
| GLOW-GymPlanEdit-11 | P1 | component | Segment kg and lb | Tap lb | Plan units lb, stored kg unchanged [R5] |
| GLOW-GymPlanEdit-12 | P1 | component | No linked alarm | Render | Row trail "Off" [R6] |
| GLOW-GymPlanEdit-13 | P1 | component | Linked alarm at 06:50 | Render | Row trail "6:50 am" in a 12 hour locale, "06:50" in 24 hour [R6] |
| GLOW-GymPlanEdit-14 | P1 | component | All days Rest | Render | Note "No training days. That is a rest week." and Save enabled [R7] |
| GLOW-GymPlanEdit-40 | P1 | component | Default rest "5" | Press Save | Buzzes once, nothing saved, red "Pick 10 to 600 seconds." under the rest row |

### Sips (`src/app/Sips.tsx`)

- Purpose: coffee and tea log. Caffeine against a daily limit, a last cup time, a 7 day chart, your usuals.

**Works today**
- Caffeine table and size factors match SCOPE (`sips/store.ts:11,15,24`). Bar turns orange above 75% of the limit and red above the limit (`sips/store.ts:27-31`, `Sips.tsx:90`).
- Hero message, 7 day chart, today list, limit field with clamp (`Sips.tsx:65,93,22-54,125-127`).
- Empty today text exists (`Sips.tsx:119`).

**Fake or broken today**
- Seed of 21 cups including a cup later today, Indian drinks, ₹ prices, "Blue Tokai, HSR Layout" (`sips/store.ts:68-86,91-93`).
- Quick buttons are fixed to filter kaapi, masala chai and green tea (`Sips.tsx:14-18`). No undo (`Sips.tsx:67-70`).
- Usual "Log" opens the form. Usual notes are fixed strings such as "Home. 2 a day" (`Sips.tsx:73`, `sips/store.ts:91-93`).
- Cups are pruned after 60 days (`sips/store.ts:97`).
- "1 low" is fixed (`Sips.tsx:128`). Average is a rounded integer that includes today (`Sips.tsx:31`).
- Last cup by is free text, bad text becomes 9:00 (`Sips.tsx:124`, `lib/notify.ts:29`). Limit up to 1,000 (`Sips.tsx:127`).
- No last cup ping. No edit or delete.
- Chart labels 13 px (`Sips.tsx:44-47`). The bar colour legend is not explained.

**Spec for real behaviour**
1. Caffeine per cup is `round(mg[drink] * size factor)` with the SCOPE table (small 0.7, large 1.4). Levels at the default 400: 300 mg is ok, 301 is high (orange), 400 is high, 401 is over (red). With another limit L: ok up to 0.75 L, high up to L, over above L.
2. Quick buttons are the user's three most logged combinations of drink, size and milk. Before 3 distinct logs they fill with Coffee (Americano), Tea (black tea) and Green tea. A tap logs now with a haptic and a toast "Logged Coffee. Undo".
3. Hero shows cups and mg today. Message: ok "Room for 140 mg more. Last cup by 3 pm." Past the last cup time "Past 3 pm. Protect your sleep." High adds "Close to your limit." Over reads "Over your limit. Switch to water for today." Room never shows below 0.
4. Chart: last 7 days with today last. Each bar is the cup count, coloured by that day's mg level (ink for today). Beside the title a one line legend "Orange is close to your limit." The average is over the last 7 complete days, one decimal, "Avg 2.6 a day", and "No data yet" with no cups. Each bar reads "Mon 9. 3 cups. 260 mg".
5. Today list: each row opens SipAdd in edit mode. Swipe or long press shows Delete with an Undo toast. Prices show in the cup's own currency. Empty text stays "No cups yet today."
6. Usuals: a tap logs one cup now and shows the toast with Undo. A long press opens edit or delete. The row sub is computed ("Blue Tokai. Usually ₹290" from the last 3 prices at that place, "Home. About 2 a day" from the last 14 days). Empty text "Log a cup and save it as a usual."
7. Last cup by uses a time picker. Daily limit is a stepper in 25 mg, min 50, max 600, default 400.
8. The beans row reads `stats.suppliesLow({kinds:['coffee','tea']})`. It hides when the user has no such supply, shows "All good" at zero and "N low" otherwise, and opens Supplies.
9. Notifications: on each logged cup, if now is earlier than last cup time minus 30 minutes, schedule one shot `sip` ping at that time ("Last cup in 30 minutes. 3 cups, 260 mg so far.") replacing any earlier one that day. If the limit is passed, no ping. The ping opens Sips and lands in Inbox. Permission and pings off follow the shared rules.
10. Midnight: a cup at 00:30 counts for the new calendar day. Time zone changes keep stored `at` and recompute the day in the phone's zone.
11. All cups are kept. Selectors read only the last 7 days for the chart.
12. Accessibility: quick buttons read "Log Coffee". Bar chart has a summary label and per bar labels. Row text is 14 or larger. 44 touch targets.
13. Huge data: 5,000 cups render only today and the 7 day aggregates.

**Data model**
```ts
type Cup = Rec & {
  drink: string, size: 'Small' | 'Medium' | 'Large', milk: string, sugar: string,
  where: 'Home' | 'Cafe' | 'Office', place: string,
  price: Money | null, at: number, mg: number,
}
type Usual = Rec & { cup: Omit<Cup, keyof Rec | 'at' | 'mg'>, label: string }
type SipsPrefs = Rec & { limitMg: number, lastCup: HHmm }  // no notification ids (D11)
```

**Dependencies**: `expo-notifications`, `@react-native-community/datetimepicker`, supplies stat from `features/supplies`, `Intl`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Sips-01 | P1 | unit | Each drink at each size | `caffeine` | Matches SCOPE table, espresso small 46, latte large 182 [R1] |
| GLOW-Sips-02 | P1 | unit | Limit 400, mg 300, 301, 400, 401 | `level` | ok, high, high, over [R1] |
| GLOW-Sips-03 | P1 | unit | Limit 200, mg 150, 151, 200, 201 | `level` | ok, high, high, over [R1] |
| GLOW-Sips-04 | P1 | component | No cups | Render | Quick buttons Coffee, Tea, Green tea [R2] |
| GLOW-Sips-05 | P1 | unit | 5 flat whites, 3 chai, 2 matcha | `quickSet` | Flat white, chai, matcha in that order [R2] |
| GLOW-Sips-06 | P1 | component | Quick button | Tap | Cup logged, toast with Undo, haptic [R2] |
| GLOW-Sips-07 | P1 | component | Toast | Tap Undo | Cup tombstoned [R2] |
| GLOW-Sips-08 | P1 | unit | 330 mg, limit 400, last cup 15:00, time 10:00 | `heroMessage` | "Room for 70 mg more. Last cup by 3 pm." [R3] |
| GLOW-Sips-09 | P1 | unit | Same, time 16:00 | `heroMessage` | "Past 3 pm. Protect your sleep." [R3] |
| GLOW-Sips-10 | P1 | unit | 450 mg | `heroMessage` | "Over your limit. Switch to water for today." and never a negative room [R3] |
| GLOW-Sips-11 | P1 | unit | Counts 3, 4, 2, 5, 3, 1, 2 on the 7 days before today and 4 cups today | `avg7` | 2.9 and today excluded [R4] |
| GLOW-Sips-12 | P1 | component | No cups | Render chart | "No data yet" [R4] |
| GLOW-Sips-13 | P1 | component | Screen reader | Focus a bar | "Mon 9. 3 cups. 260 mg" [R4,R12] |
| GLOW-Sips-14 | P1 | component | Today row | Swipe, Delete | Row removed, Undo restores [R5] |
| GLOW-Sips-15 | P1 | component | Cup with price in EUR | Render | Price shown with the euro sign [R5] |
| GLOW-Sips-16 | P1 | component | Usual | Tap | One cup logged, no navigation [R6] |
| GLOW-Sips-17 | P1 | unit | Last 3 prices 280, 290, 300 at one place | `usualNote` | "Usually 290" shown as currency [R6] |
| GLOW-Sips-18 | P1 | component | No usuals | Render | "Log a cup and save it as a usual." [R6] |
| GLOW-Sips-19 | P1 | unit | Limit 40 and 700 | Validate | Clamped to 50 and 600 [R7] |
| GLOW-Sips-20 | P1 | component | Supplies has no coffee item | Render | Beans row hidden [R8] |
| GLOW-Sips-21 | P1 | component | 1 coffee supply low | Render | Trail "1 low" [R8] |
| GLOW-Sips-22 | P1 | unit | Last cup 15:00, log at 10:00 with 2 cups | `planSipPing` | One shot at 14:30 with the live totals [R9] |
| GLOW-Sips-23 | P1 | unit | Log at 14:45 | `planSipPing` | No ping [R9] |
| GLOW-Sips-24 | P1 | unit | Limit passed | `planSipPing` | No ping [R9] |
| GLOW-Sips-25 | P1 | unit | Cup at 00:30 on 11 Dec | `cupsOn('2026-12-11')` | Includes it [R10] |
| GLOW-Sips-26 | P1 | unit | Cup 90 days old | Add a new cup | Old cup still stored [R11] |
| GLOW-Sips-27 | P1 | unit | 5,000 cups | Aggregates for the screen | Under 30 ms [R13] |
| GLOW-Sips-28 | P1 | e2e (Playwright) | Fresh install | Open Sips, tap "+ Coffee", reload | One cup, 130 mg [R2] |

### SipAdd (`src/app/SipAdd.tsx`)

- Purpose: log or edit one cup with size, milk, sugar, place, price and time. Optionally save it as a usual.

**Works today**
- Prefill from a usual or from the last cup (`SipAdd.tsx:19-27`). Live caffeine row (`SipAdd.tsx:29,60`).
- Saves a usual with a dedupe by name and place (`SipAdd.tsx:42`, `sips/store.ts:98`).
- Chip and pill controls at 44 or more.

**Fake or broken today**
- First run default is Flat white, Oat, Cafe (`SipAdd.tsx:24`).
- Time is free text, bad text becomes 9:00, a later time is clamped to now with no message (`SipAdd.tsx:33,41`). No date, so a cup cannot be added for yesterday.
- "Save as a usual" is on by default (`SipAdd.tsx:25,63`) and the note promises one tap (`SipAdd.tsx:69`).
- Price is whole rupees only with a fixed ₹ (`SipAdd.tsx:39,58`).
- Cannot edit or delete a cup.
- A usual with the same name and place but another size is dropped, not updated (`sips/store.ts:98`).

**Spec for real behaviour**
1. Prefill: from `usual` param, else the last cup, else Americano, Medium, no milk, no sugar, Home. Never a cafe or a brand.
2. Date and time use native pickers. Date defaults to today, allows the last 30 days, not the future. Time defaults to now. A future time on today is refused with "That time has not happened yet." The header sub reads the chosen date and time.
3. Cafe name shows only for Cafe. It suggests the 5 most recent places as chips. No fixed placeholder brand, the hint is "Cafe name".
4. Price field is decimal, uses the locale's separator, max 2 decimals for currencies that have them, rejects negative and above 100,000. The currency comes from settings (device region by default) and is shown as the prefix. Stored as `Money`.
5. "Save as a usual" is off by default. It turns on automatically after the same combination is logged for the third time, with the note "You log this a lot. Save it as a usual?" Saving a usual that matches by drink, size, milk and place updates its price instead of dropping it.
6. Edit mode (`id` param) loads the cup, shows "Edit cup" and a Delete button below the form with a confirm "Delete this cup?" and an Undo toast on the list.
7. Caffeine row stays "Estimated from drink and size" and recalculates on every change. Large espresso reads 91 mg.
8. Accessibility: chips use the radio pattern with the selected state announced. Price field label "Paid". Time and date rows are buttons with the value in the label.

**Data model**: writes `Cup` and `Usual` (see Sips).

**Dependencies**: `@react-native-community/datetimepicker`, `Intl.NumberFormat`, settings currency.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-SipAdd-01 | P1 | component | No cups, no usual | Render | Americano, Medium, None, None, Home [R1] |
| GLOW-SipAdd-02 | P1 | component | `usual` param | Render | Form matches the usual [R1] |
| GLOW-SipAdd-03 | P1 | component | Date picker | Open | Future dates disabled, 31 days back disabled [R2] |
| GLOW-SipAdd-04 | P1 | unit | Today, time 3 hours ahead | Save | Error "That time has not happened yet." and no write [R2] |
| GLOW-SipAdd-05 | P1 | unit | Yesterday 22:00 chosen | Save | Cup `at` is yesterday 22:00 local [R2] |
| GLOW-SipAdd-06 | P1 | component | Where is Home | Render | No cafe field [R3] |
| GLOW-SipAdd-07 | P1 | component | Three earlier places | Choose Cafe | Three chips shown [R3] |
| GLOW-SipAdd-08 | P1 | unit | Inputs "4,50" in de-DE, "-1", "100001" | Parse price | 450 minor, reject, reject [R4] |
| GLOW-SipAdd-09 | P1 | component | JPY currency | Enter price | No decimals allowed [R4] |
| GLOW-SipAdd-10 | P1 | component | Fresh form | Render | "Save as a usual" unchecked [R5] |
| GLOW-SipAdd-11 | P1 | unit | Same combo logged for the 3rd time | Open the form | Prompt note shown and checkbox on [R5] |
| GLOW-SipAdd-12 | P1 | unit | Usual with price 290, save the same combo at 300 | Save as usual | Usual price 300, count unchanged [R5] |
| GLOW-SipAdd-13 | P1 | component | Edit mode | Tap Delete, confirm | Cup tombstoned, Undo toast on Sips [R6] |
| GLOW-SipAdd-14 | P1 | unit | Espresso Large | `caffeine` | 91 [R7] |
| GLOW-SipAdd-15 | P1 | component | Screen reader | Focus size "Large" | Reads "Size, Large, selected" or "not selected" [R8] |
| GLOW-SipAdd-40 | P1 | component | Price typed as ".." | Press Save | Buzzes once, nothing saved, red "Enter the price as a number." under the price |

### Salon (`src/app/Salon.tsx`)

- Purpose: haircut and salon log. When the next cut is due, last visits, go-to place and barber.

**Works today**
- Countdown from the newest visit and its interval (`salon/store.ts:61-66`, `Salon.tsx:13-14,27-28`).
- Visit rows, go-to place and barber by most frequent (`Salon.tsx:16-20,36-39`, `salon/store.ts:69-73`).
- Show last cut is disabled with no visits (`Salon.tsx:31`).

**Fake or broken today**
- Three seeded visits in rupees (`salon/store.ts:35-39`).
- "Remind me" opens a generic reminder editor (`Salon.tsx:30`). Nothing is scheduled.
- Any visit resets the countdown, including a manicure (`salon/store.ts:61-66`).
- Empty list shows only the "Visits" heading (`Salon.tsx:34-35`).
- `visits[0]` is assumed newest (`salon/store.ts:62`).
- Rupees fixed (`dates.ts:77`).

**Spec for real behaviour**
1. Empty: hero shows "Not yet" and "Log a visit to start the countdown". The list area shows "No visits yet. Log your first cut." with a button "Log a visit". Go-to rows are hidden.
2. Next haircut uses the newest visit whose services include Haircut, Fade or Hair colour, and its `repeatWeeks`. No such visit means "Not yet". Copy: "In 6 days", "Today", "3 days late". Sub: "You go every 4 weeks. Last one 22 days ago".
3. List is sorted by date descending at read time, rendered in a `FlatList`, and holds 500 visits without lag.
4. "Remind me" becomes a toggle button reading "Remind me" or "Reminder on". On, it schedules a one shot ping on the due date at 09:00 ("Haircut day. Last time: Fade at Kut Kings.") with a new PingKind `salon`. It reschedules on any save or delete and cancels with no due date. A due date in the past schedules nothing and the button shows "Overdue. Book it". Denied permission shows "Notifications are off. Open settings".
5. Go-to place and barber come from the last 10 visits. A tie goes to the most recent.
6. Prices use the visit's currency. Dates use `Intl` ("17 Nov" or "Nov 17" by locale).
7. Accessibility: the head art is decorative and hidden from the screen reader. Rows read "17 November. Fade, beard trim. Imran, Kut Kings. 650 rupees".
8. Offline and time zone: due dates are local calendar days. A leap year interval of 52 weeks from 29 Feb 2028 lands on 27 Feb 2029.

**Data model**
```ts
type Visit = Rec & {
  date: DayKey,
  services: string[],
  exactText: string,
  place: string,
  barber: string,
  price: Money | null,
  tipped: boolean,
  rating: 'Fire' | 'Good' | 'Okay' | 'Meh' | null,
  products: string,
  repeatWeeks: number,
  photos: { before: string | null, after: string | null, ref: string | null },
}
type SalonPrefs = Rec & { reminderOn: boolean, reminderTime: HHmm }  // no notification ids (D11)
```

**Dependencies**: `expo-notifications`, PingKind `salon`, `Intl`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Salon-01 | P1 | e2e (Playwright) | Fresh install | Open Fresh cuts | "Not yet", "No visits yet. Log your first cut.", button works [R1] |
| GLOW-Salon-02 | P1 | unit | Newest visit is Manicure, older is Fade 20 days ago, every 4 | `nextVisit` | Due in 8 days from the Fade [R2] |
| GLOW-Salon-03 | P1 | unit | Only Manicure visits | `nextVisit` | null [R2] |
| GLOW-Salon-04 | P1 | unit | Due 3 days ago | `whenText` | "3 days late" [R2] |
| GLOW-Salon-05 | P1 | unit | Visits out of order | `sortedVisits` | Newest first [R3] |
| GLOW-Salon-06 | P1 | component | 500 visits | Render | First paint under 200 ms and only a window mounted [R3] |
| GLOW-Salon-07 | P1 | unit | Due in 6 days | `planSalonPing` | One shot at 09:00 on the due day [R4] |
| GLOW-Salon-08 | P1 | unit | Due date in the past | `planSalonPing` | Nothing scheduled, button "Overdue. Book it" [R4] |
| GLOW-Salon-09 | P1 | component | Permission denied | Tap Remind me | "Notifications are off. Open settings" [R4] |
| GLOW-Salon-10 | P1 | unit | Places A, A, B, B, B (newest B) and tie A, B, A, B | `goTo` | B and B (newest) [R5] |
| GLOW-Salon-11 | P1 | unit | Visit on 29 Feb 2028, every 52 weeks | `dueDate` | 27 Feb 2029 [R8] |
| GLOW-Salon-12 | P1 | component | Screen reader | Focus a row | Includes date, services, who, price [R7] |
| GLOW-Salon-13 | P1 | unit | Visit on 17 Nov 2026, locales en-US and en-GB | `formatDay` | "Nov 17" and "17 Nov" [R6] |

### SalonVisit (`src/app/SalonVisit.tsx`)

- Purpose: one visit. Photos, what you got, how to ask for it again, price, rating, products, copy text.

**Works today**
- Before and after tiles pick a photo and store it on the visit (`SalonVisit.tsx:17-31`). Reference photo shown when set (`SalonVisit.tsx:64-69`).
- Copy for next visit writes a ready text and confirms with "Copied" (`SalonVisit.tsx:51-55,85`, `salon/store.ts:85-87`).
- Edit opens SalonAdd (`SalonVisit.tsx:59`).

**Fake or broken today**
- Cartoon heads stand in for missing photos, "Before" is always long hair (`SalonVisit.tsx:61-62`).
- An unknown id shows the newest visit (`SalonVisit.tsx:35`). The "gone" state exists only for an empty list (`SalonVisit.tsx:43-48`).
- Picked photo path is a temporary URI (`glow/photo.ts:7`).
- No delete. No way to remove a photo.
- "Copied" has no announcement for screen readers.

**Spec for real behaviour**
1. An unknown or deleted id shows "This visit is gone." with a back button. Never another visit.
2. Photo tile with no photo shows a neutral tile with a plus and the words "Add photo". With a photo, a tap opens a sheet "Replace" and "Remove". The photo is copied into `documentDirectory/salon/{visitId}-{slot}.jpg` and the stored value is that path. A failed pick or copy shows "Could not add the photo."
3. The Reference tile shows only when set. Adding it happens in SalonAdd.
4. Rows: Paid with money and "With tip" when `tipped`, Rating "Not rated" when null, Products "None".
5. Copy text keeps the current wording: "Same as last time, please: {exact}" then services, products and who. It announces "Copied" to the screen reader and the button label returns after 2 seconds.
6. A "Delete visit" text button at the bottom asks "Delete this visit?" and, on confirm, tombstones it, deletes its photo files after 30 days, goes back and shows an Undo toast on Salon for 10 seconds.
7. Accessibility: tiles read "Before photo, add" or "Before photo, replace". Text 14 or larger.

**Data model**: reads and writes `Visit`.

**Dependencies**: `expo-image-picker`, `expo-file-system` (new in P1), `expo-clipboard`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-SalonVisit-01 | P1 | component | id "zzz" with 3 visits | Render | "This visit is gone." and no visit data [R1] |
| GLOW-SalonVisit-02 | P1 | component | No photo | Render | Tile reads "Add photo", no cartoon [R2] |
| GLOW-SalonVisit-03 | P1 | component | Picker returns a cache URI | Pick | Stored path is under the document folder [R2] |
| GLOW-SalonVisit-04 | P1 | component | Picker throws | Pick | "Could not add the photo." [R2] |
| GLOW-SalonVisit-05 | P1 | component | Photo set | Tap tile, Remove | Photo cleared and file deleted [R2] |
| GLOW-SalonVisit-06 | P1 | component | Visit tipped, no rating, no products | Render | "With tip", "Not rated", "None" [R4] |
| GLOW-SalonVisit-07 | P1 | unit | Visit with exact text | `copyText` | Starts with "Same as last time, please:" [R5] |
| GLOW-SalonVisit-08 | P1 | component | Copy tapped | Screen reader on | "Copied" announced [R5] |
| GLOW-SalonVisit-09 | P1 | component | Delete confirmed | Back on Salon | Undo toast, visit gone, Undo restores [R6] |
| GLOW-SalonVisit-10 | P1 | e2e (Maestro) | A photo added, app killed and reopened | Open the visit | Photo still shows [R2] |
| GLOW-SalonVisit-11 | P1 | component | Visit with no reference photo, then with one | Render | Reference tile absent, then present [R3] |
| GLOW-SalonVisit-12 | P1 | component | Screen reader | Focus the Before tile | "Before photo, add" [R7] |

### SalonAdd (`src/app/SalonAdd.tsx`)

- Purpose: log or edit a visit.

**Works today**
- Doubles as edit with an `id` (`SalonAdd.tsx:20-21`). Prefills services, place, barber and products from the last visit (`salon/store.ts:50-53`).
- Photo tiles for before, after and reference with replace (`SalonAdd.tsx:30-33,46-56`).
- Weeks field clamps to 1 to 26 (`SalonAdd.tsx:37`).

**Fake or broken today**
- No date control, no tip control (`SalonAdd.tsx:44,65-71`).
- Place and barber share one comma field, a comma in a place breaks the split (`SalonAdd.tsx:36`). Shown in two different orders elsewhere.
- New visit prefills "Fade, Beard trim" even with no history (`salon/store.ts:51`).
- Rating cycles forward only and starts at "Fire", no way back to Not rated (`SalonAdd.tsx:69`).
- Zero services saves fine. No discard prompt. Rupees fixed (`SalonAdd.tsx:67`).
- Photos stored as cache URIs.

**Spec for real behaviour**
1. Date row opens the date picker. Default today, no future dates, edit mode keeps the saved date.
2. Services: chips, at least one required. Save with none shows "Pick at least one service." under the chips.
3. Prefill comes from the newest visit only when one exists: services, exact text, place, barber, products, weeks. Price is shown as a placeholder hint, never as a value. With no history the form starts empty.
4. Place and barber are two rows ("Place", "Barber"). The artboard shows one row, see open question 4.
5. Price: decimal in the locale currency. "Tip" is a switch row "Tipped".
6. Weeks: stepper 1 to 26 with the label "Next visit in 4 weeks".
7. Rating is a pill row with Fire, Good, Okay, Meh and a second tap on the chosen one clears it to Not rated.
8. Photos: before, after, reference. A tap adds, a tap on a set photo opens Replace and Remove. Files are copied to the document folder on save, orphans cleaned on cancel.
9. Save replaces the route with SalonVisit and schedules the reminder through `planSalonPing`. Back with edits asks "Discard this visit?".
10. Accessibility: switch and pills have labels and states. All controls are at least 44. Text 14 or larger.

**Data model**: writes `Visit`.

**Dependencies**: `@react-native-community/datetimepicker`, `expo-file-system`, `expo-image-picker`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-SalonAdd-01 | P1 | component | New visit | Open the date picker | Future dates disabled [R1] |
| GLOW-SalonAdd-02 | P1 | component | Edit of a visit dated 3 Nov | Render | Date shows 3 Nov [R1] |
| GLOW-SalonAdd-03 | P1 | component | No services picked | Save | "Pick at least one service." and no write [R2] |
| GLOW-SalonAdd-04 | P1 | component | No visits | Render | Empty form, no services preselected [R3] |
| GLOW-SalonAdd-05 | P1 | component | Newest visit price 650 | Render | Price empty with placeholder 650 [R3] |
| GLOW-SalonAdd-06 | P1 | unit | Place "Blue Tokai, HSR Layout", barber "Imran" | Save | Stored place unchanged, barber "Imran" [R4] |
| GLOW-SalonAdd-07 | P1 | component | Tipped switch | Toggle on and save | `tipped` true, visit shows "With tip" [R5] |
| GLOW-SalonAdd-08 | P1 | unit | Weeks 0 and 27 | Step | Stays 1 and 26 [R6] |
| GLOW-SalonAdd-09 | P1 | component | Rating Fire selected | Tap Fire again | Rating null, "Not rated" [R7] |
| GLOW-SalonAdd-10 | P1 | component | Cancel photo mid add | Leave | No orphan file left [R8] |
| GLOW-SalonAdd-11 | P1 | component | Valid form | Save | Reminder planned and SalonVisit opens [R9] |
| GLOW-SalonAdd-12 | P1 | component | Edited form | Press back | "Discard this visit?" [R9] |
| GLOW-SalonAdd-13 | P1 | component | Screen reader | Focus Tipped | "Tipped, off, switch" [R10] |
| GLOW-SalonAdd-14 | P1 | component | No service picked | Save | Buzz once, nothing saved, red "Pick at least one service." under the services, clears when one is picked |

### Medicine (`src/app/Medicine.tsx`)

- Purpose: the medicine cabinet. What you own, what to use or replace, what is in date.

**Works today**
- Splits medicines into "Use or replace" (expired or within 30 days) and "In date" with the expiry (`Medicine.tsx:12-27`, `medicine/store.ts:73-78`).
- Header count and the standing note "Betterish never works one out" (`Medicine.tsx:31,40`).
- Rows open MedAdd (`Medicine.tsx:14`).

**Fake or broken today**
- Seeded Vitamin D, Antacid, Paracetamol, ORS (`medicine/store.ts:49-54`).
- No empty state: with no medicine the screen shows only the "Each medicine stores" card (`Medicine.tsx:32-40`).
- That card lists "warnings" and the model has no such field (`Medicine.tsx:38`, `medicine/store.ts:11-35`).
- Stock is tracked and never warned about. Prescription end is not tracked.
- No way to delete a medicine (`medicine/store.ts:59` has no caller).
- No dose history anywhere.

**Spec for real behaviour**
1. Empty cabinet: "Cabinet is bare." sub "Add what you keep at home. Copy the dose off the label." and a button "Add medicine". The "Each medicine stores" card stays below.
2. Sections: "Expired or expiring" for expired or expiring within 30 days, "Running low" for stock at or below the medicine's low mark (default 3 units, user editable), "In date" for the rest. A medicine appears once, in the first section it qualifies for. Prescribed medicine past its course end shows "Course ended 3 Dec" in its sub and sits in "Expired or expiring". The first heading reads "Expired, expiring or course over" while a finished course with a good date sits in it. It never says "use": an expired medicine must not read as one to take.
3. Row trail: "Expired", "Today", "12 days" for expiry rows. "4 left" for low rows. Month and year for in date rows ("Aug 2027"), "No date" when unknown.
4. Header sub counts medicines in the cabinet, not tombstones, "1 in your cabinet" for one.
5. A row opens the medicine at a glance: the lines copied from the label, stock with minus and plus, Log a dose, Edit (MedAdd) and Delete. A line left blank is not shown, except the dose, which says "Not copied yet". A row that has a dose today adds "Taken 9:02 am" to its sub.
6. Copy follows HS-8. The standing note stays: "You copy the dose from the label or prescription. Betterish never works one out."
7. Reminder state: a medicine with reminder times and the `medicine` ping off shows "Reminders are off" in its sub (HS-9).
8. Accessibility: section headings are headings. Rows read "Antacid. For acidity. 4 left. Expires in 12 days". Names wrap. 44 touch targets.
9. 200 medicines render in a `FlatList` sectioned list. It runs to the bottom of the page behind the dock, and its last line clears the dock.
10. From 7 medicines on, a bar stays above the list: search (name, use, ingredient; every word has to match, case and accents do not matter), Used for, and one filter per state that has medicines in it: Expired, Expiring soon, Running low, Course ended, With reminders, No date. A use and a filter work together. The list then says "9 of 100" with Show all. A match by ingredient alone says "Contains {ingredient}".
11. Uses come only from what the user typed: the purpose split at commas, slashes and "and". Capitals are made quiet for show, the saved text never changes. Nothing is suggested, ranked by effect or called equivalent (HS-1, HS-8).
12. Order: What needs you first (the sections of rule 2, soonest expiry first, then A to Z), Name, Expiry, Newest. "Expired or expiring" and "Running low" fold to four rows with "Show all {n}" when they hold more than five. Under a use or a search, expired medicines go last.
13. Select several (the sort button, or a long press) ticks rows and deletes them in one step, with one Undo that restores every one. Dose history stays.
14. Log a dose from the kit lists the last ones logged first, twelve at a time, and finds the rest by typing. Expired medicines, finished courses and the ones under Today are not in it.

**Data model**
```ts
type Med = Rec & {
  name: string,
  purpose: string,
  symptoms: ('Fever' | 'Acidity')[],       // chosen by the user, drives Sick matches
  ingredients: string[],                   // as printed on the label, lower case
  dose: string,                            // user text, shown verbatim
  gapHours: number | null,                 // user number from the label
  gapText: string,                         // legacy free text from v1
  maxDoses: number | null,                 // most doses in 24 h, user number
  maxDayText: string,                      // legacy free text from v1
  food: 'Either' | 'With food' | 'Empty stomach',
  warnings: string,
  expiry: DayKey | null,
  expiryPrecision: 'month' | 'day',
  stock: number | null,
  unit: string,
  lowMark: number,
  prescribed: boolean,
  course: { startsOn: DayKey, endsOn: DayKey } | null,
  remindTimes: HHmm[],
  labelPhoto: string | null,
}
type DoseLog = Rec & { medId: string, medName: string, at: number, undoneAt: number | null }
```

**Dependencies**: `useMedicine`, ping status from `usePings`, `FlatList`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Medicine-01 | P1 | e2e (Playwright) | Fresh install | Open Med kit | "Cabinet is bare." and "Add medicine" [R1] |
| GLOW-Medicine-02 | P1 | unit | Today 10 Dec, expiry 9 Dec | Section | "Expired or expiring", trail "Expired" [R2,R3] |
| GLOW-Medicine-03 | P1 | unit | Expiry 40 days away, stock 2, low mark 3 | Section | "Running low", trail "2 left" [R2,R3] |
| GLOW-Medicine-04 | P1 | unit | Expiry today | Trail | "Today" [R3] |
| GLOW-Medicine-05 | P1 | unit | Expiry 28 Feb 2028 month precision | Parse and show | "Feb 2028", expires on 29 Feb 2028 [R3] |
| GLOW-Medicine-06 | P1 | unit | Prescribed, course ended 3 Dec | Row sub | "Course ended 3 Dec", section "Expired or expiring" [R2] |
| GLOW-Medicine-07 | P1 | unit | Expired and low stock | Sections | Listed once, in "Expired or expiring" [R2] |
| GLOW-Medicine-08 | P1 | component | One medicine and one tombstone | Render | "1 in your cabinet" [R4] |
| GLOW-Medicine-09 | P1 | component | Dose logged 9:02 am | Render | Row sub includes "Taken 9:02 am" [R5] |
| GLOW-Medicine-10 | P1 | component | `medicine` ping off, med with a time | Render | Sub shows "Reminders are off" [R7] |
| GLOW-Medicine-11 | P1 | component | Render | Search all strings for banned words | None of HS-8 found [R6] |
| GLOW-Medicine-12 | P1 | component | Screen reader | Focus a row | "Antacid. For acidity. 4 left. Expires in 12 days" [R8] |
| GLOW-Medicine-13 | P1 | component | 200 medicines | Render | Windowed list, first paint under 200 ms [R9] |
| GLOW-Medicine-40 | P1 | unit | Purpose "FEVER, HANGOVER" | Show | "fever, hangover"; saved text unchanged [R11] |
| GLOW-Medicine-41 | P1 | unit | "Fever and pain", "FEVER" | List uses | Fever 2, Pain 1 [R11] |
| GLOW-Medicine-42 | P1 | unit | Expired with stock 1 | Filters | Counted under Expired and Running low; empty filters left out [R10] |
| GLOW-Medicine-43 | P1 | unit | A use and a filter | List | Only medicines with both [R10] |
| GLOW-Medicine-44 | P1 | unit | Mixed cabinet | Usual order | Three sections, soonest expiry first, then A to Z [R12] |
| GLOW-Medicine-45 | P1 | unit | Mixed cabinet | Other orders | Name; expiry with no date last; newest [R12] |
| GLOW-Medicine-46 | P1 | unit | One expired, one in date, same use | Pick the use | Expired last [R12] |
| GLOW-Medicine-47 | P1 | unit | 9 expired or expiring | List | Four rows and "Show all 9"; five show in full [R12] |
| GLOW-Medicine-48 | P1 | unit | Search | Type | Name beats use beats ingredient; accents and case ignored [R10] |
| GLOW-Medicine-49 | P1 | unit | Match by ingredient only | Search | Names the ingredient [R10] |
| GLOW-Medicine-50 | P1 | unit | Row | Screen reader | "Expires in 12 days", "Expires Feb 2028", "No expiry date" [R8] |
| GLOW-Medicine-51 | P1 | unit | A finished course, in date | Usual order | First heading names the course [R2] |
| GLOW-Medicine-60 | P1 | component | 100 medicines, 15 expired or expiring | Open | Folded, opens in place [R12] |
| GLOW-Medicine-61 | P1 | component | 100 medicines | Type a name, then clear | "1 of 100", then all [R10] |
| GLOW-Medicine-62 | P1 | component | 100 medicines | Expired, then a use | Narrowed by both [R10] |
| GLOW-Medicine-63 | P1 | component | No match | Tap "Add {typed}" | MedAdd opens with that name only [R10] |
| GLOW-Medicine-64 | P1 | component | One medicine | Open it | Stock, Log a dose, Delete and Undo work [R5] |
| GLOW-Medicine-65 | P1 | component | 9 expired | Select these, untick one, Delete | 8 go, Undo restores all [R13] |
| GLOW-Medicine-66 | P1 | component | One medicine | Long press | Selecting, that one ticked [R13] |
| GLOW-Medicine-67 | P1 | component | 100 medicines | Log a dose from the kit, type | Finds and logs it [R14] |
| GLOW-Medicine-68 | P1 | component | One medicine | Open | No search bar [R10] |
| GLOW-Medicine-69 | P1 | component | 11 with reminders | Open | Eight pills and "Show all 11", which shows the rest [R9] |
| GLOW-Medicine-70 | P1 | e2e (Playwright) | 100 medicines | Scroll to the end | List reaches the page bottom, last line clears the dock [R9] |
| GLOW-Medicine-71 | P1 | e2e (Playwright) | 100 medicines | Search, filter, use | Right counts [R10] |
| GLOW-Medicine-72 | P1 | e2e (Playwright) | A very long name | Open | Wraps, page no wider than the phone [R8] |
| GLOW-Medicine-30 | P1 | component | A medicine due today in the Med kit tray | Tap its pill | One dose logged, "Logged <name>" toast with Undo, the pill shows taken and is no longer a button |

### MedAdd (`src/app/MedAdd.tsx`)

- Purpose: add or edit one medicine, copied from its label or prescription.

**Works today**
- Name required, expiry parsed from text, stock number, label photo, daily reminder (`MedAdd.tsx:28-48`).
- Reminder cancel and reschedule when time or name changes (`MedAdd.tsx:35-40`).
- Standing note "Betterish never fills in a dose" (`MedAdd.tsx:78`). Dose fields start blank with "From label" (`MedAdd.tsx:68-70`).
- Doubles as edit by `id` (`MedAdd.tsx:20`).

**Fake or broken today**
- Reminder time is free text, "9pm" becomes 9:00 am without a word (`MedAdd.tsx:75`, `lib/notify.ts:29-30`).
- No notification permission request. Pings off or web returns null and the screen saves as if scheduled (`MedAdd.tsx:37-39`, `lib/notify.ts:43-44`).
- No prescription switch, no course dates, no warnings field, no ingredients, no symptom tags, unit fixed at "tablets" (`MedAdd.tsx:66-76`, `medicine/store.ts:45`).
- Expiry is free text such as "Aug 2027" (`MedAdd.tsx:72`).
- Only one reminder time. No delete.
- Dose, gap and daily maximum are text, so nothing can check them (`medicine/store.ts:16-18`).
- Label photo stored as a cache URI and in plain app storage (`glow/photo.ts:7`).
- Save does not confirm anything about the reminder state.

**Spec for real behaviour**
1. Fields in order: Photo of the label, Name on the label (required), Used for, Symptom tags (Fever, Acidity, chips, optional), Active ingredient (comma list, optional, hint "From the label"), Dose each time (text), Gap between doses (hours, number), Most in a day (doses, number), With food, Warnings (text), Expires (month and year picker, "Use the day" toggle for a full date), Left and a unit picker (tablets, capsules, sachets, ml, drops, patches, other), Prescribed switch, course dates when prescribed, Take it (text), Remind me at (up to 4 times with time pickers).
2. HS-1 applies. No field is ever prefilled, suggested or defaulted with a dose, a gap or a maximum. Blank fields show "From label". No OCR fills them (P3 limits OCR to name and expiry).
3. Validation messages: empty name "Add the name on the label first." Gap or doses not a positive whole number "Copy the number from the label." Course end before start "The course ends before it starts." Nothing else blocks Save.
4. Reminders: Saving a time asks for notification permission if it is not granted. Denied still saves and shows under the row "Notifications are off, so this will not ring. Open settings." The medicine planner returns one `daily` request per time, key `medicine:<id>:<min>`, channel `medicine`, `quiet: 'bypass'`, `exact: true`. No ids are stored. The engine replaces changed requests on the next reconcile. If the `medicine` ping is off the row says "The medicine ping is off in Pings." and nothing is scheduled. Notification copy is "Time for {name}" and "From your label" followed by the saved dose text when present. Prescribed medicine stops scheduling after `course.endsOn`.
5. The engine heals schedules on every launch and on resume (PLATFORM-Notify-05).
6. Allergy check on save: when an ingredient or the name matches an entry on the emergency card's allergies (whole word, case insensitive), show a banner "This matches an allergy on your card: penicillin. Ask your pharmacist." It does not block saving.
7. Delete: a text button "Delete medicine" asks "Delete {name}? Its dose history stays in your log." On confirm the medicine is tombstoned and its reminders cancelled, doses keep `medName`.
8. Label photo: copy to `documentDirectory/media/medicine/` through `src/lib/media.ts` (D20). In P2 the file is not synced. A failed pick shows "Could not add the photo."
9. Back with changes asks "Discard changes?".
10. Time zone and DST: a DAILY trigger follows the phone clock. When the phone's zone changes the app asks once "You moved to a new time zone. Keep medicine times on the new local clock or shift them to stay the same hours apart?" with both choices (P4).
11. Accessibility: the name card text is 22 and wraps, errors are announced, switches have state, 44 targets. Long names such as 60 characters wrap.
12. Store migration: persisted version 2 maps old `gap` to `gapText`, `maxDay` to `maxDayText`, `remind` to `remindTimes[0]`, `left` to `stock`, `taken[]` to `DoseLog` records, and drops the seed medicines only when `demo` is off and the user never edited them.
13. A name that is already in the cabinet (any case) shows a line under the name with that one's expiry. Saving keeps both: two boxes can have two dates.
14. A new medicine has "Save and add another", which clears every field. The name can arrive from the Med kit search; nothing else is ever prefilled (HS-1).

**Dependencies**: `@react-native-community/datetimepicker`, `expo-notifications`, `expo-file-system`, `expo-image-picker`, Emergency card allergies.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-MedAdd-01 | P1 | component | New medicine | Render | Dose, gap, max fields empty with "From label" [R1,R2] |
| GLOW-MedAdd-02 | P1 | unit | Source scan of `MedAdd` and `medicine/store` | Grep for any literal dose, gap or max default | None found [R2] |
| GLOW-MedAdd-03 | P1 | component | Empty name | Save | "Add the name on the label first." [R3] |
| GLOW-MedAdd-04 | P1 | unit | Gap "abc", "0", "6" | Validate | Error, error, ok [R3] |
| GLOW-MedAdd-05 | P1 | unit | Course ends before it starts | Validate | "The course ends before it starts." [R3] |
| GLOW-MedAdd-06 | P1 | component | Prescribed switch | Toggle | Course date rows appear [R1] |
| GLOW-MedAdd-07 | P1 | component | Permission not granted | Save with a time | Permission asked, on deny the note "Notifications are off, so this will not ring. Open settings." shows, record saved [R4] |
| GLOW-MedAdd-08 | P1 | unit | Times 480 and 1200 | Medicine planner runs | Two `daily` requests on channel `medicine` with `quiet: 'bypass'` [R4] |
| GLOW-MedAdd-09 | P1 | unit | Edit removes 20:00 | Save | Old ids cancelled, one new id [R4] |
| GLOW-MedAdd-10 | P1 | component | `medicine` ping off | Save with a time | Note "The medicine ping is off in Pings." nothing scheduled [R4] |
| GLOW-MedAdd-11 | P1 | unit | Prescribed, course ended | Plan | No notification scheduled [R4] |
| GLOW-MedAdd-12 | P1 | unit | OS list missing one id | App resumes | That reminder is rescheduled [R5] |
| GLOW-MedAdd-13 | P1 | unit | Allergy "penicillin", ingredient "Penicillin V" | Save | Banner "This matches an allergy on your card: penicillin. Ask your pharmacist." and the save succeeds [R6] |
| GLOW-MedAdd-14 | P1 | unit | Allergy "pen" and ingredient "pencil lead" | Match | No match, whole words only [R6] |
| GLOW-MedAdd-15 | P1 | component | Delete confirmed | Check | Tombstoned, reminders cancelled, past doses keep the name [R7] |
| GLOW-MedAdd-16 | P1 | component | Picker returns a cache URI | Pick | Stored under the document folder [R8] |
| GLOW-MedAdd-50 | P1 | unit | "Adol" saved | Type " ADOL " | Found; never itself, never a deleted one [R13] |
| GLOW-MedAdd-51 | P1 | component | New medicine | Save and add another | Saved, form empty, screen stays [R14] |
| GLOW-MedAdd-52 | P1 | component | Name already saved | Type it | "... is already in your cabinet (expiry Mar 2028). Saving keeps both." and Save works [R13] |
| GLOW-MedAdd-17 | P1 | component | Edited form | Press back | "Discard changes?" [R9] |
| GLOW-MedAdd-18 | P4 | e2e (Maestro) | Reminder at 21:00, phone zone changes | Open the app | Prompt with both choices [R10] |
| GLOW-MedAdd-19 | P1 | component | 60 character name, font scale 2 | Render | Wraps, nothing clipped [R11] |
| GLOW-MedAdd-20 | P1 | unit | v1 store with `remind: '9:30 pm'`, `taken: [t1,t2]`, `left: 8` | Migrate | `remindTimes [1290]`, 2 DoseLogs, stock 8 [R12] |
| GLOW-MedAdd-21 | P1 | unit | Expiry typed via picker Feb 2028 | Save | Stored `2028-02-29`, precision month [R1] |
| GLOW-MedAdd-40 | P1 | component | Name empty | Press Save | Buzzes once, nothing saved, red "Add the name on the label first." under the name |

### Sick (`src/app/Sick.tsx`)

- Purpose: when you feel unwell, check for red flags first, then see what in your own cabinet matches, and log the illness. It is not diagnosis and not dosing advice.

**Works today**
- Red flag question first, "Yes" shows the red panel (`Sick.tsx:55-69`).
- Cabinet match hides expired stock, prescription medicine and empty stock (`medicine/store.ts:97-101`).
- "See a doctor" after 3 days of fever (`Sick.tsx:44,72-77`). The note says it does not diagnose (`Sick.tsx:86`).
- Never invents a dose (nothing on this screen calculates one).

**Fake or broken today**
- Answering Yes or No starts a sickness record (`Sick.tsx:32-35`). The header says "Started today" with no illness (`Sick.tsx:26`).
- The answer is kept when the symptom changes (`Sick.tsx:23,29`), so "No" for fever carries to acidity.
- "Call and show my card" opens the card, it does not call (`Sick.tsx:67`).
- Copy says it checks allergies and the last dose. Allergies are never read (`Sick.tsx:86`, `medicine/store.ts:97-101`).
- A medicine with no saved dose is still suggested, with "In date. No dose logged today" (`Sick.tsx:37-43`). Dose, gap and max are never shown.
- Matching is substring on the purpose text: "acid" hits folic acid, "pain" hits a pain gel (`medicine/store.ts:88-100`).
- No "getting worse" question although the note tells the user to see a doctor if worse (`Sick.tsx:86`).
- Switching symptom rewrites the active illness's history (`Sick.tsx:30`). No note, end date edit or delete.
- Sick mode on Today is not connected.
- "Fever for 3 days" shows when 3 calendar days elapsed, not 72 hours (`Sick.tsx:25,44`).

**Spec for real behaviour**

All HS rules apply. In particular HS-2 to HS-8.

1. No illness active: header sub "Check how you feel". With an illness: "Day 2. Fever", counted as local calendar days from the start day (day 1 is the start day). Header right action "I feel better" only when active.
2. Step 1 symptom: Fever, Acidity, Other. Changing it clears the answer and everything below.
3. Step 2 red flag question, text unchanged: "Any of these right now?" and "Chest pain, trouble breathing, fainting, or swelling of the face or throat." Yes and No buttons. The answer lives in memory only and clears on symptom change, on blur of the screen, and after 30 minutes (HS-4). Neither button writes a record.
4. "Yes": the red panel "Get emergency help now" and "Do not wait for medicine to work." The primary button is "Call {number}" and opens the dialer with the region number (see Emergency R1). A secondary button "Show my card" opens Emergency. No medicine or illness UI renders (HS-5).
5. "No": show, in this order:
   1. "See a doctor" card when the active fever has run 72 hours or more, or "Getting worse" is on (HS-6). Text "Your fever has lasted 3 days." or "You said it is getting worse. See a doctor."
   2. A switch "Getting worse?" visible when an illness is active.
   3. "In your cabinet" with the matches, or "Nothing in your cabinet for this. Ask a pharmacist or doctor." for none, for Other, and when every match is filtered (HS-7).
   4. Button "Start a sick log" when no illness is active. Tapping it creates the record, then offers "Switch to Sick mode?" for Today modes.
   5. The standing note, unchanged: "Betterish checks expiry, allergies and your last dose first. It does not diagnose. See a doctor if a fever passes 3 days, you feel worse, or you are unsure."
6. Matching rule: a medicine matches when the user tagged it with the symptom in MedAdd. No text search. Filters in order (HS-2, HS-3): saved dose text present, not expired, stock above zero or unknown, prescription only inside its course, no allergy hit, no shared ingredient with a dose taken in the last 24 hours, doses logged in 24 hours below `maxDoses`. Each filtered medicine is listed as one line "Hidden: Paracetamol. At your daily maximum." with the reason, so the user knows why.
7. Each match shows: name, "From your label: {dose text}", "Gap on your label: {gapHours} hours" or the legacy text, "Most in a day on your label: {maxDoses}", the food rule, warnings, "Last dose logged at 9:10 am" or "No dose logged today", "Your label gap ends at 3:10 pm" when a dose was logged and a gap number exists (open question 1), and "Open saved label". A button "Log a dose" writes a `DoseLog`.
8. An illness holds `symptom`, `startedAt`, `endedAt`, `worse`, `note`, and the dose logs made between start and end. "I feel better" sets `endedAt` after a confirm "End this sick log?". Only one illness is active. Starting another asks to end the first.
9. The 72 hour test uses timestamps. It is not affected by DST, which only changes the displayed day count.
10. Copy audit: the whole screen passes HS-8.
11. Accessibility: the red panel is a live region (assertive), focus moves to its first button, white text on the danger colour meets 4.5 contrast, buttons are 44 or more, Yes and No have clear labels "Yes, I have one of these" and "No, none of these".
12. Offline: all local.
13. Midnight and zones: the day count changes at local midnight and the 72 hour banner appears at the exact timestamp while the screen is open.

**Data model**
```ts
type Illness = Rec & {
  symptom: 'Fever' | 'Acidity' | 'Other',
  startedAt: number,
  endedAt: number | null,
  worse: boolean,
  note: string,
}
```
Doses link by `DoseLog.at` between `startedAt` and `endedAt`.

**Dependencies**: Medicine store and selectors (`stats.sickMatches`), Emergency card allergies and region number, Today modes store (`setMode('Sick')`), `Linking`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Sick-01 | P1 | component | No illness | Render | Sub "Check how you feel", no "Started today" [R1] |
| GLOW-Sick-02 | P1 | component | Illness started yesterday | Render | "Day 2. Fever" [R1] |
| GLOW-Sick-03 | P1 | component | Answered No for Fever | Switch to Acidity | Answer cleared, no cabinet card [R2,R3] |
| GLOW-Sick-04 | P1 | component | Answered No | Blur then focus after 31 minutes | Answer cleared [R3] |
| GLOW-Sick-05 | P1 | component | Fresh | Tap No | No illness record created [R3] |
| GLOW-Sick-06 | P1 | component | Fresh | Tap Yes | Red panel, no illness record, no medicine card [R3,R4] |
| GLOW-Sick-07 | P1 | component | Region IN | Tap "Call 112" | `Linking.openURL('tel:112')` [R4] |
| GLOW-Sick-08 | P1 | component | Red panel shown | Tap "Show my card" | Emergency opens [R4] |
| GLOW-Sick-09 | P1 | unit | Fever started 71 h 59 m ago, then 72 h | `seeDoctor` | false then true [R5,R9] |
| GLOW-Sick-10 | P1 | unit | Fever 10 h old, worse on | `seeDoctor` | true [R5] |
| GLOW-Sick-11 | P1 | unit | Acidity 5 days old | `seeDoctor` | false, the rule is for fever only [R5] |
| GLOW-Sick-12 | P1 | component | Answered No, no matches | Render | "Nothing in your cabinet for this. Ask a pharmacist or doctor." [R5] |
| GLOW-Sick-13 | P1 | component | Symptom Other | Answered No | No medicine ever listed [R5,R6] |
| GLOW-Sick-14 | P1 | component | No illness, answered No | Tap "Start a sick log" | Illness created then prompt "Switch to Sick mode?" [R5] |
| GLOW-Sick-15 | P1 | unit | Paracetamol tagged Fever, dose text empty | `sickMatches('Fever')` | Hidden, never suggested [R6] |
| GLOW-Sick-16 | P1 | unit | Expired, stock 0, stock null | `sickMatches` | Expired and zero hidden, unknown stock allowed [R6] |
| GLOW-Sick-17 | P1 | unit | Prescribed, no course | `sickMatches` | Hidden [R6] |
| GLOW-Sick-18 | P1 | unit | Prescribed, today inside the course | `sickMatches` | Allowed [R6] |
| GLOW-Sick-19 | P1 | unit | Allergy "penicillin", med ingredient "penicillin v" | `sickMatches` | Hidden with reason "Matches an allergy on your card." [R6] |
| GLOW-Sick-20 | P1 | unit | Med A ingredient paracetamol logged 3 h ago, med B ingredient paracetamol | `sickMatches` | B hidden "Shares an ingredient with a dose from the last 24 hours." [R6] |
| GLOW-Sick-21 | P1 | unit | maxDoses 4 and 4 doses in 24 h | `sickMatches` | Hidden "At your daily maximum." [R6] |
| GLOW-Sick-22 | P1 | unit | Purpose "Folic acid", no tags | `sickMatches('Acidity')` | No match [R6] |
| GLOW-Sick-23 | P1 | component | Match with dose "1 tablet", gap 6 h, max 4 | Render | Shows "From your label: 1 tablet", "Gap on your label: 6 hours", "Most in a day on your label: 4" [R7] |
| GLOW-Sick-24 | P1 | unit | Dose logged 09:10, gap 6 | `labelGapEnds` | 15:10 and the copy "Your label gap ends at 3:10 pm" [R7] |
| GLOW-Sick-25 | P1 | unit | No gap saved | `labelGapEnds` | null and the line is omitted [R7] |
| GLOW-Sick-26 | P1 | component | Match | Tap "Log a dose" | DoseLog written, "Last dose logged" updates [R7] |
| GLOW-Sick-27 | P1 | component | Active illness | Tap "I feel better", confirm | `endedAt` set [R8] |
| GLOW-Sick-28 | P1 | component | Active illness | Start another | Prompt to end the first [R8] |
| GLOW-Sick-29 | P1 | unit | All strings in Sick, Medicine, MedAdd, Emergency | Scan for HS-8 banned words | None found except the one allowed note [R10] |
| GLOW-Sick-30 | P1 | component | Red panel | Mount | Live region assertive, focus on the first button [R11] |
| GLOW-Sick-31 | P1 | component | Screen reader | Read Yes and No | "Yes, I have one of these", "No, none of these" [R11] |
| GLOW-Sick-32 | P1 | unit | Illness from 23:00 to 02:00 across DST | `dayCount` | Uses local calendar days, banner uses elapsed ms [R9,R13] |
| GLOW-Sick-33 | P1 | e2e (Playwright) | Fresh install | Open Sick, tap No on Fever | "Nothing in your cabinet for this. Ask a pharmacist or doctor." [R5] |

### Body (`src/app/Body.tsx`)

- Purpose: "Recharge". Last night's sleep, today's steps, last workout, a 7 night chart, the sick diary.

**Works today**
- Stat card, 7 night bars with a spoken summary, sick diary rows (`Body.tsx:36-53,24-32`).
- Hides the diary when empty (`Body.tsx:54`).

**Fake or broken today**
- Sleep and steps are seeded samples and nothing writes them (`glow/store.ts:41-46`). No setter exists on the store.
- The note says they come from Health Connect, which is not in the build (`Body.tsx:56`).
- After a week the seeded nights scroll out and every bar is zero, and the a11y label reads "0h 00m" (`Body.tsx:22,45`).
- "gym 52m" is the length of the last workout with no date (`Body.tsx:20,40`).
- Sick diary shows the month with no year, counts days exclusively, cannot be edited or deleted (`Body.tsx:24-32`).
- There is no permission, connect or error state.

**Spec for real behaviour**

P1 (no Health Connect yet)
1. Sleep and steps stats show "–". The chart shows an empty sky and the label "No sleep data yet". The note reads "Sleep and steps show up once Health Connect is on. Until then the sky stays empty." (the artboard wording is kept for P3, open question 4).
2. The gym stat shows the last finished session's minutes with the day as its label under it ("gym, Tue"). With no session "–".
3. Sick diary reads `Illness` records, newest first, with title, day count (inclusive, "3 days"), note, and "Mar 2026" style start with the year. A tap opens a sheet to edit the note, set the end date, or delete (confirm, Undo toast). An active illness shows "Day 2" and "Now".

P3 (Health Connect)
4. States: Unavailable (Android below 14 with no Health Connect app) shows a card "Health Connect is missing" and a button "Install" that opens the Play Store. Not connected shows "Connect Health Connect" and asks for read permissions `SleepSession` and `Steps` (and `ExerciseSession` for workouts if open question 8 is yes). Denied shows "Allow it in Health Connect" opening its settings. Connected shows data.
5. Sleep per night is the total of sleep session time that ends on that local day, awake stages excluded, sessions under 90 minutes ignored as naps. Steps use the Health Connect aggregate for the local day, which de-duplicates data origins. Today's steps are partial and labelled "so far" in the accessibility label.
6. Day buckets use the zone offset recorded on each record. A 23 or 25 hour DST day still sums correctly.
7. Refresh on open, on app resume, and by pull to refresh. Results for the last 30 days are cached in the `body` store with a `fetchedAt`, and the screen shows "Updated 8:10 am". Offline uses the cache.
8. The chart scale is 0 to 10 hours with the last night in colour. Nights with no data draw no bar and read "no data". A zero is never shown as "0h 00m".
9. The seven rows, the stat card and the Glow row read the same `body` selectors (`stats.sleepLastNight`, `stats.stepsToday`).
10. Privacy: raw Health Connect data stays on the phone. `body` is excluded from cloud sync in P2 (open question 9). Revoking in Health Connect clears the cache on the next open.
11. Accessibility: bars read "Mon 6h 30m". Stat labels 14 or larger. The permission buttons are 44 or more.

**Data model**
```ts
type BodyDay = Rec & {
  day: DayKey,
  sleepMin: number | null,
  steps: number | null,
  source: 'health-connect',
  fetchedAt: number,
}
```

**Dependencies**: P3 `react-native-health-connect` and an Expo config plugin (permissions, rationale activity, `ViewPermissionUsageActivity` alias for Android 14), a custom dev client build, Play Console Health Connect declaration and privacy policy text.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Body-01 | P1 | component | No body data | Render | Stats "–" for last night, 7 night average and gym; no steps column; note says sleep is logged by hand [R1] |
| GLOW-Body-02 | P1 | component | No body data | Render chart | Empty state "No nights logged yet", no chart, no "0h 00m" [R1,R8] |
| GLOW-Body-20 | P1 | component | No nights | Log last night, +15m twice, Save | 8h 00m saved by hand, sky shows, button reads "Change last night" |
| GLOW-Body-21 | P1 | component | Last night logged | Tap the day before, pick 6h, Save, then Clear | That night saves 6h, the average updates, Clear removes it |
| GLOW-Body-03 | P1 | component | Last session Tue, 52 min | Render | "52m" with the label "gym, Tue" [R2] |
| GLOW-Body-04 | P1 | component | Illnesses from Jul 2026 and Oct 2026 | Render | Rows show the year and inclusive day counts [R3] |
| GLOW-Body-05 | P1 | component | Illness row | Tap, edit note, set end date | Saved, row updates [R3] |
| GLOW-Body-06 | P1 | component | Illness row | Delete and confirm | Tombstoned, Undo restores [R3] |
| GLOW-Body-07 | P3 | component | Health Connect unavailable | Render | "Health Connect is missing" and "Install" [R4] |
| GLOW-Body-08 | P3 | component | Not connected | Tap Connect | Permission request for SleepSession and Steps [R4] |
| GLOW-Body-09 | P3 | component | Permission denied | Render | "Allow it in Health Connect" opens its settings [R4] |
| GLOW-Body-10 | P3 | unit | Sessions 23:00 to 06:30 and a 40 min nap at 14:00 | `sleepFor(day)` | 7h 30m, nap ignored [R5] |
| GLOW-Body-11 | P3 | unit | Two sessions 22:00 to 02:00 and 03:00 to 07:00 ending the same day | `sleepFor` | 8h [R5] |
| GLOW-Body-12 | P3 | unit | Awake stage of 30 min inside a session | `sleepFor` | Excluded from the total [R5] |
| GLOW-Body-13 | P3 | unit | DST spring forward night (23 h day) | Steps and sleep | Buckets by local date, nothing lost or doubled [R6] |
| GLOW-Body-14 | P3 | unit | Offset recorded as UTC+5:30 while phone is in UTC | Bucket | Uses the record offset [R6] |
| GLOW-Body-15 | P3 | component | Offline with cache | Render | Cached values and "Updated 8:10 am" [R7] |
| GLOW-Body-16 | P3 | component | A night without data | Render | No bar, reader says "no data" [R8] |
| GLOW-Body-17 | P3 | unit | `body` store | Selectors | Glow row and Body stat return the same steps [R9] |
| GLOW-Body-18 | P3 | e2e (Maestro) | Permissions revoked in Health Connect | Open Body | Cache cleared and the Not connected state shows [R10] |
| GLOW-Body-19 | P3 | component | Screen reader | Focus a bar | "Mon 6h 30m" [R11] |
| GLOW-Body-20 | P3 | e2e (Maestro) | Emulator with seeded Health Connect data | Connect and open Body | Sleep and steps match the seeded values [R4,R5] |

### Emergency (`src/app/Emergency.tsx`)

- Purpose: one screen a stranger can read in a crisis. Call button, blood group, allergies, conditions, current medicine, people to call.

**Works today**
- Big call button, inline editable rows, contacts dial on tap and edit on long press (`Emergency.tsx:66-80,37,50`).
- Phone number pulled from the contact text (`Emergency.tsx:24`).
- Rows are 50 high with an accessibility hint (`Emergency.tsx:39,51`).

**Fake or broken today**
- Dials 112 whatever the country, while the note says it uses the number of the country you are in (`Emergency.tsx:66,81`).
- The header says it opens without unlocking if you allow it. No setting and no bypass exist (`Emergency.tsx:65`, `lib/gate.tsx:17-60`).
- "Current medicine" lists seeded Vitamin D and only medicines with a time or "Take it" text, names only, no dose, including expired ones (`Emergency.tsx:63`, `medicine/store.ts:50,85`).
- Placeholders such as "Mum, +91 98450 12345", "Penicillin", "Asthma" look like saved data (`Emergency.tsx:12-21`).
- Contact is one text field. A number is guessed with a regex and a contact with no digits turns a tap into an edit (`Emergency.tsx:24,37`).
- Edit commits on blur, so tapping elsewhere saves half typed text (`Emergency.tsx:44`).
- Plain AsyncStorage, no separate privacy treatment.

**Spec for real behaviour**
1. The call button dials the emergency number for the user's region through `tel:`, which opens the dialer and the user presses call. The number comes from a table keyed by region code (IN 112, US 911, CA 911, GB 999, IE 112, AU 000, NZ 111, DE 112, FR 112, others in the EU 112, ZA 112, unknown 112). The region is the device region in P1 and the SIM country (`expo-cellular`) in P3. A row "Emergency number" shows "112 (India)" and can be changed to any number of 2 to 5 digits. The note "Uses the emergency number of the country you are in." stays only while the number is the table value. After an override it reads "Using the number you set."
2. Blood group is a picker (A+, A-, B+, B-, AB+, AB-, O+, O-, Not sure). Allergies and Conditions are text lists, one item per line, shown comma separated. Edits commit with a Done action, not on blur. Back with an unsaved edit asks "Keep your changes?".
3. Hints are neutral: "Name and number", "Add". No sample medical values appear anywhere.
4. Current medicine is derived: not tombstoned, not expired, and either has a reminder time, a dose in the last 14 days, or a prescription course that includes today. It shows "Name. {dose text}" per line. A free text row "Other medicine" holds anything else. Empty shows "None".
5. Contacts: First, Second, Doctor each have a name field and a phone field. Phone accepts digits, +, spaces and dashes, stored stripped. In P3 a "Pick from contacts" button fills both from `expo-contacts`. Tapping a filled row opens the dialer with `tel:`. A long press, and a visible edit icon with a 44 target, edit it. A contact with a name and no phone shows "No number" and a tap edits.
6. Lock screen access: a setting `emergencyOnLock`, default off, lives in Settings next to App lock (the app shell group owns the toggle, open question 3). When on, the lock overlay in `lib/gate.tsx` shows a button "Emergency card" that opens a read only version of this screen without authentication. The read only version hides every edit control. The toggle's helper text reads "Anyone who holds your phone can read this card." The header sub keeps the artboard words.
7. All card data lives in one `EmergencyCard` record. It is available on the lock overlay from a small mirror in `expo-secure-store`, written on each save, so the gate does not load the full stores.
8. Cloud: the card syncs only encrypted, and only if health sync is on (HS-10).
9. P3 share: "Share card" produces a PDF or an image of the card with `expo-print` and `expo-sharing`, for a lock screen wallpaper or a doctor.
10. Accessibility: the call button is 64 high with danger colour and white text above 4.5 contrast, every row reads its title and value, the edit icon has the label "Edit First contact". Long values wrap.
11. Edge cases: no region, a very long conditions list, a doctor with only a number, two identical contacts, a phone with extension text such as "ext 22" (the extension is dropped from the dial string and kept in the text).

**Data model**
```ts
type EmergencyCard = Rec & {
  blood: string,
  allergies: string[],
  conditions: string[],
  otherMeds: string,
  contacts: { first: Contact, second: Contact, doctor: Contact },
  numberOverride: string | null,
  region: string | null,
}
type Contact = { name: string, phone: string }
```
The lock screen setting is `settings.emergencyOnLock: boolean` in `@/lib/settings`.

**Dependencies**: `expo-localization` (region), P3 `expo-cellular`, P3 `expo-contacts`, P3 `expo-print` and `expo-sharing`, `expo-secure-store` (present), `lib/gate.tsx` and `lib/settings.ts` changes by the app shell group.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Emergency-01 | P1 | unit | Regions IN, US, CA, GB, AU, NZ, DE, ZZ | `emergencyNumber` | 112, 911, 911, 999, 000, 111, 112, 112 [R1] |
| GLOW-Emergency-02 | P1 | component | Region US | Tap Call | `openURL('tel:911')` [R1] |
| GLOW-Emergency-03 | P1 | component | Override "100" | Render | Row "100", note "Using the number you set." [R1] |
| GLOW-Emergency-04 | P1 | unit | Override "1" and "123456" | Validate | Rejected [R1] |
| GLOW-Emergency-05 | P1 | component | Blood picker | Choose O+ | Saved, row reads "O+" [R2] |
| GLOW-Emergency-06 | P1 | component | Allergies field | Type then tap elsewhere | Not saved until Done [R2] |
| GLOW-Emergency-07 | P1 | component | Unsaved edit | Press back | "Keep your changes?" [R2] |
| GLOW-Emergency-08 | P1 | unit | Source scan of Emergency | Grep for "+91", "Penicillin", "Asthma", "B+" | None [R3] |
| GLOW-Emergency-09 | P1 | unit | Fresh install | Current medicine | "None" [R4] |
| GLOW-Emergency-10 | P1 | unit | Active med with dose "1 tablet", expired med, med with no times and no doses | `currentMeds` | Lists only the first, as "Name. 1 tablet" [R4] |
| GLOW-Emergency-11 | P1 | unit | Prescribed with course including today, no reminder | `currentMeds` | Listed [R4] |
| GLOW-Emergency-12 | P1 | component | Contact with a phone | Tap row | `openURL('tel:...')` with stripped digits [R5] |
| GLOW-Emergency-13 | P1 | component | Contact with a name only | Tap row | Edit opens, label "No number" [R5] |
| GLOW-Emergency-14 | P1 | unit | Phone "+91 98450-12345 ext 22" | Dial string | "+919845012345" [R5,R11] |
| GLOW-Emergency-15 | P3 | component | Contacts permission granted | Pick from contacts | Name and phone filled [R5] |
| GLOW-Emergency-16 | P3 | component | Contacts permission denied | Tap pick | Message "Contacts are off. Type the number instead." [R5] |
| GLOW-Emergency-17 | P1 | e2e (Maestro) | `emergencyOnLock` on, app locked | Tap "Emergency card" on the lock overlay | Read only card shows with no edit controls and no biometric prompt [R6] |
| GLOW-Emergency-18 | P1 | e2e (Maestro) | `emergencyOnLock` off, app locked | Look at the lock overlay | No Emergency button [R6] |
| GLOW-Emergency-19 | P1 | unit | Card saved | Check secure store | Mirror holds the same fields [R7] |
| GLOW-Emergency-20 | P2 | unit | Health sync off | Sync runs | `EmergencyCard` not uploaded [R8] |
| GLOW-Emergency-21 | P3 | component | Card filled | Tap Share card | PDF created and share sheet called [R9] |
| GLOW-Emergency-22 | P1 | component | Font scale 2, 300 character conditions | Render | Wraps, call button still on screen [R10,R11] |
| GLOW-Emergency-23 | P1 | component | Screen reader | Focus edit icon | "Edit First contact" [R10] |
| GLOW-Emergency-40 | P1 | component | Emergency number editor with 1 digit | Press Done | Buzzes once, nothing saved, red "Use 2 to 5 digits.", gone once fixed |

### Layout guard and fill gauges (large font, dark mode)

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LG1 | P1 | unit | Source of the Glow, Brain and Stash screens | Scan for `numberOfLines` | None. Names and titles wrap |
| LG2 | P1 | unit | Same sources | Scan for a fixed `width:` on a text box | None. Use `minWidth` or flex |
| LG3 | P1 | unit | Same sources | Scan for `maxWidth: 'NN%'` | None. Rows use `rowWrap`, `rowMain`, `rowTrail` from `fx/rowfit.ts`, so the value drops under the title when space is short |
| LG4 | P1 | unit | Same sources | Scan for `textTransform: 'uppercase'` and ALL CAPS literals | None |
| LG5 | P1 | unit | Same sources | Scan rows of 3 or more flex buttons | Each has `flexWrap` |
| LG6 | P1 | unit | Same sources | Scan `<Hero>` blocks for `c.sub`, `c.ink`, `c.tint` | None. Hero text is dark by default |
| FX-Gauge-01 to 05 | P1 | unit | `fx/gauge-shape.ts`, `fx/Gauges.tsx` | Clamp, level, paths, bar heights, plain fallbacks | Values as in `fx/__tests__/gauges.test.tsx`. Native draws the same with Skia and a spring, still when reduce motion is on |
| GLOW-Sips-19 | P1 | component | No cups in 7 days | Open Sip check | The week chart is replaced by "Log a cup and the week fills in here." No fake bars |

## Cross-feature contracts

### Selectors this group publishes in `src/lib/stats.ts` (P1)

Pure functions over store snapshots, plus `useStat(name)` hooks. No screen outside this group may read a Glow store directly.

| Selector | Returns | Used by |
| --- | --- | --- |
| `waterToday()`, `waterGoal()`, `waterAvg(days)` | ml | Glow, Water, Brief, Widget, Recap, Pings copy |
| `gymWeek()`, `gymStreak()`, `gymBest()`, `gymToday()` | counts and labels | GymPlan, Glow, Today, Recap |
| `cupsToday()`, `caffeineToday()`, `caffeineAvg(days)` | counts and mg | Glow, Sips, Recap |
| `medsDueToday()`, `medsMissed(days)`, `medsLow()`, `medsExpiring(days)` | lists and counts | Glow, Medicine, Today, Recap, Emergency |
| `sickActive()`, `illnessDays()` | `Illness` or null | Glow, Sick, Body, Today modes, Recap |
| `salonNext()` | `{ inDays, last }` or null | Glow, Salon |
| `sleepLastNight()`, `sleepAvg(days)`, `stepsToday()` | minutes and steps | Glow, Body, Recap |
| `eatOutCount(days)` | count | Recap |
| `emergencyCard()`, `currentMeds()` | card and list | Emergency, lock overlay |

### What this group reads

| Source | What | Where it is needed |
| --- | --- | --- |
| `lib/settings` | `demo`, `currency`, `region`, `mealTimes`, `emergencyOnLock` | first run, Sips, Salon, Emergency, Glow |
| `lib/notify` | `registerPlanner`, `PingRequest`, `usePings`, quiet hours (D11 to D13) | Water, Sips, Salon, MedAdd, GymDay |
| `features/today/store` | day mode (`useMode`, `setMode`) | Sick, GymPlan streak |
| `features/alarms` | the linked gym alarm | GymPlanEdit |
| `features/supplies` | low coffee and tea supplies | Sips |
| `lib/inbox` | the engine writes items for fired pings (F7). Bodies come from `PingRequest.body`, built from selectors when planned | Water, Sips, Salon, Medicine, Gym |

### What this group writes

| Target | What | When |
| --- | --- | --- |
| Inbox | items with kinds `water`, `sip`, `medicine`, `gym`, `salon` | each fired ping, body built from live selectors |
| Today modes | `setMode('Sick')` | only after the user says yes in Sick |
| `addWater(ml)` | water entries | Glow, Water, Widget, QuickAdd, Brief nudge |
| `setMeal(slot, p)` | meal records | Glow, QuickAdd |

### Places today where a screen shows a number it does not own

| Where | Shows | Owner | Problem |
| --- | --- | --- | --- |
| `Sips.tsx:128` | "1 low" | Supplies | Fixed text |
| `Pings.tsx:13,16` | "Every 2 hours, 9 am to 9 pm" and "Before your last-cup time" | Water and Sips settings | Fixed text and nothing is scheduled |
| `lib/inbox.ts:31` | "1.2 of 3 litres" | Water | Goal is 2.5 L in the store |
| `lib/inbox.ts:33` | "Vitamin D taken. Logged at 9:02 am" | Medicine | Seed text, the reminder is 9:30 pm |
| `Brief.tsx:51-52` | water left | Water | Own formatting (`parseFloat(toFixed(2))`) differs from `litres()` |
| `Widget.tsx:28` | quarter bottle step | Water | Rounds 750 ml to 188 while Glow adds 187.5 (`glow.tsx:24`) |
| `QuickAdd.tsx:39` | water add | Water | Writes the store directly |
| `Modes.tsx:11` | "Sick: Only medicine, water and rest" | Sick and gym | Starting a sickness never touches the mode |
| `Report` and recap text | water, gym, sleep, eat out, missed doses | this group | Fixed text today (REVIEW S4) |
| `Body.tsx:20` | last workout minutes | Gym | Reads the gym log directly |
| `Emergency.tsx:63` | current medicine | Medicine | Reads a text filter (`scheduled`) |
| `Salon` countdown on `glow.tsx:86` | next haircut | Salon | Counts any visit type |

### Group wide tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-X-01 | P1 | unit | Bottle 750 ml | Glow quick add and Widget step | Both add 188 ml [Water R2] |
| GLOW-X-02 | P1 | unit | Goal 2.5 L, 1.3 L drunk | Brief line and Water text | Both say 1.2 litres left, same formatter [Water R6] |
| GLOW-X-03 | P1 | unit | Water ping fires with 1.2 L drunk | Build the inbox body | Contains "1.2 L" computed at fire time [Water R7] |
| GLOW-X-04 | P1 | component | Water reminders 09:00 to 20:00 every 90 min | Render the Pings row | Sub reads "Every 90 min, 9 am to 8 pm" [Water R7] |
| GLOW-X-05 | P1 | component | User starts a sick log and says yes to Sick mode | Open Modes | Sick is selected [Sick R5] |
| GLOW-X-06 | P1 | unit | Source of the 17 screens | CI grep for a digit followed by "days", "on", "low" or "open" in JSX text | No match (REVIEW S3) |
| GLOW-X-07 | P1 | e2e (Playwright) | Demo switch on in Settings | Open each of the 6 stores' screens | Artboard sample data is present |
| GLOW-X-08 | P1 | e2e (Playwright) | Demo switch off, confirm | Open Glow | All six stores empty |
| GLOW-X-09 | P1 | unit | Demo seed | Inspect | No cup in the future, no stored notification id on any record, no `deletedAt` |
| GLOW-X-10 | P1 | unit | Every store `seed()` and `empty()` | Run | Each returns valid records with the four Rec fields |
| GLOW-X-11 | P1 | unit | Any selector | Given a tombstoned record | Excluded |
| GLOW-X-12 | P1 | e2e (Maestro) | Fresh install, all six features used once | Force stop and reopen | Everything persisted, nothing duplicated |
| GLOW-Sync-01 | P2 | unit | Two devices each add a water entry offline | Sync | Both entries counted on both devices (append only union) |
| GLOW-Sync-02 | P2 | unit | Device A undoes an entry | Sync to B | B shows the tombstone and the total drops |
| GLOW-Sync-03 | P2 | unit | Goal changed on A at t1 and B at t2 | Sync | Later `updatedAt` wins on both |
| GLOW-Sync-04 | P2 | unit | Dose logged on both devices | Sync | Both `DoseLog` kept, daily maximum check sees both |
| GLOW-Sync-05 | P2 | unit | Illness ended on A, note edited on B | Sync | Last write wins per record, loser kept for 30 days |
| GLOW-Sync-06 | P2 | unit | Health sync off | Sync | Medicine, doses, illness and emergency card not uploaded |
| GLOW-Sync-07 | P2 | unit | Medicine record | Inspect the uploaded body | Ciphertext only, name not readable |
| GLOW-Sync-08 | P2 | e2e (Playwright) | Delete account | Check the API | Cloud health records gone |
| GLOW-Sync-09 | P2 | unit | Visit with photos | Sync | Photo paths not uploaded, text fields are |
| GLOW-Sync-10 | P2 | unit | Medicine pulled from another phone | Open the app | Reminders scheduled locally from `remindTimes`, no notification ids in any synced record |
| GLOW-Sync-11 | P2 | unit | Device clock 10 minutes fast | Sync | Server stamp orders the edits, not the device clock |
| GLOW-Sync-12 | P2 | unit | Active gym session | Sync | Not uploaded until finished |
| GLOW-Sync-13 | P2 | unit | Offline for 3 days with 200 changes | Reconnect | Pushes in batches, UI never blocked |

## Phase plan

Each task is sized for one engineer in under a day. IDs in brackets are the tests it turns green. Write them first.

### P1 Make it real

1. **Foundations.** `time.ts` (day keys, DST safe day maths, `useToday`), `format.ts` (`Intl` for numbers, money, dates, clock), `files.ts` (copy a picked photo to the document folder), settings fields `currency`, `region`, `mealTimes`. [GLOW-Health-14, GLOW-Health-15, GLOW-Water-19, GLOW-Water-20, GLOW-Water-22]
2. **Empty first run and the demo switch.** Each of the six stores exports `seed()` and `empty()`. Persisted version 2 with migrations. Remove all hardcoded sample data from store init. [GLOW-X-07, GLOW-X-08, GLOW-X-09, GLOW-X-10, GLOW-X-11, GLOW-Health-01, GLOW-Medicine-01, GLOW-Salon-01, GLOW-GymPlan-01]
3. **Stats selectors for this group** in `src/lib/stats.ts`. Replace in-screen derivations. [GLOW-X-06, GLOW-X-11]
4. **Water records, undo, goal history, size validation.** [GLOW-Water-01..14, GLOW-Water-26, GLOW-X-01]
5. **Water reminders and permission flow.** Water planner on the notify engine. [GLOW-Water-15..17, GLOW-Water-27, GLOW-X-03, GLOW-X-04]
6. **Today's drinks sheet and shared `addWater`.** Point Widget and QuickAdd at it. Fix Brief formatter. [GLOW-Water-18, GLOW-Water-21, GLOW-X-02]
7. **Glow tab.** Empty states, rows from stats, medicine rows with dose counts and undo, meal slots with night rule. [GLOW-Health-02..13, GLOW-Health-16, GLOW-Health-17, GLOW-Health-19, GLOW-Health-20]
8. **Medicine model v2.** `DoseLog`, `symptoms`, `ingredients`, `gapHours`, `maxDoses`, `course`, `remindTimes`. Migration. [GLOW-MedAdd-20]
9. **Medicine screen.** Sections, empty state, ping off notice, windowed list. [GLOW-Medicine-02..13]
10. **MedAdd form.** Pickers, validation, units, prescribed and course, warnings, delete, photo copy. [GLOW-MedAdd-01..06, GLOW-MedAdd-15..17, GLOW-MedAdd-19, GLOW-MedAdd-21]
11. **MedAdd reminders.** Permission, DAILY triggers on the `medicine` channel, heal on launch, allergy banner. [GLOW-MedAdd-07..14]
12. **Emergency card model and region number.** `EmergencyCard` record, region table, override, secure store mirror, derived current medicine, neutral hints. [GLOW-Emergency-01..04, GLOW-Emergency-08..11, GLOW-Emergency-19]
13. **Emergency editing and contacts.** Done to commit, name and phone fields, dial rules. [GLOW-Emergency-05..07, GLOW-Emergency-12..14, GLOW-Emergency-22, GLOW-Emergency-23]
14. **Lock overlay Emergency access.** Request to the app shell group for `gate.tsx` and Settings. [GLOW-Emergency-17, GLOW-Emergency-18]
15. **Sick safety engine.** `sickMatches`, `seeDoctor`, `labelGapEnds`, `Illness`, banned word scan. [GLOW-Sick-09..11, GLOW-Sick-15..25, GLOW-Sick-29, GLOW-Sick-32]
16. **Sick screen.** Steps, red panel with dial first, state clearing, start log, Sick mode prompt. [GLOW-Sick-01..08, GLOW-Sick-12..14, GLOW-Sick-26..28, GLOW-Sick-30, GLOW-Sick-31, GLOW-Sick-33, GLOW-X-05]
17. **Gym model v2.** Plan with exercise ids, `GymSession` with `SetLog`, migration, stats rules for week, streak, best, typical minutes. [GLOW-GymPlan-06..15, GLOW-GymPlan-17, GLOW-GymPlan-18, GLOW-GymDay-01, GLOW-GymDay-02, GLOW-GymDay-20]
18. **GymDay set sheet and finish flow.** [GLOW-GymDay-04..06, GLOW-GymDay-11..16, GLOW-GymDay-18, GLOW-GymDay-19, GLOW-GymDay-21, GLOW-GymDay-22]
19. **Rest timer in the store with notification and keep awake.** `gym-rest` channel, PingKind `gym`. [GLOW-GymDay-03, GLOW-GymDay-07..10, GLOW-GymDay-17]
20. **GymPlan screen.** First run, tile behaviours, hero rules, copy, a11y. [GLOW-GymPlan-01..05, GLOW-GymPlan-16, GLOW-GymPlan-19, GLOW-GymPlan-20]
21. **GymPlanEdit drafts and confirms.** Day type sheet, custom action, rest validation, units segment, alarm link. [GLOW-GymPlanEdit-01..14]
22. **Exercise and ExercisePick.** Modes, search, swap rules, copy fixes, remove the fake demo, curated video ids. [GLOW-Exercise-01, 02, 04..16, GLOW-ExercisePick-01..13]
23. **Sips records, quick set, hero, chart, usuals, undo and delete.** [GLOW-Sips-01..19, GLOW-Sips-25..28]
24. **SipAdd form.** Pickers, currency, edit mode, usual rules. [GLOW-SipAdd-01..15]
25. **Sip ping.** PingKind `sip` scheduling. [GLOW-Sips-22..24]
26. **Salon model, screen and reminder.** PingKind `salon`. [GLOW-Salon-02..13]
27. **SalonVisit and SalonAdd.** Date, tip, rating clear, two fields, photos in document folder, delete with undo, discard prompt. [GLOW-SalonVisit-01..12, GLOW-SalonAdd-01..13]
28. **Body P1.** Honest copy, gym stat label, editable sick diary. [GLOW-Body-01..06]
29. **Honest copy sweep.** Remove "Looping demo", "Sample photos" style claims, fixed counts. [GLOW-X-06, GLOW-Sick-29, GLOW-ExercisePick-12, GLOW-Exercise-02]
30. **Playwright first run suite for the group.** [GLOW-Health-20, GLOW-Water-26, GLOW-Sips-28, GLOW-Salon-01, GLOW-Medicine-01, GLOW-Sick-33, GLOW-GymDay-21]

### P2 Accounts and squad

1. Sync adapter per store, record envelope fields, tombstones. [GLOW-Sync-02, GLOW-X-11]
2. Merge rules. Append only union for water entries, cups, doses and set logs. Last write wins for the rest. [GLOW-Sync-01, 03, 04, 05]
3. Health sync switch and field level exclusion (HS-10). [GLOW-Sync-06, GLOW-Emergency-20]
4. Client side encryption of every payload. [GLOW-Sync-07]
5. Server clock ordering and batching. [GLOW-Sync-11, GLOW-Sync-13]
6. Photo exclusion and device local notification ids. [GLOW-Sync-09, GLOW-Sync-10, GLOW-Sync-12]
7. Account deletion wipes health records. [GLOW-Sync-08]

### P3 Phone data

1. Health Connect plugin, availability and permission flow. [GLOW-Body-07..09]
2. Sleep and steps readers with nap, awake stage and DST rules. [GLOW-Body-10..14]
3. Body cache, refresh and offline. [GLOW-Body-15..17]
4. Revoke handling and emulator flow. [GLOW-Body-18, 19, 20, GLOW-Health-18]
5. Region from SIM country with `expo-cellular`. [GLOW-Emergency-01 extended with SIM cases]
6. `expo-contacts` picker for Emergency. [GLOW-Emergency-15, GLOW-Emergency-16]
7. Share emergency card with `expo-print` and `expo-sharing`. [GLOW-Emergency-21]
8. Label scan with ML Kit text recognition for name and expiry only. [GLOW-Scan-01, 02, 03]
9. Exercise demo media from a licensed set. [GLOW-Exercise-03]
10. Optional: read workouts from Health Connect and write Betterish sessions (open question 8).

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Scan-01 | P3 | unit | OCR text with "Paracetamol 500 mg", "EXP 08/2027", "Take 2 tablets every 6 hours" | Parse | Suggests name and expiry only, dose, gap and max stay empty |
| GLOW-Scan-02 | P3 | component | Suggested name and expiry | Render | Each shows "Check it" and needs a tap to accept |
| GLOW-Scan-03 | P3 | unit | Any OCR result | Inspect form state | No field in HS-1 list was written |

### P4 Quality

1. Merge `glow/dates.ts`, the haptic helpers in `parts.tsx` and `photo.ts` into `src/lib`, and re-export. [GLOW-Q-01]
2. Finish ping kinds per feature (`gym`, `salon`, `sip`, `water`, `medicine`). [GLOW-Q-02]
3. Unit test suite for caffeine, `level`, `slotNow`, streak, `nextVisit`, expiry parse, `sickMatches`, `emergencyNumber`. Coverage 90 percent on those files. [GLOW-Q-03]
4. Text doubled and font scale 2 pass on all 17 screens. [GLOW-Q-04]
5. TalkBack Maestro flows for water, a dose, a sick check and the emergency card. [GLOW-Q-05]
6. Minimum 14 px sweep for value carrying text. [GLOW-Q-06]
7. Medicine "Taken" notification action. [GLOW-Q-07]
8. Time zone change prompt for medicine times. [GLOW-MedAdd-18]
9. Exact alarm and battery saver check for medicine, with a fallback message. [GLOW-Q-08]
10. Backup and restore includes all six stores and the photo folders. [GLOW-Q-09]
11. Error and storage full states, picker and notification failures. [GLOW-Q-10]
12. Library data pass. Shoulders group, written tips for every exercise. [GLOW-ExercisePick-14, GLOW-Q-11]

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Q-01 | P4 | unit | Old helper imports | Build | Re-exports resolve and `src/features/glow/dates.ts` has no logic |
| GLOW-Q-02 | P4 | unit | Turn off the `water` ping | Fire a sip ping | The sip ping still rings, kinds are independent |
| GLOW-Q-03 | P4 | unit | Coverage run | Check | At least 90 percent lines on the listed files |
| GLOW-Q-04 | P4 | component | Each of 17 screens, font scale 2 | Render | No clipped text, no overlap |
| GLOW-Q-05 | P4 | e2e (Maestro) | TalkBack on | Log water, log a dose, run Sick with Yes, open the card | Every control reachable and labelled in order |
| GLOW-Q-06 | P4 | unit | Source scan | Find font sizes under 14 on value text | None |
| GLOW-Q-07 | P4 | e2e (Maestro) | Medicine notification | Tap the "Taken" action | A dose is logged without opening the app |
| GLOW-Q-08 | P4 | component | Exact alarm permission denied (Android 14) | Save a medicine reminder | Message "Reminders may be late. Allow exact alarms." |
| GLOW-Q-09 | P4 | e2e (Maestro) | Backup then restore on a clean install | Open every screen | Data and photos match |
| GLOW-Q-10 | P4 | component | Storage write throws | Log water | Toast "Could not save. Try again." and no crash |
| GLOW-Q-11 | P4 | unit | Library | Check | Every exercise has at least 3 written tips |

## Open questions

1. **Next dose time.** HS-3 and the Sick screen show "Your label gap ends at 3:10 pm", which is arithmetic on the user's own gap number. SCOPE asks for "next safe time". Is that acceptable, or should the app only echo the gap and the last dose time?
2. **Currency and units.** Take currency from the device region with an override in Settings, and keep L, ml, kg and lb only. Confirm, or add fluid ounces.
3. **Emergency from the lock screen.** The switch must live outside the artboards. Settings next to App lock is proposed. It needs changes in `lib/gate.tsx` and `lib/settings.ts`, owned by the app shell group. Confirm the group and the default off.
4. **Design additions the artboards lack.** Water entries sheet and reminders row. Salon date row, Tipped switch, separate Place and Barber rows, delete. MedAdd rows for symptoms, ingredient, prescription, course dates, warnings and units. Sick "Getting worse?" switch and "Start a sick log". Body "Connect" card. GymDay finish sheet. Emergency read only mode. Honest copy variants for "Looping demo" and "come from Health Connect". CLAUDE.md says the artboard wins, so design must draw these first.
5. **Exercise demo media.** Which licensed source do we use, for example a public domain image set, and where do the files live (bundle or download)? Without an answer the "Looping demo" tag stays removed.
6. **Clinical review.** A pharmacist or doctor should approve the red flag list, the 72 hour rule, the interaction filters, and the choice of only Fever and Acidity. Should the red flag list add stroke signs, severe bleeding, and a baby under three months with a fever?
7. **Shoulders group.** Add a sixth muscle group to the picker? The artboard shows five.
8. **Health Connect workouts.** Read other apps' workouts into the gym stat, write Betterish sessions back, both, or neither?
9. **Health data in sync.** Default on or off? Should Body data always stay local?
10. **Meals.** The meal card has no history screen and no reader except the recap's eat out count. Keep it, add a history, or drop it?
11. **Gym streak.** Do planned rest days extend the streak (current rule) or only bridge it (proposed)?
12. **Custom exercises.** Do users add their own exercises to the library?

## Fasting, a way in (11 Dec 2026)

The fast screens were only reachable from a fast row on the Calendar, and the Calendar only from an event row on Today. Now: Glow has a Fasting row; Today always has a Calendar row; `Fast` with no id is the list of your fasts with each next day and an "Add a fast" button that opens a new event set to Fast.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Fast-40 | P1 | component | No fasts | Open Fasting, tap Add a fast | Empty state explains; a new event opens with kind Fast |
| GLOW-Fast-41 | P1 | component | Fasts saved | Open Fasting, tap one | Each listed with its next day; the fast opens |
| GLOW-Fast-42 | P1 | component | Any | Glow and Today render | Fasting row on Glow; Calendar row always on Today |
| GLOW-Fast-43 | P1 | component | Two fasts | List | "in N days, Weekday, Month D", date never twice |

## Daily check-in (13 Dec 2026)

Screen `CheckIn`. Store `checkin` (v2). Pings kind `checkin`, row "Daily check-in". Asks five things a day: drinks last night, breakfast, lunch, haircut or beard trim, dinner. Each meal is tagged Healthy, Okay or Junk, or Skipped. Pings ring every 3 hours from 10 am to 10 pm by default (2, 3 or 4 hours, start and end adjustable) and each ping names only what is still open and makes sense by then (lunch from 3 pm, haircut from 6 pm, dinner from 9 pm). A haircut or trim also logs a Salon visit.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-CheckIn-01 | P1 | unit | Default settings | Slots | 10:00, 13:00, 16:00, 19:00, 22:00 |
| GLOW-CheckIn-02 | P1 | unit | Blank day | Open questions by hour | Lunch from 15:00, dinner from 21:00 |
| GLOW-CheckIn-03 | P1 | unit | Drinks and breakfast answered | Plan | Slots with nothing open are dropped, bodies list only what is open |
| GLOW-CheckIn-04 | P1 | unit | Check-in off | Plan | Nothing |
| GLOW-CheckIn-05 | P1 | unit | 11 pm | Plan | Tomorrow planned in full |
| GLOW-CheckIn-06 | P1 | unit | Party logged on a day | Last party | The night before; a hand-typed date counts |
| GLOW-CheckIn-07 | P1 | unit | Meals over 2 weeks | Week | Counts the last 7 days only |
| GLOW-CheckIn-10 | P1 | component | Lunch typed, no tag | Look | Nothing saved, "One tap saves. Say what it was if you like.", no Save button |
| GLOW-CheckIn-11 | P1 | component | Lunch typed + tap Junk | Tap | Saved on that tap with the text, moves to Answered with Change |
| GLOW-CheckIn-12 | P1 | component | Breakfast | Skipped it | Saved as skipped |
| GLOW-CheckIn-13 | P1 | component | Drinks | Tap Party | Saved on one tap, "Last party last night" |
| GLOW-CheckIn-14 | P1 | component | Haircut + Beard trim | Save | Check-in and one Salon visit for today |
| GLOW-CheckIn-15 | P1 | component | Nothing picked | Save, then Neither | Refused, then saved as neither, no Salon visit |
| GLOW-CheckIn-16 | P1 | component | Yesterday tab | Tap None | Saved on yesterday |
| GLOW-CheckIn-17 | P1 | component | 4:30 pm | Plan, then answer all | 19:00 and 22:00 pings, then none |
| GLOW-CheckIn-19 | P1 | component | 4:30 pm | Render, then Yesterday | Haircut and dinner under Later today; Yesterday asks all |
| GLOW-CheckIn-20 | P1 | unit | Skipped, healthy, junk on different days | Week strip | Seven days ending today, three meals each, skipped told from unanswered, spoken label per day |
| GLOW-CheckIn-22 | P1 | component | Skipped breakfast, Change | Save with no tag | Refused "Pick healthy, okay or junk."; tapping Okay saves |
| GLOW-CheckIn-23 | P1 | component | 10 pm, blank day | Five taps (drinks, 3 meals, Neither) | All answered, "All answered. See you tomorrow." |
| GLOW-CheckIn-24 | P1 | component | Breakfast junk today | Render | This week strip with a label per day |
| GLOW-CheckIn-18 | P1 | component | Today screen | Render | Check-in row with what is open by now |
| GLOW-Water-60 | P1 | component | Reminders on | Tap 1 hour, 30 min, + | Gap 60, 30, 45; text "Every hour", "Every 45 min" |
| GLOW-Water-61 | P1 | component | Reminders on | Hear it | Pouring sound plays |
| FOUND-Notify-43 | P1 | unit | App open, not muted | Water ping | Banner with the pouring sound |

## Daily boost (13 Dec 2026)

Screen `Boost`. Store `boost` (v2). Pings kind `boost`, row "Daily boost", Summaries channel. Random original lines (no quotes from real people), 1 to 4 a day at random times inside a window (9 am to 9 pm, 2 a day by default). Each ping lands in its own slice of the window and the draw is stable per day. Tapping one opens the line.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-Boost-01 | P1 | unit | 3 a day | Draw | Three slices, three different lines |
| GROW-Boost-02 | P1 | unit | Same day twice | Draw | Same result; days differ |
| GROW-Boost-03 | P1 | unit | 8 pm | Plan | Only future, tomorrow in full; off or bad window plans nothing |
| GROW-Boost-04 | P1 | unit | Line 7 showing | Another one | Never 7; lines fit a lock screen |
| GROW-Boost-05 | P1 | unit | The 60 lines | Check | Unique, 70 characters or fewer, no dashes, no emoji |
| GROW-Boost-10 | P1 | component | Ping for line 4 | Open, Another one | Line 4 shows, then a different one |
| GROW-Boost-11 | P1 | component | Defaults | 4 a day, then off | 2, then 4, then 0 pings today |
| GROW-Boost-12 | P1 | component | Boost on | Settings | "Next boost: today around h:mm"; gone when off |

## Health Connect steps and sleep (13 Dec 2026)

Recharge gets a "Steps and sleep, on their own" card. Connect asks Health Connect for read access to Steps and Sleep only. Then the last 7 days sync when Glow or Recharge opens (at most every 15 minutes) or on "Sync now". A night belongs to the morning it ended; overlapping sessions count once. A night logged by hand keeps your number. Nothing is written to Health Connect and nothing leaves the phone.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GLOW-Health-01 | P1 | unit | Two overlapping copies of a night and a nap | Sleep by day | One morning, overlap counted once, the nap added |
| GLOW-Health-02 | P1 | unit | Hand-logged night | Sync | Steps fill, your sleep number stays |
| GLOW-Health-10 | P1 | component | Health Connect present | Connect | Asks read Steps and Sleep, fills today's steps and last night |
| GLOW-Health-11 | P1 | component | Health Connect missing | Connect | Says get it, opens the Play Store page, stays off |
| GLOW-Health-12 | P1 | component | Permission refused | Connect | Says what to allow, stays off |
