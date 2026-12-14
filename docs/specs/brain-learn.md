# Brain: learn and reflect (brain-learn)

Screens: Cards (Brain tab root), CardAdd, Words, WordCheck, Dictionary, Journal, Mood, Goals, GoalAdd, Reading, ScreenTime, RecapPing, Report. Kids is out of scope. Features: `src/features/cards`, `words`, `journal`, `goals`, `reading`, `screentime`, `recap`.

## Summary

This group is the thinking half of lokin. You review flash cards and words, write one page a day, track goals and books, see phone time, and get a weekly and monthly recap. All 13 screens match the artboards and the local logic mostly runs. The trouble is truth. Every store ships a stranger's life as seed data, the recap is one fixed text block, screen time is a sample day, "Hear it" and "Read it aloud" do nothing, and several buttons lead to the wrong screen. P1 makes the data honest and computes the recap. P3 adds real voice and real Usage Access screen time.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Test prefix is `LEARN` (D2).
- This group owns the recap planner, `weeklyMin`, `monthlyMin` and the `RecapTimes` sheet (D18). Section H of Report is rewritten for the engine.
- Seeds are the artboard samples word for word, not neutral names (D7).
- Day math uses `src/lib/time.ts`, photos use `src/lib/media.ts` (D8, D20). Kinds are `cards`, `words`, `goal`, `reading`, `screentime`, `recap` (D12).
- Recap sleep comes only from nights the user entered or Health Connect (D31). The recap never suggests taking a missed dose (D30).
- Stat names map to F5.1 ids (`journal.streak`, `cards.due`, `recap.hasNew`).

## Absurd or funny today

Format per item: what you see, why it hurts, fix, phase.

1. **A stranger's diary is yours.** Journal opens with entries about "Nani", "Kabir" and a deadlift record, plus a "First day at the new gym" page from last year (`src/features/journal/store.ts:36-46`). The Brain row then says "9 days" from that seed (`src/app/brain.tsx:69,76`). Trust dies on day one. Fix: empty store, seed only behind the demo switch. P1.
2. **Forty-six words you never learned.** Word bank starts with 46 saved, 29 "locked in", 8 "due now", level Advanced (`src/features/words/store.ts:31-46,54`). You have not seen one of them. Fix: empty bank, level Medium default, seed behind demo. P1.
3. **Example sentences name other people.** The bundled word list says "Kabir is gregarious at every party", "Nani gives sagacious advice", "Chai stalls are ubiquitous in Delhi", "Mumbai weather is capricious" (`src/features/words/list.ts:16,51,63,71,76,77,91,106`). Every user in every country reads these. Fix: neutral examples. P1.
4. **"Search any word" searches 106 words.** The placeholder promises any word (`src/app/Dictionary.tsx:34`) but the list has 106 (`list.ts`). SCOPE promises a free open dictionary. Fix: honest copy now, online lookup with local cache later. P1 copy, P3 lookup.
5. **"Hear it" and "Read it aloud" are decorations.** "Hear it" gives a haptic tap (`src/app/Words.tsx:49-50`). The card toggle "Read it aloud" saves a flag nothing reads (`src/app/CardAdd.tsx:29,56`). Fix: hide both until expo-speech ships, then wire. P1 hide, P3 build.
6. **Drop time opens a blank alarm.** The "Drop time" row goes to AlarmEdit with no id (`Dictionary.tsx:67`). AlarmEdit reads only `id` and `habit` (`src/app/AlarmEdit.tsx:19`), so you land in a new empty alarm and the drop time never changes. Fix: a real time picker on this row. P1.
7. **The word drop notification is off and never says the words.** The `cards` ping defaults to off (`src/lib/notify.ts:11`) yet the Pings row says "Word drop at 8 am" (`src/app/Pings.tsx:19`). The text is "3 new words are here." (`words/store.ts:90`). It only schedules if you open Word drop (`Words.tsx:24`). Fix: schedule on enable, name the first word, own ping kind. P1 and P4.
8. **Word drop forgets where you were.** The card index is component state (`Words.tsx:20`). Leave and return and you see word 1 again. "Knew it" hides a word forever and no screen lists known words (`words/store.ts:73`). Fix: persist per-drop handled state, add "Known words" list with undo. P1.
9. **"Again" means tomorrow.** Brain has two buttons, Again and Got it (`brain.tsx:55-56`). Again maps to `forgot`, interval 1 day (`src/features/cards/srs.ts:14`), so the card vanishes until tomorrow. SCOPE has three grades (Forgot, Kinda, Easy). Fix: three grades with the same labels as Memory check, plus re-queue Forgot at the end of this session. P1.
10. **"All caught up" with zero cards.** The hero shows "All caught up" even when you own no cards (`brain.tsx:47,51`). Fix: empty state with "Make a card". P1.
11. **Make a card returns you to Kids.** CardAdd's Cancel and Save go to `Kids` (`CardAdd.tsx:48-49`) even when you came from Brain. Brain has no add-card entry at all. Fix: history back with Cards fallback, add entry on Brain. P1.
12. **Deck defaults to "Space" for everyone.** `useState('Space')` (`CardAdd.tsx:27`, `cards/store.ts:30`). Fix: pick from existing decks or create one. P1.
13. **Three Brain rows are fixed text.** "Zen mode 9 days", "Said 12 days", "3 skills" (`brain.tsx:79-81`). They never move. Fix: stats layer selectors. P1.
14. **Mood calendar cannot tell Okay from Low.** Only Good is colored. Okay and Low both render the neutral fill (`src/app/Mood.tsx:42`). Fix: three distinct shapes and colors plus a legend. P1.
15. **Mood "insight" is a word match.** "You went to the gym 3 times out of 5" counts diary entries containing the word "gym" (`Mood.tsx:13-14`). It is fake precision and says "gym" to someone who never lifts. Fix: compute from real habit data or drop it. P1.
16. **A blank page counts as a Good day.** Mood defaults to Good (`src/app/Journal.tsx:19`) and Save accepts empty text (`Journal.tsx:31`). Tap Save and your streak grows. Fix: no default mood, empty text does not count. P1.
17. **Save jumps to Vibe check.** After saving a page you land on Mood (`Journal.tsx:33`). Nothing told you. Fix: stay, show "Saved". P1.
18. **Throwback skips most of your life.** It shows only yesterday and exactly one year ago (`Journal.tsx:22-23`). Leap day: `setFullYear` on 29 Feb gives 1 March. No way to open an older page or delete one. Fix: pages list, day param, delete with undo. P1.
19. **Streak math breaks on DST days.** `startOfDay() - DAY` and `d -= DAY` assume 24 hour days (`journal/store.ts:60-62`, `Journal.tsx:23`, `srs.ts:29`). On a 23 hour day the loop skips a date and the streak snaps. Card due times drift by an hour. Fix: calendar-day helpers. P1.
20. **Photos can vanish.** Pictures keep the image picker's cache URI (`Journal.tsx:27`, `CardAdd.tsx:33`). Android may clear it. The page then shows a broken image. Fix: copy into the app documents folder. P1.
21. **Goals are someone else's goals.** "Run 10 km 5 of 10", "Paath pooja, 60 days 42 of 60", "Read 12 books" (`src/features/goals/store.ts:31-35`). The 42 is a typed number linked to no habit. Fix: empty, and let a goal link to a habit. P1.
22. **Goal target comes from the title.** "Run 10 km" becomes target 10 by regex (`goals/store.ts:44-47`, `GoalAdd.tsx:47`). "Learn guitar" becomes target 1. "Read 2 books a week" becomes 2. Fix: explicit target field. P1.
23. **"Saturday, 7 am" nudges you every day.** `clockOf` keeps only the time (`goals/store.ts:38-41,59`). The copy says Saturday and the ping fires daily. It also uses the `streak` kind (`:60`), so muting streak pings mutes goals. Fix: real day and time picker, own kind. P1 and P4.
24. **A Skill lands in the wrong place.** The Skill tab of GoalAdd saves a Goal with area "Me" (`GoalAdd.tsx:49-53`). Level up reads a different store (`src/app/Grow.tsx:17`) and its plus button opens GoalAdd with no `seg` (`Grow.tsx:32`). Your skill never shows in Level up. Fix: Skill saves to the Grow store. P1 contract.
25. **Dates are free text.** "By March", "Finish by 31 January" (`GoalAdd.tsx:19-21`). No overdue, no pace. Fix: date picker. P1.
26. **Destructive and silent.** "Remove goal" deletes with no confirm and no undo (`GoalAdd.tsx:89`). A goal linked to books cannot be removed at all. Typing the last page finishes a book with no confirm and no undo (`reading/store.ts:59-73`). Fix: confirm, undo toast. P1.
27. **"N active" counts finished goals.** The linked books goal is always active (`brain.tsx:65`). Fix: stats selector. P1.
28. **Books named "Book 1" to "Book 9".** Seed titles are placeholders and 9 of 12 are done (`reading/store.ts:33-43`). Fix: empty shelf. P1.
29. **Tapping Next up swaps your book.** A row tap starts that book and bumps the current one back to Next up with no confirm (`Reading.tsx:63`, `reading/store.ts:74-77`). Fix: confirm sheet. P1.
30. **Finished is one line.** It shows only "Last month 2 books" (`Reading.tsx:67`). No finished list, no yearly goal edit, no way to reopen a mistake. Fix: finished list, goal editor, undo. P1.
31. **Screen time is a sample day.** "2h 40m", Video 1h 2m, Chat 41m (`src/features/screentime/store.ts:20-26`). The header brags "25 min less than yesterday. Big W." (`src/app/ScreenTime.tsx:22`). The Brain row shows the same fiction (`brain.tsx:67,82`). Fix: honest unavailable state now, real Usage Access in P3. P1 and P3.
32. **Limits do nothing and hide behind a tap.** Tapping an app row silently cycles its limit (`ScreenTime.tsx:32`, `screentime/store.ts:29-37`). No limit is ever enforced or announced. Fix: sheet picker, limit alert, copy that says lokin tells you and does not block. P3.
33. **The recap is a poster.** One fixed text: "24 day streak", "Asha is waiting, no call in 21 days", "Car PUC ends soon" (`src/features/recap/store.ts:11-24`). Month says "November wrap" in December. Range reads "30 Nov to 6 Dec" forever. Fix: computed recap. P1.
34. **Recap and Inbox disagree.** Inbox says "Your week: 5 of 7 days on fire" (`src/lib/inbox.ts:32`). Report says 91% habits and a 24 day streak. Fix: Inbox item written from the snapshot. P1.
35. **Two schedulers, double pings, no off switch.** `scheduleRecaps` runs only when you open Report (`Report.tsx:54`), hard-codes 8 pm (`recap/schedule.ts:17`) and ignores the "Weekly recap" alarm (`src/features/alarms/store.ts:68`) which also schedules the same weekly and monthly pings (`alarms/schedule.ts:85-89`). Turn the recap ping off and the first set keeps firing, since the guard only blocks creation (`recap/schedule.ts:14`). Fix: one scheduler. P1.
36. **"New" disappears forever.** `markSeen` sets one boolean (`recap/store.ts:45`). The next recap never shows "New" again. Fix: per-snapshot `seenAt`. P1.
37. **"Plan it" lies on cancel.** It marks the line planned before the task exists (`Report.tsx:71`, `recap/store.ts:46`). Cancel the editor and the button still says Planned. Planned is keyed by title, so next week's identical line is already "Planned". Fix: create the task, key by snapshot and line. P1.
38. **RecapPing is a fake lock screen with a fake clock.** It draws a lock screen inside the app, with live time and fixed text (`src/app/RecapPing.tsx:22-47`). Anyone can open `/RecapPing`. Fix: it becomes the missed-recap screen with real snapshot text. P1.
39. **Copy for AI leaks names.** The prompt includes lines like "Asha is waiting" (`recap/store.ts:51-63`). A real recap carries friends' first names to the clipboard with no warning. Fix: one-time notice, option to hide names. P1.
40. **Tiny and hidden text.** Grade sublabels are 13 px (`src/features/cards/parts.tsx:46`). Stat captions are 14 px (`parts.tsx:25`). Fix: 14 px minimum, tested. P4.
41. **No way to edit or delete a card, rename a deck, or see all cards.** Cards store has `add` and `rate` only (`cards/store.ts:18-22`). A typo is permanent. Fix: card list and edit. P1.
42. **Word bank "My words" shows 3 and "See all".** Fine, but you cannot remove a saved word except by searching for it again (`Dictionary.tsx:46`). Fix: swipe or row menu with undo. P1.

## Screens

### Shared rules (apply to every screen below)

1. Base record. Every record this group owns extends:

```ts
type Base = {
  id: string,
  createdAt: number,   // epoch ms
  updatedAt: number,
  deletedAt: number | null,  // soft delete, hidden from UI, purged after 30 days
}
```

2. Day keys. All "day" fields are local calendar days as `Day` (`YYYY-MM-DD`). Use `addDays`, `diffDays` and `dayKey` from `src/lib/time.ts` (P1 foundation, D8). Never subtract `24*60*60*1000` from a timestamp to move a day.
3. Demo switch. Each store spec has `empty()` and `seed(now)`. First run uses `empty()`. Sample data appears only with `settings.demo` on (D7). Seeds are the artboard samples, word for word, with dates relative to `now` (CLAUDE.md).
4. Photos. Pick and store through `src/lib/media.ts` (D20), which copies into `documentDirectory/media/<feature>/` and returns a `MediaRef`. On load, if the file is missing show a neutral placeholder and the label "Photo missing".
5. Dates and times. Date and time inputs use `@react-native-community/datetimepicker`. No steppers, no cycling taps.
6. Destructive actions. Confirm for anything that loses more than one record. Single deletes show an undo toast for 5 seconds.
7. Pings. Every ping is a `PingRequest` returned by this group's planners and scheduled by the notify engine (D11). The engine applies `usePings.on[kind]` and quiet hours. Kinds this group uses (D12, all in P1): `cards`, `words`, `goal`, `reading`, `screentime`, `recap`.
8. Numbers on screen come from `useStat()` (D10), never from literals in JSX.
9. Accessibility. Touch targets 44 or more. Every control has `accessibilityLabel`. Screen order is header, primary content, actions. Text 14 px or larger. Color never carries meaning alone.
10. Tests. Unit and component tests run in Jest. e2e web flows run as Playwright against `expo export -p web`. Native flows (notifications, permissions, TTS, Usage Access, image picker, boot) run as Maestro on an Android emulator.

### Cards (`src/app/brain.tsx`)

- Purpose: Brain tab root. Review one due flash card, then jump to Word drop, Journal, goals, reading, Zen, Manifest, skills, screen time and the recap.
- Works today:
  - Shows the oldest due card, flips on tap, and grades Again or Got it (`brain.tsx:20-60`).
  - Due test uses start of local day (`srs.ts:22-31`).
  - Pictures render when present (`brain.tsx:49`).
  - Word drop and Reading trails read real stores (`brain.tsx:63-66,75,78`).
  - Journal streak is computed (`journal/store.ts:58-64`).
  - Hero is a button with a hint (`brain.tsx:38`).
- Fake or broken today:
  - Zen mode, Manifest and Level up trails are fixed text (`brain.tsx:79-81`).
  - Screen time sums sample data (`brain.tsx:67,82`).
  - Only two grades, and Again hides the card until tomorrow (`brain.tsx:55-56`, `srs.ts:14`).
  - "All caught up" shows with no cards (`brain.tsx:47`).
  - "N of M" counter is wrong after Again because the card leaves the due list (`brain.tsx:43`).
  - No add-card entry, no edit, no deck choice, no undo of a grade.
  - Recap trail goes blank after first open (`brain.tsx:83`, `recap/store.ts:45`).
  - `done` count is local state and resets on every visit (`brain.tsx:24`).
- Spec for real behaviour:
  1. Review session. The hero shows the next due card from the chosen deck (default all decks). Header line: deck name left, `n of m` right where `m` is the session total at start and `n` increments per graded card.
  2. Three grades: Forgot, Kinda, Easy, with the interval under each (`tomorrow`, `3 days`, `7 days` and so on, same helper as Memory check). They appear after the flip. Before the flip a single "Flip" button shows.
  3. Forgot re-queues the card at the end of the current session and sets interval 1 for tomorrow. Kinda sets 3. Easy follows 7, 14, 30. This matches SCOPE Memory check.
  4. Undo. A toast "Graded Easy. Undo" for 5 seconds restores the card's previous interval, due day and the review log row.
  5. Empty states. No cards: hero reads "Deck is empty", sub "Make a card and it lives here", button "Make a card" opens CardAdd. All done: hero reads "Nothing due. Nice.", sub "Next one is due tomorrow" or "in 3 days" from the earliest due day.
  6. Deck chip row above the hero when more than one deck exists. Tap filters the session. Selection persists.
  7. Add entry. A plus icon button "Make a card" in the Brain header right slot opens CardAdd. The hero long-press opens a menu: Edit card, Delete card (with undo). The same actions also live in an "All cards" bottom sheet reached from a "All cards" text button under the grade buttons (see CardAdd item 9).
  8. Every trail on the list comes from `stats`: Word drop shows first word of today's drop or "Set up" if none, Journal shows `${n} day(s)` from `stats.journalStreak()` or "Start" when 0, Big W's shows `${n} active` from `stats.goalsActive()` or "Add one" when 0, Reading era shows `Page ${p}` or "Pick a book", Zen mode shows `stats.zenDays()`, Manifest shows `stats.manifestDays()`, Level up shows `stats.skillCount()`, Screen time shows today's total or "Set up" when Usage Access is off, The recap shows "New" when `stats.recapNew()` else the short range of the latest snapshot or "Soon" when none.
  9. Singular and plural: "1 day", "1 skill". Zero reads "0 days" only for streaks the user has started before. A never-used feature shows a verb ("Start", "Add one", "Set up").
  10. Midnight rollover. A foreground timer or `AppState` change recomputes the due list when the local day changes.
  11. Time zone change or DST day. Due is a day key, not a timestamp, so a card due 2026-12-11 is due from 00:00 local on that date in any zone.
  12. Large data. 5,000 cards must open the screen in under 200 ms. Select due cards with an index by `dueDay`.
  13. Read aloud. If the card has `readAloud` and speech is available, a speaker icon button "Hear it" speaks the visible side. Hidden until P3.
  14. Notifications. None from this screen. The `cards` ping for the daily word drop is scheduled by Words.
  15. Accessibility. Hero button label reads "Card, front: <text>. Double tap to reveal." After flip: "Back: <text>". Grades are three buttons with labels like "Forgot, tomorrow". Focus moves to the first grade after flip.
- Data model:

```ts
type Deck = Base & { name: string }
type FlashCard = Base & {
  deckId: string,
  front: string,
  back: string,
  pictureUri?: string,
  readAloud: boolean,
  interval: number,       // days, 0 = new
  dueDay: string,         // YYYY-MM-DD
  lastReviewedDay: string | null,
  lapses: number,
}
type CardReview = Base & {
  cardId: string,
  day: string,
  grade: 'forgot' | 'kinda' | 'easy',
  intervalBefore: number,
  intervalAfter: number,
}
```

- Dependencies: zustand store `useCards`, `src/lib/stats.ts`, expo-haptics, expo-speech (P3), other groups' selectors `zenDays`, `manifestDays`, `skillCount`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Cards-01 | P1 | unit | New install, demo off | Cards store loads | `cards` is empty and `decks` is empty |
| LEARN-Cards-02 | P1 | component | No cards | Screen renders | Hero shows "Deck is empty" and a "Make a card" button, no grade buttons |
| LEARN-Cards-03 | P1 | component | 1 due card, interval 0 | Tap Flip then Easy | Card interval 7, dueDay is today plus 7 calendar days, hero shows "Nothing due. Nice." |
| LEARN-Cards-04 | P1 | unit | Card interval 7 | Grade Kinda | Interval 3 |
| LEARN-Cards-05 | P1 | unit | Card interval 14 | Grade Easy | Interval 30 |
| LEARN-Cards-06 | P1 | component | 2 due cards | Grade first Forgot | Dues tomorrow, and counter reads "2 of 2" on the next card then ends |
| LEARN-Cards-07 | P1 | component | Card just graded Easy | Tap Undo within 5 s | Interval and dueDay restored, review row soft-deleted |
| LEARN-Cards-08 | P1 | unit | Today is 2027-03-14 in a DST zone | `dueIn(1)` | Returns `2027-03-15` |
| LEARN-Cards-09 | P1 | unit | Today is the autumn 25 hour day | Grade Forgot | dueDay is next calendar day, card not due today |
| LEARN-Cards-10 | P1 | component | Journal has 3 consecutive days | Screen renders | Journal trail reads "3 days" |
| LEARN-Cards-11 | P1 | component | Journal empty | Screen renders | Journal trail reads "Start" |
| LEARN-Cards-12 | P1 | unit | Zen has 4 sessions on distinct days | `stats.zenDays()` | 4, and no digit literal exists in `brain.tsx` JSX (grep test) |
| LEARN-Cards-13 | P1 | component | Usage Access off | Screen renders | Screen time trail reads "Set up" |
| LEARN-Cards-14 | P1 | component | Unseen snapshot exists | Screen renders | Recap trail reads "New" |
| LEARN-Cards-15 | P1 | component | Two decks | Tap deck chip "Spanish" | Only Spanish cards queue and the choice survives remount |
| LEARN-Cards-16 | P1 | e2e (Playwright) | Fresh web export | Open Brain | No seeded names or numbers appear and Brain shows empty hero |
| LEARN-Cards-17 | P1 | component | Card with `deletedAt` set | Screen renders | Card never appears |
| LEARN-Cards-18 | P1 | component | Day key changes at midnight while open | AppState active fires | Due list recomputes |
| LEARN-Cards-19 | P1 | component | Hero focused by screen reader | Read label | "Card, front: ..." and after flip "Back: ..." |
| LEARN-Cards-20 | P1 | unit | 5,000 cards | Select due cards | Completes under 200 ms |
| LEARN-Cards-21 | P3 | e2e (Maestro) | Card with readAloud | Tap Hear it | Speech starts, no crash if no voice installed |
| LEARN-Cards-30 | P1 | component | Last due card graded | Render | Hero says "1 reviewed today", "Nothing due. Nice." and when the next one is due |
| LEARN-Cards-31 | P1 | component | Review finished | Tap "Add another card" | Opens CardAdd |
| LEARN-Cards-22 | P1 | component | Plural | Skill count 1 | Reads "1 skill" |

### CardAdd (`src/app/CardAdd.tsx`)

- Purpose: Create a flash card with front, back, optional picture, deck and read-aloud.
- Works today:
  - Front and back are required and trimmed (`CardAdd.tsx:36-44`).
  - Picture picker with square crop (`CardAdd.tsx:31-34`).
  - "Save and add another" resets fields but keeps deck (`CardAdd.tsx:58-61`).
  - Warning haptic on empty save (`CardAdd.tsx:38`).
  - Deck name is a text field (`CardAdd.tsx:55`).
- Fake or broken today:
  - Cancel and Save go to Kids (`CardAdd.tsx:48-49`).
  - Deck defaults to "Space" (`CardAdd.tsx:27`). The placeholder asks about Saturn (`:51`).
  - "Read it aloud" toggles a flag with no engine (`:56`).
  - Picture URI is a cache path (`:33`).
  - Deck typos create new decks, since a deck is just a string (`cards/store.ts:7`).
  - No image permission handling, no discard prompt, no edit mode.
  - Cancel with typed text discards silently.
- Spec for real behaviour:
  1. Entry. Opens from Brain plus button and from the card list. Route param `id` turns it into edit mode with title "Edit card" and a "Delete card" button below the form.
  2. Deck row. Tapping opens a sheet listing existing decks plus "New deck". New deck asks for a name (1 to 40 chars, unique ignoring case). Default deck is the last used, or the first deck, or none. With no decks the sheet opens automatically on first Save.
  3. Validation. Front and back must be non-empty after trim, max 500 chars each. Inline message under the field: "Add a front" or "Add a back". Haptic warn.
  4. Save returns with `back('Cards')`. "Save and add another" clears front, back, picture and keeps deck, then focuses Front. A toast reads "Saved".
  5. Picture. On tap, request media permission through the picker. If denied, show "Photos are off for lokin" with a button "Open settings". The chosen image is resized to max 1024 px and copied into `documentDirectory/brain/cards/<id>.jpg`. A "Remove" action appears on the trail.
  6. Read it aloud row. Hidden until speech ships (P3). Then default off, and saved per card. Row label unchanged.
  7. Discard guard. If either text field has content and the user taps Cancel or system back, ask "Discard this card?" with "Keep editing" and "Discard".
  8. Duplicate guard. Saving a card whose front equals an existing card in the same deck (case-insensitive) shows "You already have this one" with "Save anyway".
  9. Card list. A group "All cards" under Cards lists cards by deck, newest first, with search. Swipe or menu offers Edit and Delete with undo. It is a bottom sheet on the Cards screen, not a new route.
  10. Offline. Fully offline.
  11. Limits. 20,000 cards per account soft cap. At the cap show "That is a lot of cards. Delete some first."
  12. Long text. Front and back fields grow to 6 lines, then scroll. Nothing truncates.
  13. Accessibility. Labels "Front", "Back", "Deck", "Picture". Save button 44 high. Error text is announced.
- Data model: `FlashCard` and `Deck` from Cards.
- Dependencies: expo-image-picker, expo-image-manipulator, expo-file-system, expo-speech (P3).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-CardAdd-01 | P1 | component | Front empty | Tap Save | Message "Add a front", nothing saved |
| LEARN-CardAdd-02 | P1 | component | Back is spaces | Tap Save | Message "Add a back" |
| LEARN-CardAdd-03 | P1 | component | Opened from Brain | Save | Router goes back to Brain, not Kids |
| LEARN-CardAdd-04 | P1 | component | Deep link, no history | Save | Router replaces with Cards |
| LEARN-CardAdd-05 | P1 | component | No decks | Save with text | Deck sheet opens, saving needs a deck name |
| LEARN-CardAdd-06 | P1 | unit | Deck "space" exists | Create "Space" | Rejected as duplicate |
| LEARN-CardAdd-07 | P1 | component | Typed front | Tap Cancel | Discard prompt appears |
| LEARN-CardAdd-08 | P1 | component | Typed nothing | Tap Cancel | Closes with no prompt |
| LEARN-CardAdd-09 | P1 | component | Save and add another | Tap it | Front and back clear, deck kept, front focused |
| LEARN-CardAdd-10 | P1 | component | Same front in same deck | Save | "You already have this one" shown |
| LEARN-CardAdd-11 | P1 | unit | Picture chosen | Save | Stored URI starts with documentDirectory and file exists |
| LEARN-CardAdd-12 | P1 | e2e (Maestro) | Photos permission denied | Tap Picture | "Photos are off for lokin" and Open settings button show |
| LEARN-CardAdd-13 | P1 | component | Edit mode id | Delete card | Card `deletedAt` set, undo toast shows, Undo clears it |
| LEARN-CardAdd-14 | P1 | component | 600 chars in front | Type | Capped at 500 |
| LEARN-CardAdd-15 | P1 | e2e (Playwright) | Web export | Create deck, add card, open Brain | The card is the hero |
| LEARN-CardAdd-16 | P1 | component | Read-aloud row | Render before P3 | Row absent |
| LEARN-CardAdd-17 | P3 | component | Speech available | Toggle on and save | Card `readAloud` true |
| LEARN-CardAdd-18 | P1 | component | Screen reader on | Focus Front | Label is "Front" |
| LEARN-CardAdd-20 | P1 | component | Nothing typed | Save | Buzz once, nothing saved, red "Add a front" and "Add a back", each clears when fixed |

### Words (`src/app/Words.tsx`)

- Purpose: Word drop. Today's new words, one at a time, with Save, Knew it and New to me, and a door to Memory check.
- Works today:
  - Daily drop built from the level, skipping saved, known and used words (`words/store.ts:58-66`).
  - Shows meaning, sound spelling, example (`Words.tsx:44-47`).
  - Save toggles bank (`words/store.ts:67-72`).
  - Memory check row shows due count (`Words.tsx:30,65`).
  - Exhausted state copy (`Words.tsx:55-58`).
- Fake or broken today:
  - "Hear it" is a haptic only (`Words.tsx:49-50`).
  - Position `i` lives in component state (`Words.tsx:20`).
  - Seed drop uses the artboard's three words already in the bank (`words/store.ts:29,53`).
  - Notification text is generic and schedules only on visit (`words/store.ts:90`, `Words.tsx:24`).
  - `cards` ping default off (`notify.ts:11`).
  - Knew it is irreversible (`words/store.ts:73`).
  - Drop is built when the screen opens, not at drop time. A `dropTime` change keeps today's drop.
  - "Knew it" on a saved word does nothing visible besides next (`Words.tsx:61`).
- Spec for real behaviour:
  1. Drop generation. At the first launch of a new local day, or on first open, create the day's drop with `perDay` words from the level, then other levels, never repeating saved, known or earlier-dropped words. Persist `WordDrop` for the day.
  2. Per-word state. Each drop word has `handled`: `null`, `knew`, `new`, or `saved`. The screen shows the first unhandled word. "Knew it" sets `knew` and adds to `known`. "New to me" sets `new` and saves it to the bank with interval 0 due today. "Save" saves without handling. Header right counter "n of m" counts handled.
  3. Done state. When all handled show the hero "That is today's drop" sub "Memory check has N words ready" or "Nothing due. Back tomorrow." plus a button "Review again" that resets the view only.
  4. Undo. After Knew it or New to me, a 5 second toast "Undo" restores the word.
  5. Exhausted list. When no fresh words remain for any level show the existing "You know every word in the list" card plus "Reset known words" (confirm).
  6. Hear it. Button speaks the word, then the meaning, using expo-speech in the device language `en`. Hidden before P3. If no engine, toast "No voice on this phone".
  7. Notification. On first open and whenever `perDay`, `dropTime` or the `cards` ping changes, reschedule one daily notification at `dropTime` titled "Word drop" with body `<first word>, <second word> and <third word>` (max 3 words, "and N more" after). Because local notification text is fixed at schedule time, schedule one-shot dated notifications for the next 7 days at each launch, each naming that day's words, generating those drops ahead (not shown until their day). Cancel by stored ids.
  8. Default for the ping. Turning on Word drop (first open of this screen) asks once: "Get a daily word ping?" with "Yes" and "Not now". "Yes" sets `cards` on and asks notification permission. Denied: show the Note "Pings are off in phone settings" with a button "Open settings".
  9. Quiet hours. A drop time inside quiet hours moves to the quiet end. Tell the user once.
  10. Day rollover. At midnight the screen shows the new drop without a restart.
  11. Time zone. `dropTime` is minutes after local midnight and follows the device zone. Reschedule on zone change.
  12. Accessibility. The word is a heading. "Hear it" is a labelled button. Counter is read as "Word 2 of 3". Buttons 44 high.
  13. Copy. Keep "Knew it" and "New to me" from the artboard.
- Data model:

```ts
type WordSave = Base & {
  word: string,
  interval: number,
  dueDay: string,
  source: 'drop' | 'search',
}
type WordKnown = Base & { word: string }
type WordDrop = Base & {
  day: string,
  words: { word: string, handled: null | 'knew' | 'new' | 'saved' }[],
}
type WordPrefs = Base & {   // one row, id 'prefs'
  level: 'Easy' | 'Medium' | 'Advanced',
  perDay: number,           // 1..5
  dropMinutes: number,      // after midnight
}
```

- Dependencies: `src/features/words/list.ts`, expo-notifications, expo-speech (P3), datetimepicker, `usePings`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Words-01 | P1 | unit | Fresh store | Open Words | Bank empty, known empty, level Medium |
| LEARN-Words-02 | P1 | unit | perDay 3, level Medium | `ensureDrop` | 3 unique words, none in bank or known |
| LEARN-Words-03 | P1 | unit | Only 1 fresh word | `ensureDrop` | 1 word, no crash |
| LEARN-Words-04 | P1 | component | 3 words | Tap New to me | Word saved with interval 0 due today and next word shows |
| LEARN-Words-05 | P1 | component | Word 1 handled | Unmount and remount | Word 2 shows |
| LEARN-Words-06 | P1 | component | Knew it tapped | Tap Undo | Word returns unhandled, not in known |
| LEARN-Words-07 | P1 | component | All handled | Render | "That is today's drop" shows |
| LEARN-Words-08 | P1 | component | No fresh words | Render | Exhausted card and Reset known words |
| LEARN-Words-09 | P1 | component | Reset known words | Confirm | Known list empty |
| LEARN-Words-10 | P1 | e2e (Maestro) | Ping on, drop 8:00 | Open app | 7 dated notifications scheduled, each with different word text |
| LEARN-Words-11 | P1 | unit | dropMinutes 23:00, quiet from 22:00 | Schedule | Fires at quiet end |
| LEARN-Words-12 | P1 | component | First visit | Render | Prompt "Get a daily word ping?" |
| LEARN-Words-13 | P1 | e2e (Maestro) | Permission denied | Answer Yes | Note and Open settings button show |
| LEARN-Words-14 | P1 | component | Day changes | AppState active | New drop shows, old drop kept in history |
| LEARN-Words-15 | P1 | component | Before P3 | Render | No "Hear it" button |
| LEARN-Words-16 | P3 | e2e (Maestro) | Voice installed | Tap Hear it | Speech starts |
| LEARN-Words-17 | P3 | component | No voice engine | Tap Hear it | Toast "No voice on this phone" |
| LEARN-Words-18 | P1 | unit | Word list | Scan examples | No example contains a person or city name from the old list |
| LEARN-Words-19 | P1 | component | Screen reader | Focus counter | "Word 2 of 3" |
| LEARN-Words-20 | P1 | unit | Zone change | Reschedule hook | Notifications re-created with new local times |

### WordCheck (`src/app/WordCheck.tsx`)

- Purpose: Memory check. Flip due saved words and grade Forgot, Kinda or Easy.
- Works today:
  - Queue of due words at open, oldest first (`WordCheck.tsx:18`).
  - Three grades with next-interval label (`WordCheck.tsx:43-49`).
  - Progress track (`WordCheck.tsx:36`).
  - Empty and done copy (`WordCheck.tsx:40`).
  - Grading updates interval (`words/store.ts:74-81`).
- Fake or broken today:
  - `due` is `startOfDay() + n*DAY` and breaks on DST days (`srs.ts:29`).
  - Forgot does not re-queue, so you see the word tomorrow and not again today.
  - No undo, no exit summary, no speech.
  - A word missing from `list.ts` after a list change shows "All done" wrongly: `lookup` returns undefined and the card is skipped (`WordCheck.tsx:23,39`).
  - `Track` shows `i / queue.length` and ends at 100% on the last grade with no celebration.
  - The Note under the cards explains intervals in prose that can drift from the code (`WordCheck.tsx:51`).
- Spec for real behaviour:
  1. Session queue. Words with `dueDay <= today`, oldest first, capped at 30 per session (configurable later). Remaining due words stay due.
  2. Flip then grade. Same three buttons and labels. Interval labels come from `nextInterval`.
  3. Forgot re-queues the word to the end of this session once. A word already re-queued stays for tomorrow.
  4. Undo toast after each grade for 5 seconds.
  5. Done summary. Card shows "N words checked" and a line "Easy N, Kinda N, Forgot N". Add "See you tomorrow" only when nothing else is due today. Next due day is read from the bank.
  6. Missing word safety. If `lookup` fails, skip the word and flag it in a debug log. Never show "All done" because of one bad entry.
  7. Empty: "No words due. Save some in Word drop." (keep). If the bank has words but none due: "Nothing due. Next one is tomorrow" (or "in N days").
  8. Intervals shown in the Note are generated from `nextInterval` constants.
  9. Hear it. A speaker button on the front speaks the word (P3).
  10. Accessibility. Card is a button with a hint. Grade buttons have labels such as "Forgot, tomorrow".
  11. Edge: a session left half done keeps graded words graded and the rest due.
  12. Edge: 100 due words shows "30 of 100" style total as "n of 30".
- Data model: `WordSave`, plus

```ts
type WordReview = Base & {
  word: string,
  day: string,
  grade: 'forgot' | 'kinda' | 'easy',
  intervalAfter: number,
}
```

- Dependencies: `useWords`, srs helpers, expo-speech (P3), stats (`wordsReviewedOn`).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-WordCheck-01 | P1 | unit | Interval 0 | Grade Easy | 7 |
| LEARN-WordCheck-02 | P1 | unit | Interval 7 | Grade Easy | 14 |
| LEARN-WordCheck-03 | P1 | unit | Interval 14 or more | Grade Easy | 30 |
| LEARN-WordCheck-04 | P1 | unit | Any interval | Grade Forgot | 1 |
| LEARN-WordCheck-05 | P1 | component | Forgot on word A with 2 words | Grade | Word A returns after word B once |
| LEARN-WordCheck-06 | P1 | component | Grade tapped | Tap Undo | Previous interval and queue position restored |
| LEARN-WordCheck-07 | P1 | component | 3 words done | Render | Summary "3 words checked" with grade counts |
| LEARN-WordCheck-08 | P1 | component | Bank has words, none due | Render | "Nothing due. Next one is tomorrow" |
| LEARN-WordCheck-09 | P1 | component | Bank empty | Render | "No words due. Save some in Word drop." |
| LEARN-WordCheck-10 | P1 | component | One unknown word in queue | Run session | Skipped, others still shown |
| LEARN-WordCheck-11 | P1 | component | 40 due words | Open | Counter reads "1 of 30" |
| LEARN-WordCheck-12 | P1 | unit | DST change day | Grade Kinda | `dueDay` is 3 calendar days ahead |
| LEARN-WordCheck-13 | P1 | component | Screen reader | Focus grade | "Forgot, tomorrow" |
| LEARN-WordCheck-14 | P1 | unit | Constants | Render Note | Text built from `nextInterval` values |
| LEARN-WordCheck-15 | P3 | e2e (Maestro) | Voice installed | Tap speaker | Word speaks |
| LEARN-WordCheck-16 | P1 | e2e (Playwright) | Web, 2 due words | Flip, Easy, Easy | Summary shows, Brain Word drop due count is 0 |

### Dictionary (`src/app/Dictionary.tsx`)

- Purpose: Word bank. Search the offline list, save words, see stats, and set level, words a day and drop time.
- Works today:
  - Offline search by prefix and contains (`list.ts` search, `Dictionary.tsx:26`).
  - Save toggle on results (`Dictionary.tsx:43-47`).
  - Real stats: saved, locked in, due now (`Dictionary.tsx:52-56`).
  - Level and words a day persist (`Dictionary.tsx:65-66`).
  - My words list with "See all" (`Dictionary.tsx:57-60`).
- Fake or broken today:
  - "Search any word" with 106 words (`Dictionary.tsx:34`).
  - "Drop time" opens a blank alarm (`Dictionary.tsx:67`).
  - Level and Words a day cycle on tap with no picker, and 5 wraps to 1 (`Dictionary.tsx:65-66`).
  - Level change does not tell you it applies tomorrow.
  - Saved word cannot be removed from My words (`Dictionary.tsx:59`).
  - Seeded 46 saved words (`words/store.ts:31-46`).
  - Note "The dictionary works offline." is true but sits under a promise of any word (`Dictionary.tsx:69`).
  - No empty-result path to a lookup, no add-your-own-word.
- Spec for real behaviour:
  1. Search box placeholder changes to "Search the word list" until online lookup ships (P3), then back to "Search any word".
  2. Results: prefix matches first, then word or meaning contains. Max 20. Tap Save toggles. Saved shows "Saved" and a tap removes with undo.
  3. No match: "No match in the offline list." plus, in P3 when online, a button "Look it up online". Result is cached in `WordCache` and can be saved. Offline: "Connect to look it up".
  4. My words rows show word, meaning, next due text ("New", "tomorrow", "3 days"). Each row has a remove action (swipe or menu) with undo.
  5. Stats card: saved, locked in (interval 14 or more), due now. From `stats.wordsSaved()`, `wordsLockedIn()`, `wordsDue()`.
  6. Settings group. "Level" opens a sheet with Easy, Medium, Advanced. "Words a day" opens a number picker 1 to 5 (no wrap). "Drop time" opens a time picker. Sub text under Level: "Applies from tomorrow".
  7. Changing Words a day or Drop time reschedules pings (see Words 7). Changing Words a day today keeps today's drop and extends it by the extra words if the number grew, and never removes handled words.
  8. Empty bank: Note "Search a word and save it. It joins your Memory check." (keep).
  9. Own words (P1 optional). "Add your own word" at the bottom of results when no match: asks word and meaning. Saved as a `WordSave` with `custom` meaning. Marked "Yours".
  10. Large bank. 5,000 saved words render in a virtualized list. "See all" opens the full list.
  11. Case and accents. Search ignores case and diacritics.
  12. Accessibility. Search field label "Search the word list". Results are buttons with "Save <word>" or "Remove <word>" labels. 44 pt rows.
- Data model: `WordSave`, `WordPrefs` from Words, plus

```ts
type WordCache = Base & {
  word: string,
  say?: string,
  kind?: string,
  mean: string,
  ex?: string,
  source: 'api' | 'custom',
}
```

- Dependencies: datetimepicker, `useWords`, `usePings`, network fetch to a free dictionary API (P3), AsyncStorage cache.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Dictionary-01 | P1 | component | Fresh install | Render | Stats read 0, 0, 0 and My words shows the empty Note |
| LEARN-Dictionary-02 | P1 | unit | Query "lac" | `search` | "Laconic" first |
| LEARN-Dictionary-03 | P1 | unit | Query "CAFE" with accent entry "café" | `search` | Match found |
| LEARN-Dictionary-04 | P1 | component | Result not saved | Tap | Becomes Saved and appears in My words |
| LEARN-Dictionary-05 | P1 | component | Saved word | Tap Saved | Removed, undo toast, Undo restores |
| LEARN-Dictionary-06 | P1 | component | Before P3 | Render | Placeholder reads "Search the word list" |
| LEARN-Dictionary-07 | P1 | component | Tap Drop time | Pick 9:30 am | `dropMinutes` 570 and no navigation away |
| LEARN-Dictionary-08 | P1 | component | Words a day 5 | Pick 1 | Value 1, no wrap logic |
| LEARN-Dictionary-09 | P1 | component | Change level | Pick Easy | Sub text "Applies from tomorrow", today's drop unchanged |
| LEARN-Dictionary-10 | P1 | unit | perDay grows 3 to 5 | Apply | Today's drop gains 2 words, handled words unchanged |
| LEARN-Dictionary-11 | P1 | e2e (Maestro) | Ping on | Change drop time | Old notifications cancelled, new ones scheduled |
| LEARN-Dictionary-12 | P1 | component | No match | Render | "No match in the offline list." |
| LEARN-Dictionary-13 | P1 | component | No match, add own | Enter word and meaning | Saved with "Yours" tag |
| LEARN-Dictionary-14 | P1 | component | 5,000 saved | See all | List virtualizes, first paint under 300 ms |
| LEARN-Dictionary-15 | P3 | component | Online, no match | Tap Look it up online | Result shows and is cached |
| LEARN-Dictionary-16 | P3 | component | Offline, no match | Render | "Connect to look it up" |
| LEARN-Dictionary-17 | P3 | unit | API returns 404 | Lookup | "No definition found", no crash |
| LEARN-Dictionary-18 | P1 | component | Screen reader | Focus result | "Save Laconic" |
| LEARN-Dictionary-19 | P1 | e2e (Playwright) | Web | Search, save, open Memory check | Word appears due today |

### Journal (`src/app/Journal.tsx`)

- Purpose: Journal. Write today's page with a question, a mood and an optional photo, and look back.
- Works today:
  - One page per local day keyed by day (`journal/store.ts:8,54`).
  - A rotating question by day of year (`journal/store.ts:26-30`).
  - Existing page loads into the form (`Journal.tsx:16-20`).
  - Yesterday and one-year-ago rows show when present (`Journal.tsx:36-38`).
  - Photo pick (`Journal.tsx:25-28`).
- Fake or broken today:
  - Seed diary of a stranger (`journal/store.ts:36-50`).
  - Default mood Good and empty text allowed (`Journal.tsx:19,31`).
  - Save navigates to Mood (`Journal.tsx:33`).
  - DST bug in yesterday and streak (`Journal.tsx:23`, `journal/store.ts:60-62`).
  - Leap day year-ago (`Journal.tsx:22`).
  - No auto-save. Leave the screen and typed text is lost (`Journal.tsx:18` state only).
  - No older pages, no delete, no edit of past days.
  - Photo is a cache URI (`Journal.tsx:27`).
  - Copy says nothing about privacy. SCOPE says private, text syncs encrypted, photos stay on the phone.
  - Stored in plain AsyncStorage (`persisted('journal')`), no lock beyond the app lock.
- Spec for real behaviour:
  1. Route param `day` (YYYY-MM-DD) opens any past day. No param opens today. Future days are not allowed. Header sub shows the long date.
  2. Auto-save. Text saves 800 ms after the last keystroke and on blur, unmount and background. The Save button stays ("Save") and gives haptic and a toast "Saved". It does not navigate.
  3. Mood has no default. The Seg shows nothing selected until tapped. A page may hold only a mood, only text, or both.
  4. Counting rule. A page counts for the Journal streak only if its trimmed text is non-empty. A mood-only page counts for Vibe check but not for the streak.
  5. Streak rule. Consecutive days with a counted page, ending today, or ending yesterday when today is still empty. Computed with `addDays` on day keys.
  6. Question. Picked by day of year from the list and stored on first save as `promptId`. Past pages keep their question. 31 Dec to 1 Jan rolls through without repeats within a week.
  7. Throwback group: "One year ago" (same month and day last year, 28 Feb for a 29 Feb), "Yesterday", "Last week" (7 days ago). Rows show the first 120 characters with an ellipsis. Tap opens that day. If none exist show Note "Your old pages show up here." Always show "Vibe check" and a new row "All pages" that lists pages newest first (50 per page).
  8. Delete. A trash icon on a saved page asks "Delete this page?" with "Delete" and "Cancel". Undo toast for 5 seconds.
  9. Photo. Pick with permission handling as in CardAdd 5. Copy into `documentDirectory/brain/journal/<day>.jpg`. Remove action. Caption under the photo area: "Photos stay on this phone". If the file is missing: placeholder "Photo missing".
  10. Privacy note, one line under the question: "Only you see this. Promise." In P2 add "Text syncs encrypted. Photos stay here." once sync exists.
  11. Edge: midnight rollover while the screen is open. The form keeps the date it opened with and a banner says "It is a new day. Open today's page" with a button.
  12. Edge: very long text (20,000 chars) stays smooth. The field scrolls. Hard cap 20,000 with message "That is a long page. Start a new one tomorrow."
  13. Edge: two quick saves. Last write wins per record (`updatedAt`).
  14. Edge: time zone change. The page belongs to the local day when it was started. Moving zones does not move it.
  15. Accessibility. Question is the field label. Mood Seg options are radio buttons with labels "Good", "Okay", "Low". Save is 44 high.
  16. Offline. Fully offline.
- Data model:

```ts
type Mood = 'Good' | 'Okay' | 'Low'
type JournalEntry = Base & {
  day: string,               // unique among non-deleted
  text: string,
  mood: Mood | null,
  promptId: number,
  photoUri?: string,
}
```

- Dependencies: expo-image-picker, expo-file-system, `src/lib/stats.ts`, datetimepicker not needed.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Journal-01 | P1 | unit | Fresh install | Load store | No entries |
| LEARN-Journal-02 | P1 | component | Today empty | Render | No mood selected |
| LEARN-Journal-03 | P1 | component | Type text, wait 1 s | Unmount | Entry saved with text |
| LEARN-Journal-04 | P1 | component | Tap Save | Tap | Toast "Saved", route unchanged |
| LEARN-Journal-05 | P1 | unit | Entry with spaces only and mood Good | `streak` | 0, but mood counts in Mood stats |
| LEARN-Journal-06 | P1 | unit | Pages on 3 consecutive days ending today | `streak` | 3 |
| LEARN-Journal-07 | P1 | unit | Pages on 3 days ending yesterday | `streak` | 3 |
| LEARN-Journal-08 | P1 | unit | Pages across a DST change | `streak` | Counts each calendar day once |
| LEARN-Journal-09 | P1 | unit | Today 2028-02-29, page on 2027-02-28 | Year-ago lookup | Returns 2027-02-28 page |
| LEARN-Journal-10 | P1 | component | Route `day=2026-12-01` | Render | Shows that page, header shows that date |
| LEARN-Journal-11 | P1 | component | Route with tomorrow | Render | Redirects to today |
| LEARN-Journal-12 | P1 | component | Saved page | Delete, confirm | `deletedAt` set, Undo restores |
| LEARN-Journal-13 | P1 | component | No old pages | Render | Note "Your old pages show up here." |
| LEARN-Journal-14 | P1 | unit | Page saved today | Check `promptId` | Equals prompt for that day and unchanged on later days |
| LEARN-Journal-15 | P1 | component | Past midnight with screen open | AppState active | Banner "It is a new day" shows |
| LEARN-Journal-16 | P1 | unit | Photo chosen | Save | URI in documentDirectory |
| LEARN-Journal-17 | P1 | component | Photo file deleted | Render | Placeholder "Photo missing" |
| LEARN-Journal-18 | P1 | component | 20,001 chars pasted | Type | Capped with message |
| LEARN-Journal-19 | P1 | e2e (Playwright) | Web | Write, reload | Text persists |
| LEARN-Journal-20 | P1 | e2e (Maestro) | Photos denied | Add photo | Settings prompt shows |
| LEARN-Journal-21 | P1 | component | Screen reader | Focus mood Seg | Options announced as radio with state |
| LEARN-Journal-22 | P2 | unit | Sync on | Save page | Text encrypted in payload, photoUri absent |

### Mood (`src/app/Mood.tsx`)

- Purpose: Vibe check. A month calendar of moods, counts, and a pattern line.
- Works today:
  - Month grid, Monday first (`Mood.tsx:25,30-33`).
  - Counts per mood (`Mood.tsx:28,55`).
  - Day cells have accessibility labels (`Mood.tsx:45`).
  - Gentle care Note (`Mood.tsx:57`).
- Fake or broken today:
  - Okay and Low share one style (`Mood.tsx:42`).
  - Insight is a "gym" word match (`Mood.tsx:13-14`).
  - Always the current month, no navigation to earlier months.
  - Care Note always shows, even for a great month (`Mood.tsx:57`).
  - Week start is hard-coded to Monday, ignoring locale.
  - Seed data feeds it (`journal/store.ts:36-50`).
  - Cells are about 42 pt wide, below 44, and are not interactive.
  - No way to set a mood without writing a page, though SCOPE says "daily mood, short note".
- Spec for real behaviour:
  1. Month navigation. Chevrons in the header previous and next. Next is disabled on the current month. Sub line shows month and year (year when not current).
  2. Cell styles. Good: lime fill, dark text. Okay: outlined ring, no fill. Low: dark ink fill with light text. A legend row under the calendar shows the three with labels. Today has a thin outline.
  3. Cells are buttons with 44 pt hit area via `hitSlop` and a larger gap. Tapping a day opens Journal with that day. Empty past days open an empty page. Future cells are disabled.
  4. Week start follows locale (`Intl.Locale.weekInfo`). Default Monday when unknown. The header letters follow.
  5. Stats row: good, okay, low counts for the month. Under it "Days with a page" `n of d`.
  6. Pattern line. Replace "On good days" with a computed correlation only when data allows. For each habit with at least 10 tracked days in the last 60 days, compare mood Good rate on days done vs not done. If the habit has at least 5 done days and 5 not-done days, and the gap is 20 percentage points or more, show: `On days you ${habit.name}, ${p}% of pages are Good`. Pick the largest gap. Else show: "Write a few more pages to see a pattern". Never claim cause.
  7. Care Note. Show "Low for two weeks? Talk to someone you trust or a doctor." only when 8 or more Low days exist in the last 14 days. Otherwise hide it. When shown, keep the exact artboard sentence.
  8. Quick mood. A row "How is today?" with the three moods sets today's mood without text, writing a mood-only entry. Shown on the current month when today has no mood.
  9. Empty month: calendar blank, stats 0 0 0, Note "Empty month. Pick a mood or write a page."
  10. Large data. Only the visible month is computed.
  11. Time zone and DST. Month cells come from `new Date(y, m, d)`. Day keys are local.
  12. Leap day. February in a leap year shows 29 cells.
  13. Accessibility. Each cell label is "12 December, Good". The calendar has `accessibilityRole="grid"` semantics through a labelled group. Legend is readable by a screen reader.
- Data model: reads `JournalEntry`. No new records.
- Dependencies: `useJournal`, `useHabits` log (read-only through `stats`), `Intl`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Mood-01 | P1 | component | Entries with each mood | Render | Three distinct cell styles |
| LEARN-Mood-02 | P1 | component | Legend | Render | Three labelled swatches |
| LEARN-Mood-03 | P1 | component | Current month | Render | Next chevron disabled |
| LEARN-Mood-04 | P1 | component | Tap previous | Tap | Shows previous month and its counts |
| LEARN-Mood-05 | P1 | unit | Feb 2028 | Build cells | 29 days |
| LEARN-Mood-06 | P1 | unit | Locale en-US | Week start | Sunday |
| LEARN-Mood-07 | P1 | component | Tap day 12 | Tap | Journal opens with `day` for the 12th |
| LEARN-Mood-08 | P1 | component | Future day | Render | Disabled |
| LEARN-Mood-09 | P1 | unit | Gym habit done on 6 Good days of 8 and on 1 of 8 non-done days | Pattern | Line names the habit with 75% |
| LEARN-Mood-10 | P1 | unit | Gap under 20 points | Pattern | Fallback line |
| LEARN-Mood-11 | P1 | unit | Fewer than 5 not-done days | Pattern | Fallback line |
| LEARN-Mood-12 | P1 | component | 7 Low days in last 14 | Render | Care Note hidden |
| LEARN-Mood-13 | P1 | component | 8 Low days in last 14 | Render | Care Note shown |
| LEARN-Mood-14 | P1 | component | Today has no mood | Tap Okay in quick row | Entry with mood Okay, text empty, streak unchanged |
| LEARN-Mood-15 | P1 | component | Empty month | Render | "Nothing logged yet." Note |
| LEARN-Mood-16 | P1 | component | Screen reader | Focus cell | "12 December, Good" |
| LEARN-Mood-17 | P1 | e2e (Playwright) | Web | Save a Low page, open Mood | Low count is 1 and the cell shows the Low style |

### Goals (`src/app/Goals.tsx`)

- Purpose: Big W's. Goals by area (Body, Soul, Me) with progress bars and a next step.
- Works today:
  - Groups by area and hides empty areas (`Goals.tsx:19-22`).
  - Linked books goal reads Reading (`Goals.tsx:13-14`).
  - Row opens edit (`Goals.tsx:32`).
  - Progress percent guards zero target (`Goals.tsx:30`).
  - Upsert reschedules a nudge (`goals/store.ts:51-64`).
- Fake or broken today:
  - Seed goals (`goals/store.ts:31-35`).
  - "Paath pooja, 60 days 42 of 60" is a typed number (`:33`).
  - Row tap opens edit, not progress. There is no quick "+1".
  - No completed state, no archive, no sort, no overdue marker.
  - First goal gets the tint color just by position (`Goals.tsx:15,31`).
  - Always shows "Pick one next step. Then go." even with no goals (`Goals.tsx:38`).
  - Deleting needs the edit screen and has no undo (`GoalAdd.tsx:89`).
- Spec for real behaviour:
  1. Empty state. Card: "No goals yet", sub "Pick one thing you actually want. Add the first step.", button "Add a goal" opens GoalAdd. The footer Note hides. Rows show a Skia gauge (`fx/GoalArc`, SVG on web) with ticks at 25, 50 and 75 percent and a dry caption from `goals/copy.ts`. The footer Note reads "One next step. Then go."
  2. Row content. Title, value (`done of target unit`), sub `Next: <step>` or `By <date>` when no step, 6 px bar. Color tint when on pace, ink when behind. Pace: `done/target >= elapsed/(due-start)` when a due date exists, else always on pace.
  3. Progress sources: `manual` (the user adds), `habit` (days done of the linked habit since the goal start, from the habits log), `books` (finished books this year). Habit and books progress are read-only and show a small label "From Pooja" or "From Reading era".
  4. Quick progress. A "+1" button (44 pt) on manual goals with unit ≠ "". Long press opens a number sheet. Each press writes a `GoalLog` row. Undo toast.
  5. Done state. When `done >= target` the row shows "Done" with a check and moves to a "Done" section at the bottom. A one-time Celebrate haptic. Done goals remain 90 days then archive.
  6. Overdue. A due date earlier than today with the goal not done shows "Overdue" in the sub.
  7. Section order: Body, Soul, Me, then Done. Within a section, overdue first, then by due date, then created.
  8. Header plus button opens GoalAdd. Row tap opens GoalAdd in edit mode.
  9. Notifications. Goals do not schedule anything here. GoalAdd owns nudges.
  10. Counts. `stats.goalsActive()` counts goals not done and not deleted. Brain reads it.
  11. Edge: target 0 is invalid. Edge: done greater than target clamps the bar at 100.
  12. Edge: 500 goals. List is virtualized.
  13. Accessibility. Row label: "Run 10 km, 5 of 10 km, 50 percent, next step: run 6 km Saturday". +1 button label "Add one to Run 10 km".
- Data model:

```ts
type Goal = Base & {
  name: string,
  area: 'Body' | 'Soul' | 'Me',
  unit: string,
  target: number,           // > 0
  progress:
    | { mode: 'manual' }
    | { mode: 'habit', habitId: string, since: string }
    | { mode: 'books' },
  startDay: string,
  dueDay: string | null,
  nextStep: string,
  nudge: { minutes: number, days: boolean[] } | null,   // Monday first
  completedAt: number | null,
}
type GoalLog = Base & { goalId: string, day: string, delta: number }
```

- Dependencies: `useGoals`, `useReading` (books), `useHabits` (read through stats), `src/lib/stats.ts`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Goals-01 | P1 | unit | Fresh install | Load | No goals |
| LEARN-Goals-02 | P1 | component | No goals | Render | "No goals yet" card and "Add a goal" button, no footer Note |
| LEARN-Goals-03 | P1 | component | Manual goal 5 of 10 | Tap +1 | 6 of 10, GoalLog row written |
| LEARN-Goals-04 | P1 | component | +1 tapped | Tap Undo | Back to 5 |
| LEARN-Goals-05 | P1 | component | Goal reaches target | Render | Moves to Done with a check |
| LEARN-Goals-06 | P1 | unit | Habit-linked, 12 done days since start | Compute | done 12 |
| LEARN-Goals-07 | P1 | unit | Books-linked, 4 finished this year | Compute | done 4 |
| LEARN-Goals-08 | P1 | component | Due yesterday, not done | Render | Sub shows "Overdue" |
| LEARN-Goals-09 | P1 | unit | Half the time elapsed, 20% done | Pace | Behind, ink color |
| LEARN-Goals-10 | P1 | unit | Done above target | Bar | Clamped to 100 |
| LEARN-Goals-11 | P1 | unit | Goals 2 active 1 done 1 deleted | `stats.goalsActive()` | 2 |
| LEARN-Goals-12 | P1 | component | Screen reader | Focus row | Full label with percent and next step |
| LEARN-Goals-13 | P1 | component | Habit progress | Render | Label "From Pooja", no +1 button |
| LEARN-Goals-14 | P1 | e2e (Playwright) | Web | Add goal, +1, reload | Progress persists |
| LEARN-Goals-15 | P1 | unit | Goal done 95 days ago | Sort | Archived, hidden |

### GoalAdd (`src/app/GoalAdd.tsx`)

- Purpose: Add or edit a Goal, Skill or Book. Doubles as edit (`?id=`) and takes `?seg=` from Reading.
- Works today:
  - Three kinds with different hint rows (`GoalAdd.tsx:14-22`).
  - Edit mode hides the kind selector (`:85`).
  - Upsert keeps notif id and replans the nudge (`goals/store.ts:51-64`).
  - Nudge schedule on `scheduleDaily` (`goals/store.ts:60`).
  - Book kind adds to Reading (`GoalAdd.tsx:44-46`).
- Fake or broken today:
  - Target parsed from the title (`GoalAdd.tsx:47`, `goals/store.ts:44-47`).
  - Skill saves as a Goal in area "Me" (`GoalAdd.tsx:49-53`) and Grow never sees it (`Grow.tsx:17`).
  - Free text for dates and nudge (`GoalAdd.tsx:19-21,75,78`). "Saturday, 7 am" fires daily (`goals/store.ts:38-41`).
  - Nudge uses the `streak` ping kind (`goals/store.ts:60`).
  - Pages default silently to 280 (`GoalAdd.tsx:45`).
  - Area cycles on tap (`GoalAdd.tsx:73`).
  - Remove has no confirm and no undo (`GoalAdd.tsx:89`).
  - No validation message, Save only buzzes (`GoalAdd.tsx:43`).
  - Placeholders carry the run, guitar and book samples (`GoalAdd.tsx:18-22`). Fine as hints but the Book hint says "280".
- Spec for real behaviour:
  1. Kinds. Goal, Skill, Book via the existing Seg. Add mode only. Edit mode hides it.
  2. Goal fields: name (required, 1 to 80), Area (sheet: Body, Soul, Me), Target (number > 0, decimals allowed up to 2) and Unit (free text, 12 chars, optional), Progress source (Manual, a habit from the habits list, or Books), By (date picker, optional, not before today in add mode), Next step (optional), Nudge me (optional, a time picker plus day chips Mon to Sun, default every day).
  3. Skill fields. Name, Target hours, Practice per week. Save writes to the Grow skill store through `grow.addSkill({name, targetHours, perWeek, nudge})` and not into Goals. Contract: Grow group exposes that action.
  4. Book fields. Title (required), Pages (required, 1 to 5,000, no silent default), Finish by (date picker, optional), Pages per day (derived and shown read-only when Finish by is set: `ceil(pagesLeft/daysLeft)`), Nudge me (time).
  5. Validation. Inline messages: "Add a name", "Target must be above 0", "Pages must be 1 to 5,000", "Pick a date from today". Save stays enabled and shows the first error and focuses the field.
  6. Nudge. A daily or weekly notification at the picked time on the picked days. Notification title is the goal name, body is `Next: <step>` or "Time to move on this". Uses the `goals` ping kind, quiet hours aware. Cancel and rebuild on every save. Delete cancels.
  7. Permission. First time a nudge is saved, ask notification permission. Denied: save the goal, show toast "Nudges are off in phone settings" with "Open settings".
  8. Habit progress picker lists current habits. If the habit is deleted later the goal falls back to manual and keeps the last count.
  9. Remove goal. Confirm sheet "Remove this goal?" with "Remove" and "Keep". Undo toast. Linked goals (books) may be removed too.
  10. Discard guard on Cancel when the form is dirty.
  11. Edit keeps history. Changing the target never rewrites `GoalLog`.
  12. Edge: due date in the past in edit mode is allowed and shows Overdue.
  13. Edge: unit with digits is trimmed to letters.
  14. Edge: very long name wraps on the card, never truncates.
  15. Locale. Target decimals accept comma or dot per locale.
  16. Accessibility. Each row has a label that includes the field name and the value. Pickers open from 44 pt rows.
- Data model: `Goal`, `GoalLog` from Goals. `Book` from Reading. Skill record is owned by Grow.
- Dependencies: datetimepicker, expo-notifications, `useGrow`, `useReading`, `useHabits`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-GoalAdd-01 | P1 | component | Name empty | Save | "Add a name" and field focused |
| LEARN-GoalAdd-02 | P1 | unit | Name "Learn guitar", target 20 hours | Save | Target 20 and unit "hours", not 1 |
| LEARN-GoalAdd-03 | P1 | unit | Name "Run 10 km", target 5 | Save | Target 5, title untouched |
| LEARN-GoalAdd-04 | P1 | component | Target 0 | Save | "Target must be above 0" |
| LEARN-GoalAdd-05 | P1 | component | Skill kind | Save | `grow.addSkill` called, Goals store unchanged |
| LEARN-GoalAdd-06 | P1 | component | Book kind, pages blank | Save | "Pages must be 1 to 5,000", no 280 default |
| LEARN-GoalAdd-07 | P1 | unit | Finish by in 10 days, 90 pages left | Compute | 9 pages a day |
| LEARN-GoalAdd-08 | P1 | e2e (Maestro) | Nudge Saturday 7:00 | Save | One weekly notification on Saturday only, kind `goal` |
| LEARN-GoalAdd-09 | P1 | e2e (Maestro) | Notification permission denied | Save with nudge | Goal saved, toast with Open settings |
| LEARN-GoalAdd-10 | P1 | unit | Edit goal with nudge | Remove nudge | Old notification ids cancelled |
| LEARN-GoalAdd-11 | P1 | component | Remove goal | Confirm | `deletedAt` set, notifications cancelled, Undo restores and reschedules |
| LEARN-GoalAdd-12 | P1 | component | Dirty form | Cancel | Discard prompt |
| LEARN-GoalAdd-13 | P1 | component | Habit-linked goal, habit deleted | Load | Falls back to manual with last count |
| LEARN-GoalAdd-14 | P1 | component | Add mode, past date | Pick | "Pick a date from today" |
| LEARN-GoalAdd-15 | P1 | unit | Locale de, "2,5" | Parse target | 2.5 |
| LEARN-GoalAdd-16 | P1 | component | Seg=Book param | Render | Book kind selected |
| LEARN-GoalAdd-17 | P1 | component | Goals ping off | Save with nudge | Goal saved, no notification, Note "Goal pings are off" |
| LEARN-GoalAdd-18 | P1 | component | Screen reader | Focus Target row | Label includes "Target" and the value |
| LEARN-GoalAdd-19 | P1 | component | No name, no target | Save | Buzz once, nothing saved, red "Add a name" and "Target must be above 0", each clears when fixed |

### Reading (`src/app/Reading.tsx`)

- Purpose: Reading era. Current book with page progress, Next up, and finished count against a yearly goal.
- Works today:
  - Page edit with clamp 0 to pages (`reading/store.ts:59-73`, `Reading.tsx:23-29`).
  - Finishing starts the first Next up book (`reading/store.ts:65-72`).
  - Daily nudge per book (`reading/store.ts:52-57`).
  - Year and last month counts are computed (`reading/store.ts:80-90`).
  - Page field is numeric only (`Reading.tsx:46`).
- Fake or broken today:
  - Seed titles "Book 1" to "Book 9" and 9 of 12 done (`reading/store.ts:33-43`).
  - "Finished" shows only last month's count (`Reading.tsx:67`).
  - Tap on Next up swaps books without asking (`Reading.tsx:63`).
  - Page can be set lower, and reaching the last page finishes the book with no confirm and no undo (`reading/store.ts:63-72`).
  - Yearly goal 12 is not editable (`reading/store.ts:47`).
  - Nudge uses the `streak` kind (`reading/store.ts:54`) and free text time via `clockOf`.
  - Add book routes through GoalAdd titled "Add to Brain" (`Reading.tsx:34`, `GoalAdd.tsx:83`).
  - No pages-per-day view, no history, no delete.
  - `finishedAt` uses `Date.now()` so a book finished at 00:30 after midnight reads wrong across zones only in sync, fine locally.
- Spec for real behaviour:
  1. A decorative spine shelf (`reading/Shelf.tsx`, widths from page count) sits above Next up with a line from `reading/spine.ts` `shelfLine`. Empty state: hero "Nothing on the shelf", sub "Add one book. Any book. Even the one you bought in 2022.", button "Add a book" goes to GoalAdd with `seg=Book`.
  2. Current book. Title, track, `Page p of n`, percent, and "Update page". Edit field accepts digits. Saving a page lower than the current page asks "Go back to page 40?" with "Yes" and "Cancel".
  3. Finish. Saving the last page asks "Mark as finished?" with "Finish" and "Not yet". Finish sets `finishedAt`, writes a `ReadLog`, starts the first Next up book, and shows a toast "Finished. Nice. Undo". Undo reverts status and `finishedAt`.
  4. Pace line under the track when `finishBy` exists: `${x} pages a day to finish by ${date}`. Behind pace shows "Behind by N pages".
  5. Next up. Tap opens a sheet: "Start this book" (confirm, current book moves to Next up with progress kept), "Remove". Long list scrolls.
  6. Finished section. Row "This year `n of goal`" and a list of finished books newest first with date. Row "Last month" stays. Tap a finished book opens a sheet: "Reopen" (sets status now) and "Remove".
  7. Yearly goal. Tap the header sub to edit the goal 1 to 365 with a number picker. Brain's goals list "Read N books" links to it (see Goals).
  8. Nudge. One daily notification per current book at the time chosen in GoalAdd, kind `reading`, body "Read a few pages". Cancel when the book finishes or is removed. Rebuild when the book changes.
  9. Edge: two books with the same title are allowed.
  10. Edge: year rollover. "This year" resets on 1 January local, finished books keep their year.
  11. Edge: pages edited down so `page > pages`. Clamp on save.
  12. Edge: very long title wraps. No truncation.
  13. Stats. `stats.pageNow()`, `stats.booksThisYear()`, `stats.booksLastMonth()`, `stats.pagesRead(range)` from `ReadLog`.
  14. Accessibility. Page field label "Current page". Update button label "Update page, currently 112 of 280".
- Data model:

```ts
type Book = Base & {
  title: string,
  pages: number,
  page: number,
  status: 'now' | 'next' | 'done',
  startedDay: string | null,
  finishedDay: string | null,
  finishByDay: string | null,
  nudge: { minutes: number } | null,
  note: string,
}
type ReadLog = Base & { bookId: string, day: string, fromPage: number, toPage: number }
type ReadingPrefs = Base & { yearGoal: number }   // one row, id 'prefs'
```

- Dependencies: `useReading`, `useGoals` (books link), datetimepicker, expo-notifications, stats.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Reading-01 | P1 | unit | Fresh install | Load | No books, yearGoal 12 |
| LEARN-Reading-02 | P1 | component | No books | Render | "Nothing on the shelf" and "Add a book" |
| LEARN-Reading-03 | P1 | component | Page 112 of 280 | Save 150 | Page 150, `ReadLog` 112 to 150 |
| LEARN-Reading-04 | P1 | component | Page 112 | Save 40 | Confirm "Go back to page 40?" |
| LEARN-Reading-05 | P1 | component | Save last page | Confirm Finish | Status done, next book starts, toast with Undo |
| LEARN-Reading-06 | P1 | component | Finished | Tap Undo | Book back to now at last page |
| LEARN-Reading-07 | P1 | component | Tap Next up book | Sheet Start this book | Confirm shown, current moves to Next up |
| LEARN-Reading-08 | P1 | unit | Finish by 10 days, 100 pages left | Pace | "10 pages a day" |
| LEARN-Reading-09 | P1 | unit | Books finished 2025-12-31 and 2026-01-01 | `booksThisYear` in 2026 | 1 |
| LEARN-Reading-10 | P1 | component | Yearly goal | Edit to 20 | Header reads "n of 20 books this year" |
| LEARN-Reading-11 | P1 | component | Finished list | Render | Newest first with dates |
| LEARN-Reading-12 | P1 | component | Reopen finished | Tap Reopen | Status now, old current moves to next |
| LEARN-Reading-13 | P1 | e2e (Maestro) | Nudge 9:30 pm | Finish book | Notification cancelled |
| LEARN-Reading-14 | P1 | component | Reading ping off | Save book with nudge | No notification scheduled |
| LEARN-Reading-15 | P1 | e2e (Playwright) | Web | Add book, update page, reload | Page persists |
| LEARN-Reading-16 | P1 | component | Screen reader | Focus Update | Label includes page numbers |
| LEARN-Reading-17 | P1 | unit | Shelf narrower than its spines | Scale spines | Everything fits on one row, nothing clipped at the right edge |
| LEARN-Reading-18 | P1 | unit | Sixty books | Scale spines | Never below 40 percent, the rest wraps to a new row |

### ScreenTime (`src/app/ScreenTime.tsx`)

- Purpose: Time per app today, a limit per app, and a total against yesterday.
- Works today:
  - Total, sorted list, bars (`ScreenTime.tsx:19-44`).
  - Limits persist and compare to usage (`screentime/store.ts:27-37`, `ScreenTime.tsx:45-57`).
  - `hm` and `limitLabel` format well (`screentime/store.ts:41-53`).
  - Honest file comment (`ScreenTime.tsx:9-12`, `screentime/store.ts:3-7`).
- Fake or broken today:
  - All usage numbers are a sample day (`screentime/store.ts:20-26`).
  - "Big W." shows against fictional data (`ScreenTime.tsx:22`).
  - Tapping a row silently cycles the limit (`ScreenTime.tsx:32,23`).
  - Limits are never enforced or announced.
  - Names are categories ("Video") and not real apps.
  - Brain row and recap quote the sample (`brain.tsx:67`, `recap/store.ts:20`).
  - No permission state, no web or iOS state, no history.
  - Header title is a duration, so the screen has no heading name for screen readers.
- Spec for real behaviour (P1 behaviour, then P3 in full below):
  1. P1. Replace sample data with the empty state "Screen time needs Android" on web and iOS, and "Screen time arrives with Usage Access" on Android until P3 ships. No numbers, no limits list. The Brain row trail reads "Soon". Remove the Report "screen time" tile. Keep stored limits but hide them.
  2. P3 state machine. `unsupported` (not Android), `needsAccess` (never granted), `granted`, `revoked` (was granted, now off), `loading`, `error`. Each state has its own screen content (see P3 spec below).
  3. P3 permission flow. Usage Access cannot be granted by a normal runtime prompt. The user switches it on by hand in system settings.
  4. P3 data source, Usage Access, in detail:
     - Native Expo module `lokin-usage` (Kotlin) using `UsageStatsManager` and `AppOpsManager`.
     - Manifest: `<uses-permission android:name="android.permission.PACKAGE_USAGE_STATS" tools:ignore="ProtectedPermissions"/>` and a `<queries>` block with a MAIN and LAUNCHER intent so app labels resolve on Android 11 and later. No `QUERY_ALL_PACKAGES`.
     - A config plugin writes both entries. Needs an EAS dev build or release APK. Expo Go cannot run it.
     - `hasAccess(): boolean` checks `AppOpsManager.OPSTR_GET_USAGE_STATS` for `Process.myUid()` and treats `MODE_ALLOWED` as granted, and `MODE_DEFAULT` with `checkCallingOrSelfPermission == GRANTED` as granted.
     - `openSettings()` fires `Settings.ACTION_USAGE_ACCESS_SETTINGS` with data `package:<id>` on Android 10 and later so the right row opens, and falls back to the plain action.
     - `readDays(fromDay, toDay): { day, pkg, label, category, ms }[]` uses `queryEvents`, pairs `ACTIVITY_RESUMED` and `ACTIVITY_PAUSED` events per package, clips each span at local midnight boundaries computed from `ZoneId.systemDefault()`, and sums per day and package. Spans that are still open at query time end at now. Do not use `INTERVAL_DAILY` aggregates because their buckets do not match local days on every vendor.
     - Exclude packages with a total under 1 minute per day, the system launcher, and `android`. Keep lokin itself.
     - `label` comes from `PackageManager.getApplicationLabel`. `category` from `ApplicationInfo.category` (API 26 and later), else "Other".
  5. P3 retention. Android keeps event history for only about a week. lokin copies finished days into its own store. Sync on app start, on foreground, and from an `expo-background-task` job every 12 hours as best effort. On each sync read from `lastSyncedDay` to today. A gap longer than the retention window leaves missing days, which show as "No data" and never as 0.
  6. P3 today view. Header title stays the total of today ("2h 40m") but a visually hidden heading "Screen time today" precedes it for screen readers. Sub line compares with yesterday up to the same clock time, not the whole day: "25 min less than yesterday so far. Big W.", "40 min more than yesterday so far.", "Same as yesterday so far.", "First day tracked.". Rounding by whole minutes.
  7. P3 list. Top 8 apps by today's time, then one row "Everything else" with the sum. Each row shows the real app label, the time (`hm`), and a bar scaled to the top app. Rows under 1 minute show "<1m". Refresh when the screen focuses, on foreground, and every 60 seconds while visible. At local midnight the screen rolls to the new day.
  8. P3 limits. Tapping a row opens a bottom sheet "Limit for <app>" with presets 15m, 30m, 1h, 1h 30m, 2h, "Custom" (minutes 5 to 720) and "No limit". Limits are keyed by package. The limits group shows each limited app with `left` or `over`. Under it a Note: "lokin tells you when you hit a limit. It does not block apps."
  9. P3 limit alerts. When a sync sees today's total for a limited app at or above its limit, post one notification per app per day, kind `screentime`, title "<App> hit its limit", body "<time> today." Quiet hours apply. Sync runs on foreground and in the 15 minute-minimum background task, so alerts can be late. Do not promise exact timing in copy.
  10. P3 needsAccess screen. Hero: title "Screen time needs Usage Access", sub "Android makes you switch it on by hand. Data stays on this phone." Three numbered rows: "Open settings", "Pick lokin in the list", "Switch Allow usage access on". Button "Open settings". On return (AppState active) recheck and move to `granted`.
  11. P3 revoked screen. Banner "Usage Access is off. Showing saved days." over the last stored day, a button "Turn it back on", and no new data.
  12. P3 unsupported screen. Web and iOS: "Screen time is Android only." No button.
  13. P3 error screen. Module throws: "Could not read usage. Try again." and a "Try again" button. Never show partial numbers as complete.
  14. P3 privacy. Per-app rows are never synced and never leave the phone (SCOPE). Only aggregate totals may enter a recap snapshot (see Open questions).
  15. P3 edge: time zone change. Past days keep their recorded day keys. Today's boundaries use the current zone.
  16. P3 edge: DST. A 23 or 25 hour day sums real spans, so the total is correct. Bars and totals use the span, not a 24 hour assumption.
  17. P3 edge: device clock set back. Ignore spans with end earlier than start.
  18. P3 edge: work profile or second user. Only this user's apps appear.
  19. P3 edge: a huge app list. The query clips and the list shows 9 rows.
  20. P3 edge: battery saver kills the background task. Foreground sync still catches up.
  21. P3 accessibility. Rows are buttons labelled "<app>, <time>. Set a limit". Bars are decorative. Sheet options are radio items. Bars never carry meaning alone since the time text sits beside them.
  22. P3 offline. Fully offline.
- Data model:

```ts
type AppUsageDay = Base & {
  day: string,
  pkg: string,
  label: string,
  category: string,
  ms: number,
  source: 'usage-access',
}
type AppLimit = Base & {
  pkg: string,
  minutes: number,          // 5..720
  lastAlertDay: string | null,
}
type UsageSync = Base & {   // one row, id 'sync'
  lastSyncedDay: string | null,
  access: 'unsupported' | 'needsAccess' | 'granted' | 'revoked',
  tz: string,
}
```

- Dependencies: P1 none. P3 Expo module `lokin-usage` (Kotlin, config plugin), `expo-background-task`, `expo-task-manager`, expo-notifications, `Intent` settings launch, the `screentime` ping kind (P4 formalizes it).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-ScreenTime-01 | P1 | unit | Fresh install | Load store | No usage rows |
| LEARN-ScreenTime-02 | P1 | component | Web | Render | "Screen time is Android only." and no numbers |
| LEARN-ScreenTime-03 | P1 | component | Android, module absent | Render | "Screen time is Android only." and no numbers |
| LEARN-ScreenTime-04 | P1 | component | No day read yet | Render Brain | Screen time trail reads "Set up" |
| LEARN-ScreenTime-05 | P1 | unit | Recap inputs | Build | No screen time metric present when no data |
| LEARN-ScreenTime-06 | P3 | unit | Spans cross midnight 23:30 to 00:30 | `readDays` logic | 30 min on each day |
| LEARN-ScreenTime-07 | P3 | unit | 25 hour DST day | Sum spans | Total equals real elapsed foreground time |
| LEARN-ScreenTime-08 | P1 | component | Web | Render | Lists what the phone shows (today, apps, limits) and says nothing is blocked or uploaded |
| LEARN-ScreenTime-08 | P3 | unit | Span end before start | Sum | Ignored |
| LEARN-ScreenTime-09 | P3 | unit | Sync after 10 day gap | Merge | Missing days stay absent, not 0 |
| LEARN-ScreenTime-10 | P3 | e2e (Maestro) | Fresh install, access off | Open screen | needsAccess screen and Open settings button |
| LEARN-ScreenTime-11 | P3 | e2e (Maestro) | `adb shell appops set <pkg> GET_USAGE_STATS allow` | Return to app | granted state, list shows real labels |
| LEARN-ScreenTime-12 | P3 | e2e (Maestro) | Access allowed then revoked via appops | Open screen | Banner "Usage Access is off. Showing saved days." |
| LEARN-ScreenTime-13 | P3 | component | 12 apps used | Render | 8 rows plus "Everything else" |
| LEARN-ScreenTime-14 | P3 | component | Yesterday 2h at this time, today 1h35 | Render | "25 min less than yesterday so far. Big W." |
| LEARN-ScreenTime-15 | P3 | component | No yesterday data | Render | "First day tracked." |
| LEARN-ScreenTime-16 | P3 | component | Tap row | Tap | Sheet with presets and Custom |
| LEARN-ScreenTime-17 | P3 | component | Custom 3 | Save | Rejected, range 5 to 720 |
| LEARN-ScreenTime-18 | P3 | e2e (Maestro) | Limit 15m, usage 20m | Foreground sync | One notification "<App> hit its limit" |
| LEARN-ScreenTime-19 | P3 | unit | Limit alert already sent today | Sync again | No second notification |
| LEARN-ScreenTime-20 | P3 | unit | Quiet hours 10 pm to 6 am, alert at 11 pm | Evaluate | Deferred to 6 am |
| LEARN-ScreenTime-21 | P3 | component | Limits group | Render | Note "lokin tells you when you hit a limit. It does not block apps." |
| LEARN-ScreenTime-22 | P3 | component | Module throws | Render | "Could not read usage. Try again." |
| LEARN-ScreenTime-23 | P3 | component | Screen reader | Focus row | "Video, 1h 2m. Set a limit" |
| LEARN-ScreenTime-24 | P3 | unit | Sync payload built (P2) | Serialize | No `AppUsageDay` rows included |
| LEARN-ScreenTime-25 | P3 | unit | Zone changes from IST to PST | Read yesterday | Stored day keys unchanged |
| LEARN-ScreenTime-26 | P3 | component | Local midnight passes | Tick | Screen shows the new day |
| LEARN-ScreenTime-30 | P1 | unit | Apps for a day | Summarize | Total, apps by time, kinds summed, shares |
| LEARN-ScreenTime-31 | P1 | unit | Today and yesterday totals | Compare | "25m less than yesterday. Big W.", "25m more", "About the same", "First day tracked." |
| LEARN-ScreenTime-32 | P1 | unit | A limit on a kind or an app | Status | "22m over" or "30m left" |
| LEARN-ScreenTime-33 | P1 | unit | Apps for a day | Rows built | One row per app per day |
| LEARN-ScreenTime-34 | P1 | component | Android, access off | Render, tap the button | Steps shown, Usage access settings open, nothing read |
| LEARN-ScreenTime-35 | P1 | component | Access on | Render | Total without lokin, line against yesterday, top app, today and yesterday stored |
| LEARN-ScreenTime-36 | P1 | component | Access on | Tap Kinds | Time by kind of app |
| LEARN-ScreenTime-37 | P1 | component | Video 1h 2m | Add a 60 minute Video limit | "2m over" and a red line |
| LEARN-ScreenTime-38 | P1 | component | Access off | Turn it on, come back | Numbers read again, Brain row shows the total |
| LEARN-ScreenTime-40 | P1 | unit | Video 82m, Games 0m, a 60m, a 30m and an app limit | `dueAlerts` | Only the over Video limit is due |
| LEARN-ScreenTime-41 | P1 | unit | Limit told today | `dueAlerts` today, then tomorrow | Quiet today, due again tomorrow |
| LEARN-ScreenTime-42 | P1 | unit | Usage exactly at the limit, and a removed limit | `dueAlerts` | Nothing due |
| LEARN-ScreenTime-43 | P1 | unit | Two limits | `markAlerted` one | Only that limit gets `lastAlertDay` |

### RecapPing (`src/app/RecapPing.tsx`)

- Purpose: The recap notification as a full screen. It doubles as the "missed recap" screen that opens once on the next launch.
- Works today:
  - Lock-screen look with date, big clock and a notification card (`RecapPing.tsx:30-47`).
  - Clock updates every 15 seconds (`RecapPing.tsx:25-28`).
  - Card opens Report (`RecapPing.tsx:36`).
  - Accessible label combines title and body (`RecapPing.tsx:36`).
- Fake or broken today:
  - It is a mock lock screen inside the app with the current time and a fixed ping text (`recap/store.ts:41`, `RecapPing.tsx:23`).
  - Nothing opens it. The real notification opens Report directly (`recap/schedule.ts:16`, `src/app/_layout.tsx:41-44`).
  - The text "Best week this month. 24 day streak." is not computed.
  - The missed-recap rule in SCOPE has no code.
  - No way out except tapping the card. No back control.
  - Date and clock ignore the time the recap actually dropped.
- Spec for real behaviour:
  1. Role. This screen is the missed-recap screen. It appears full screen on launch when the newest recap snapshot was never opened and its notification was missed (rules in Report, section "Missed recap launch"). It also opens in a dev-only "Preview" via Settings in debug builds.
  2. Content. Date line and big time show the `scheduledFor` of the snapshot (for example "Sunday, 6 December" and "8:00") in the user's locale, not the current time. The card text is the snapshot's ping title and body. Card label "lokin" and "now" becomes the weekday and time of the drop ("Sun 8:00 pm") when the drop was more than 1 hour ago, else "now".
  3. Action. "Open recap" opens Report on that snapshot and marks it seen. System back or swipe also dismisses the screen, goes to Main, and counts as "shown once". A screen reader user hears the screen as "Recap ready. Open recap".
  4. Once rule. The interstitial for a snapshot shows at most once (`interstitialShownAt`). A dismissal does not remove the "New" tag on Brain.
  5. No snapshot. Opening the route with no snapshot redirects to Report.
  6. Theme. Always dark like a lock screen, regardless of appearance.
  7. Accessibility. The card is one button. Time text is a header. The screen supports font scaling up to 200 percent without clipping the button.
  8. Edge: a thin snapshot ("quiet week") shows its own title and body and the same button.
  9. Edge: device locked. This screen never shows on the real lock screen. The OS notification does.
- Data model: reads `RecapSnapshot` (see Report).
- Dependencies: `useRecap`, Report, expo-router.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-RecapPing-01 | P1 | component | Snapshot scheduled Sunday 8:00 pm | Render | Date and clock show Sunday and 8:00, not now |
| LEARN-RecapPing-02 | P1 | component | Snapshot title and body | Render | Card shows exactly those strings |
| LEARN-RecapPing-03 | P1 | component | Drop 3 hours ago | Render | Card meta reads "Sun 8:00 pm" |
| LEARN-RecapPing-04 | P1 | component | Tap Open recap | Tap | Report opens on the snapshot and `seenAt` is set |
| LEARN-RecapPing-05 | P1 | component | System back | Press | Goes to Main and `interstitialShownAt` set, `seenAt` still null |
| LEARN-RecapPing-06 | P1 | component | No snapshot | Open route | Redirects to Report |
| LEARN-RecapPing-07 | P1 | component | Light appearance | Render | Screen stays dark |
| LEARN-RecapPing-08 | P1 | component | Thin snapshot | Render | Shows the quiet-week copy |
| LEARN-RecapPing-09 | P1 | component | Font scale 2.0 | Render | Open recap button fully visible |
| LEARN-RecapPing-10 | P1 | component | Screen reader | Focus | "Recap ready. Open recap" is announced |

### Report (`src/app/Report.tsx`)

- Purpose: The recap. A pep line, three key numbers, what to take care of, what to focus on next, with Plan it making a task and Copy for AI. Week and Month.
- Works today:
  - Week and Month Seg (`Report.tsx:48,81`).
  - Hero with 3 stats, Take care, Focus next (`Report.tsx:82-97`).
  - Copy for AI writes a prompt to the clipboard with a check state (`Report.tsx:63-67`, `recap/store.ts:51-63`).
  - Plan it opens the task editor prefilled (`Report.tsx:70-74`, `src/app/TodoEdit.tsx:23,27`).
  - Marking seen and scheduling on open (`Report.tsx:52-55`).
- Fake or broken today:
  - Content is the fixed `SEED` (`recap/store.ts:11-24`).
  - Wrong month, wrong dates, fixed names and numbers.
  - Planned is stored by title and before the task exists (`Report.tsx:71`, `recap/store.ts:46`).
  - One global `seen` flag (`recap/store.ts:30,45`).
  - Scheduling happens only on opening this screen and fixes 8 pm (`recap/schedule.ts:11-24`). A second scheduler lives in alarms (`alarms/schedule.ts:85-89`).
  - Month period has no 1st at 9 am control. Weekly time lives in an alarm but the monthly time is fixed (`alarms/schedule.ts:88`).
  - No missed-recap launch behaviour.
  - Copy for AI sends names without a notice.
  - Inbox seed disagrees (`inbox.ts:32`).
  - Close goes to Main, not back (`Report.tsx:78`).
  - No history. Past recaps are gone.

#### The computed recap, in full

This section is the contract for `src/features/recap/compute.ts`, `snapshot.ts`, `schedule.ts`, and `src/lib/stats.ts`.

**A. Periods and windows**

1. Week. Delivered on Sunday at `weeklyMin` (default 20:00). Window is the 7 local days ending on the delivery day, Monday to Sunday. Previous window is the 7 days before.
2. Month. Delivered on the 1st at `monthlyMin` (default 09:00). Window is the whole previous calendar month, 1st to last day. Previous window is the month before that.
3. The delivery day counts in full for data logged, but a habit counts as expected on the delivery day only if its scheduled time is at or before the delivery time. Rationale: at 8 pm, a 9 pm habit is not a miss yet.
4. Windows use day keys and `addDays`. A DST week still has 7 day keys.
5. A snapshot is frozen once created. Later edits to older days do not change it.

**B. Inputs**

`gatherRecapInput(period, endDay)` returns `{ cur: PeriodStats, prev: PeriodStats, now, names }` where `PeriodStats` is computed by `stats.periodStats(startDay, endDay)`. Each field is nullable. Null means "no data" and never means zero.

| Field | Source | Formula | Null when |
| --- | --- | --- | --- |
| `habitDone`, `habitExpected`, `habitRate` | habits `log`, `scheduledOn`, modes | Sum over days and habits scheduled and not paused. Rate is done over expected, whole percent | expected is 0 |
| `litDays` | habits `dayState` | Days in window with state `lit` | no habits |
| `mainStreak`, `bestStreakInWindow` | habits `mainStreak` | Streak at `endDay`, and the longest run inside the window | no habits |
| `perHabit[]` | habits | `{habitId, short, done, expected}` | none |
| `gymDays` | gym `log` | Distinct `Workout.date` in window | no gym plan |
| `sleepAvgMin`, `worstNight` | glow `body` | Mean of nights with `sleep > 0`, and the lowest night `{day, min}` | fewer than 3 nights |
| `stepsAvg` | glow `body` | Mean of days with steps | fewer than 3 days |
| `waterAvgMl`, `waterGoalMl` | water `history` (new) | Mean over days in window. Days without a tap count 0 only if at least 1 day in the window has a tap | no history |
| `eatOut` | glow `meals` | Count where `place` is "Eating out" | no meals logged |
| `calls[]` | squad people | For each person with `every`: overdue days at `endDay` = `-dueIn(p)`. Keep those at 1 or more | no people |
| `missedDoses[]` | medicine `taken`, `remind` | For each med with a reminder: days since `max(createdAt, startDay)` minus days with a logged dose | no med with a reminder |
| `expiring[]` | vault, medicine, car | Items with expiry on or before `endDay + 30`, with days left (negative when expired). Car part due state from `CarCheck` | none |
| `screenAvgMin` | screentime | Mean daily total over days with data | fewer than 3 days, or not granted |
| `pagesRead`, `booksDone` | reading | Sum of `ReadLog` pages, and books finished in window | no reading |
| `journalDays`, `moodCounts` | journal | Days with counted page, mood counts | no pages |
| `cardsReviewed`, `wordsReviewed` | cards, words | Review log counts | none |
| `goalsMoved[]` | goals | Goals with positive progress in window, with percent done and days to due | none |
| `tasksDone`, `tasksOverdue` | tasks | Done in window, and open past due at `endDay` | no tasks |
| `activeDays` | all | Days with any logged action (tick, meal, water, workout, page, review, task, goal log) | |

Where a source does not exist yet (`water.history`, `medicine.createdAt`, review logs, `ReadLog`), P1 adds it in that feature. Until then the field is null and the line that depends on it never appears.

**C. Thin recaps**

If `activeDays < 3` for a week or `< 8` for a month, the snapshot is `kind: 'thin'`. Report shows one hero card and no lists. Copy:
- Week hero big: "Quiet week", sub "Not much logged. Tick a few habits and next week fills in."
- Month hero big: "Quiet month", sub "Not much logged. Use lokin a bit each day and the wrap fills in."
- Notification title "Your week was quiet" (month: "Your month was quiet"), body "Tick a few habits and the next one fills in."

**D. Key numbers (hero tiles)**

Pick up to 3 tiles, first available in priority order.
- Week: `habitRate` as "91%" with label "habits", `sleepAvgMin` as "7h 5m" with "sleep", `waterAvgMl` as "2.1 L" with "water", `gymDays` as "4" with "gym days", `screenAvgMin` as "2h 40m" with "screen a day".
- Month: `habitRate` "87%" with "habits", sleep delta as "+40m" with `sleep vs <prev month short>` when both months have sleep, screen delta as "6h less" or "40m more" with "screen time" when both have it, `booksDone` with "books", `gymDays` with "gym days".
- If only one tile exists, show one. Never show a tile with a null value.
- Numbers use `Intl.NumberFormat` for the device locale ("2,1 L" in `de`). Duration uses `hm`. Unit words stay English.

**E. Headline (big and sub)**

Week `big`, first rule that matches:

| Order | Rule | Text |
| --- | --- | --- |
| 1 | `habitRate >= 85` and `litDays` is greater than the best of the last 3 week snapshots | "Best week this month." |
| 2 | `habitRate >= 85` | "Locked in this week." |
| 3 | `habitRate >= 60` | "Solid week. Room to push." |
| 4 | `habitRate >= 30` | "Rough week. It happens." |
| 5 | else | "Low week. Fresh start Monday." |
| 6 | `habitRate` null | "Here is your week." |

Month `big`, first rule that matches:

| Order | Rule | Text |
| --- | --- | --- |
| 1 | `showedUp` is days with at least 1 habit tick | `You showed up ${showedUp} of ${daysInMonth} days.` |
| 2 | no habits | "Here is your month." |

`sub` is the first 2 non-null pieces of this list, joined with a space:
1. `${mainStreak} day streak.` when `mainStreak >= 2`.
2. "Best streak yet." when `mainStreak` is at least the all-time best before the window (month only).
3. `Gym ${gymDays} ${gymDays === 1 ? 'time' : 'times'}.` when `gymDays > 0`.
4. `${booksDone} ${booksDone === 1 ? 'book' : 'books'} done.` when `booksDone > 0`.
5. `${pagesRead} pages read.` when `pagesRead >= 20`.
6. Fallback: `${litDays} of ${daysInWindow} days lit.`

Pluralization uses one helper `plural(n, one, many)`. Zero never reads "0 times". Pieces with zero are omitted.

**F. Take care (max 3 lines)**

Candidates are built, scored 0 to 100, sorted by score, then by the fixed order below. Take the top 3. A line needs `score >= 20`.

| Id | Trigger | Title | Sub | Score |
| --- | --- | --- | --- | --- |
| C1 Habit slipped | `expected >= 4` (week) or `>= 12` (month) and `missed/expected >= 0.30` | `${short} slipped` | `Missed ${missed} of ${expected} days` | `missRate * 100` |
| C2 Sleep dipped | Week: worst night under 6h, or avg down 30 min or more vs prev. Month: avg down 30 min or more | Week: `Sleep dipped ${weekday}`. Month: `Sleep dropped ${hm(delta)}` | Week: `${hm(worst)} on ${weekday}`. Month: `Average ${hm(avg)} a night` | `min(100, deficitMin/1.2)` where deficit is `420 - worst` (week) or `-delta` (month) |
| C3 Ate out more | `eatOut >= 3` and `eatOut > prev.eatOut` | `Ate out ${eatOut} times` | `Up from ${prev} last week` (month: `last month`) | `min(100, (eatOut - prev) * 25)` |
| C4 Call overdue | Person with overdue days 7 or more past `every` or `every` unknown and no contact in 21 days | `${first} is waiting` | `No call in ${n} days` | `min(100, n / every * 50)` |
| C5 Missed doses | `missed >= 2` for one med | `${med} missed ${n} times` | `Make it a full alarm` if reminder style is not Alarm, else `Move the reminder to a better time` | `min(100, n * 20)` |
| C6 Expiring | Item expired or `daysLeft <= 30` | `${name} ends soon` or `${name} expired` | `Expires ${date}` or `Expired ${n} days ago` | `100 - daysLeft * 2`, 100 when expired |
| C7 Water low | `waterAvg / goal < 0.7` | `Water ran low` | `${L(avg)} a day against ${L(goal)}` | `(1 - ratio) * 100` |
| C8 Screen up | `screenAvgMin - prev >= 30` | `Screen time crept up` | `${hm(delta)} more a day` | `min(100, delta / 2)` |
| C9 Rough pages | `moodCounts.Low >= 3` (week) or `>= 8` (month) | `Rough patch in your pages` | `${n} low days. Talk to someone you trust` | `n * 15` |

Tie order: C1, C6, C5, C4, C2, C3, C7, C8, C9. If no line passes, show one row: title "Nothing is on fire", sub "Keep the same energy". Titles and subs never truncate. Names are first names only.

**G. Focus next (max 3 lines)**

One focus line per take-care line, in the same order, then filled from momentum lines until there are 3. Each line has a stable `key` (`habit:<id>`, `call:<personId>`, `sleep`, ...) used for Plan it.

| From | Title | Sub |
| --- | --- | --- |
| C1 | `Show up for ${short}` | `You did ${done} of ${expected}. Aim for ${min(expected, done + 2)}` |
| C2 | `Lights out 30 min earlier` | `Phone charges outside the room` |
| C3 | `Cook ${max(1, round(eatOut / 2))} ${n === 1 ? 'dinner' : 'dinners'} at home` | `Plan them tonight` if delivered after 4 pm, else `Plan them today` |
| C4 | Week: `Call ${first} by ${weekday(delivery + 3)}`. Month: `Call ${first} every week` | `Takes 10 minutes` |
| C5 | `Fix the ${med} reminder` | `Pick a time you are always awake` |
| C6 | `Renew ${name}` | `${n} days left` or `Already expired` |
| C7 | `Finish a bottle by lunch` (bottle mode) or `A glass with every meal` (glass mode) | `Water is on your Glow tab` |
| C8 | `Cap ${topApp} at ${hm(limit)}` | `Set it in Screen time` |
| C9 | `Write one line a day` | `Journal takes a minute` |

Momentum fillers, in this order, only when data exists:
1. `Streak to ${nextMilestone(mainStreak)}` sub `${n} days to go`.
2. `Finish ${book.title}` sub `Page ${page} of ${pages}`.
3. Goal nearest its due day: `Move ${goal.name}` sub `${pct}% done, due ${date}`.
4. `Gym streak to ${next}` sub `${n} days to go` when a gym streak exists.
5. `Pick one tiny win` sub `Anything counts` as a last fallback, only when the list is still empty.

**H. Schedule**

This group owns the recap scheduler (README decision D18). It runs on the shared notify engine (`P1-FOUNDATIONS.md`, section F6), not on the alarms module.

1. One planner only, `src/features/recap/planner.ts`, registered with `registerPlanner('recap', ['recap', 'habits', 'gym', 'reading'], planRecap)`. Delete `recap/schedule.ts` `scheduleRecaps`, its call in Report, and the recap branch in `alarms/schedule.ts`. Migration v2 of the alarms store removes the seeded "Weekly recap" alarm and copies its `minutes` into `recap.weeklyMin`.
2. Times live in the recap store: `weeklyMin` (default 1200, Sunday) and `monthlyMin` (default 540, the 1st). The Alarms list keeps its "Weekly recap" row (artboard). The row reads the recap store and opens the `RecapTimes` sheet owned by this group, with two `TimeField`s. Weekday is fixed to Sunday. Day of month is fixed to the 1st.
3. Local notification text is fixed when scheduled. Repeating triggers cannot carry fresh text. So the planner returns two `once` requests, the next Sunday at `weeklyMin` and the next 1st at `monthlyMin`, with text from `buildRecapPing(period, now)`. Keys: `recap:week:<Day>` and `recap:month:<Day>`. No ids are stored.
4. The engine re-plans on its own triggers (launch, resume, store change, zone change, permission change, day rollover). A delivered snapshot changes the `recap` store, which re-plans with fresh text.
5. Ping text uses only in-app metrics (habit rate, streak, gym, books). Sleep, steps and screen time never enter the ping, because they can change without the app open.
6. Ping title: week "Your week just dropped", month "Your month just dropped". Body: `${big} ${sub1}. See what to fix and what to focus on.` for example "Best week this month. 24 day streak. See what to fix and what to focus on." Keep under 120 characters by dropping `sub1` first.
7. Request fields: `kind: 'recap'`, `to: 'Report'`, `params: { snapshotKey: '<period>:<endDay>' }`, `channel: 'digest'`, `quiet: 'respect'`, `exact: false`, `digest: false`.
8. Quiet hours apply (D13). If a chosen time falls inside quiet hours, the `RecapTimes` sheet shows the note "This lands in quiet hours, so it arrives at {quiet end}."
9. Time and date rules: the engine converts `Day` plus minutes to an instant with `atMin()` from `src/lib/time.ts`. In a DST gap it fires at the next valid instant. In an overlap it fires once. The 1st always exists. On zone change the engine re-plans.
10. Permission denied or ping off: no notification. Snapshots still generate at launch and the missed-recap rule still applies.
11. Reboot: the engine restores lost schedules on the next launch (PLATFORM-Notify-05).
12. Doze and exact alarms: the recap uses inexact delivery. It may arrive some minutes late. Do not promise to the minute in copy.

**I. Snapshot lifecycle**

1. `closePeriods(now)` runs once on launch after unlock and on every foreground. For each period it finds the latest `scheduledFor <= now` (weekly Sunday at `weeklyMin`, monthly the 1st at `monthlyMin`) that has no snapshot yet, and creates one with `computeRecap`. First run: ignore any `scheduledFor` before the account's `firstRunAt`.
2. Snapshots are immutable except `seenAt`, `interstitialShownAt`, `deliveredAt`, `plans`.
3. `deliveredAt`: set when the app receives the notification while running, or when `getPresentedNotificationsAsync` shows it in the tray at launch, else null. It is only used for the "Sun 8:00 pm" label in RecapPing.
4. `seenAt`: set when Report renders that snapshot. Opening a notification sets it and dismisses the tray notification.
5. Retention: keep 26 weekly and 12 monthly snapshots. Older ones are soft-deleted.
6. Inbox: creating a snapshot pushes one Inbox item `{kind:'recap', title, body, to:'Report'}` built from the same text as the ping. Replace the seeded item (`inbox.ts:32`).
7. Preview. When no snapshot exists for a tab, Report shows a hero "No recap yet" with sub `Your first one lands ${weekday} at ${time}` and a button "Preview this week so far" (month: "this month so far"). Preview computes on demand with the window ending today, is never stored, and its title reads "This week so far".

**J. Missed recap launch behaviour**

Show RecapPing full screen, once, when all hold:
1. App start is a cold launch, or a foreground after at least 30 minutes in the background.
2. The app is unlocked and Gate has finished.
3. The newest non-thin snapshot has `seenAt == null` and `interstitialShownAt == null`.
4. `now - scheduledFor >= 15 minutes`, so a notification that is still being delivered is not doubled.
5. The snapshot is younger than 8 days (week) or 32 days (month).
6. The launch was not caused by tapping a notification or a deep link.
7. Onboarding (First) is not showing.
If a week and a month are both missed, show only the newer snapshot. The other keeps "New". Set `interstitialShownAt` when the screen appears. A force-quit during the screen still counts as shown. Report is reachable at any time from Brain.

**K. Plan it**

Tapping Plan it creates a task directly: `tasks.addTodo({ title: line.t, project: 'Recap', due: addDays(endDay, period === 'Week' ? 6 : 27), priority: 'Medium' })`. The button turns to "Planned" and a toast reads "Added to Tasks. Undo". Undo deletes the task. Planned state is stored as `plans: { [lineKey]: todoId }` on the snapshot and clears if the task is deleted or done-and-removed. The same line next week is a different snapshot and starts as "Plan it".

**L. Copy for AI**

First use shows a sheet: "This copies your recap, including first names, to your clipboard. Nothing is sent." with "Copy" and "Copy without names". The choice is remembered with a setting in the sheet. Text is rebuilt from the snapshot, with names replaced by "a friend" when hidden.

**M. Locale, language and edge cases**

1. Dates: range text `30 Nov to 6 Dec`, same-month `1 to 30 November`, across years `28 Dec 2026 to 3 Jan 2027`. Month names come from `Intl.DateTimeFormat` in the device locale.
2. Currency never appears in the recap.
3. Leap day: February windows in leap years have 29 days. Per-day averages divide by tracked days.
4. Midnight rollover: the window is fixed at creation, so a recap created at 23:59 stays correct.
5. Huge data: computing a month over 10,000 log rows takes under 50 ms (single pass, indexed by day).
6. No names: calls omitted.
7. Two people with the same first name: add last initial.
8. Habit renamed or deleted after the snapshot: the snapshot keeps the text it was made with.
9. Long habit or person names wrap in the Lines component.
10. Missing optional stores (Health Connect not granted): those fields are null and lines vanish.
11. Determinism: same input produces the same snapshot. No randomness.

#### Report behaviour requirements

- Spec for real behaviour:
  1. Report reads the latest snapshot of the selected period. The Seg switches Week and Month. A route param `key` opens a specific snapshot.
  2. Header title is "The recap" for week and `${Month} wrap` for month (month name from the window). Sub is the range.
  3. Hero shows `big`, `sub`, and up to 3 tiles. Take care and Focus next render lines as today. Empty lists hide their section.
  4. Close goes back with history, fallback Main. Copy for AI is the right icon button.
  5. The screen marks the snapshot seen on first render, sets Brain "New" off, and dismisses its tray notification.
  6. Plan it, Copy for AI and the empty or thin states follow sections C, K, L and I7.
  7. History. A "Earlier" row group lists the previous snapshots of that period (up to 8), each opening its snapshot. Rows read `30 Nov to 6 Dec` and the headline.
  8. Loading. Snapshots load synchronously from the store. If `closePeriods` is still running show a skeleton hero.
  9. Error. If compute throws, show "Could not build your recap. Try again." with "Try again" and keep the last good snapshot.
  10. Offline. Fully offline.
  11. Accessibility. Section titles are headings. Each Plan it button has a label `Plan it: <title>` and 44 pt height (today 40 at `Report.tsx:31`). Hero tiles read as "91 percent, habits".
- Data model:

```ts
type RecapLine = { key: string, t: string, s: string }
type RecapTile = { n: string, t: string }
type RecapSnapshot = Base & {
  period: 'Week' | 'Month',
  kind: 'full' | 'thin',
  startDay: string,
  endDay: string,
  scheduledFor: number,
  deliveredAt: number | null,
  seenAt: number | null,
  interstitialShownAt: number | null,
  title: string,
  range: string,
  big: string,
  sub: string,
  tiles: RecapTile[],
  care: RecapLine[],
  focus: RecapLine[],
  ping: { title: string, body: string },
  plans: Record<string, string>,       // lineKey -> todoId
  inputs: Record<string, number | null>,   // numbers behind the text, for tests and AI copy
  names: string[],
  version: number,                      // compute rules version
}
type RecapPrefs = Base & {              // one row
  hideNamesInCopy: boolean,
  firstRunAt: number,
}
```

- Dependencies: stats layer, habits, gym, glow, water (history), squad, medicine, vault, car, tasks, journal, reading, goals, screentime, notify engine (`src/lib/notify`), inbox, expo-clipboard.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LEARN-Report-01 | P1 | unit | Week of habits 17 done of 20 expected | `habitRate` | 85 |
| LEARN-Report-02 | P1 | unit | Habit paused by Sick mode on 2 days | Expected count | Excludes paused days |
| LEARN-Report-03 | P1 | unit | Delivery Sunday 20:00, habit at 21:00 not done | Expected | Not counted for Sunday |
| LEARN-Report-04 | P1 | unit | Week window across DST change | Window | 7 day keys |
| LEARN-Report-05 | P1 | unit | Month delivered 1 Dec | Window | 1 to 30 Nov |
| LEARN-Report-06 | P1 | unit | Leap year Feb | Month window | 29 days |
| LEARN-Report-07 | P1 | unit | Two different weeks of data | `computeRecap` | Two different `big`, `tiles` or `care` outputs |
| LEARN-Report-08 | P1 | unit | Same input twice | `computeRecap` | Deep equal output |
| LEARN-Report-09 | P1 | unit | habitRate 91, litDays above last 3 weeks | Headline | "Best week this month." |
| LEARN-Report-10 | P1 | unit | habitRate 70 | Headline | "Solid week. Room to push." |
| LEARN-Report-11 | P1 | unit | habitRate null | Headline | "Here is your week." |
| LEARN-Report-12 | P1 | unit | mainStreak 24, gymDays 5 | Sub | "24 day streak. Gym 5 times." |
| LEARN-Report-13 | P1 | unit | gymDays 1 | Sub | "Gym 1 time." |
| LEARN-Report-14 | P1 | unit | gymDays 0, streak 1, no books | Sub | Falls to "`n` of 7 days lit." |
| LEARN-Report-15 | P1 | unit | Month 26 showed-up days of 30 | Big | "You showed up 26 of 30 days." |
| LEARN-Report-16 | P1 | unit | Sleep, water, habits all present | Tiles | habits, sleep, water in order, 3 tiles |
| LEARN-Report-17 | P1 | unit | Only habits present | Tiles | 1 tile |
| LEARN-Report-18 | P1 | unit | Locale de, water 2100 ml | Tile | "2,1 L" |
| LEARN-Report-19 | P1 | unit | Office habit missed 6 of 20 | C1 | Title "Office habit slipped", sub "Missed 6 of 20 days" |
| LEARN-Report-20 | P1 | unit | Habit expected 3, missed 3 | C1 | Not raised, below minimum expected |
| LEARN-Report-21 | P1 | unit | Worst night 5h 40m on Friday | C2 | "Sleep dipped Friday", "5h 40m on Friday" |
| LEARN-Report-22 | P1 | unit | Fewer than 3 sleep nights | C2 | No sleep line |
| LEARN-Report-23 | P1 | unit | eatOut 4, prev 2 | C3 | "Ate out 4 times", "Up from 2 last week" |
| LEARN-Report-24 | P1 | unit | eatOut 4, prev 5 | C3 | Not raised |
| LEARN-Report-25 | P1 | unit | Person overdue 21 days, every 14 | C4 | "Asha is waiting", "No call in 21 days" |
| LEARN-Report-26 | P1 | unit | Two people same first name | C4 | Last initial added |
| LEARN-Report-27 | P1 | unit | Med missed 4 times, style Notification | C5 | Sub "Make it a full alarm" |
| LEARN-Report-28 | P1 | unit | Car PUC expires in 16 days | C6 | "Car PUC ends soon", "Expires 26 December" |
| LEARN-Report-29 | P1 | unit | Item expired 3 days ago | C6 | "expired", "Expired 3 days ago", score 100 |
| LEARN-Report-60 | P1 | unit | Good week | Wins | Up to 3 lines, each carries its number, habits first |
| LEARN-Report-61 | P1 | unit | Rough week, no gym, no pages | Wins | Empty, nothing invented |
| LEARN-Report-62 | P1 | unit | Full recap | Compute | Carries wins, shown under "Went well" |
| LEARN-Report-30 | P1 | unit | Water avg 1.5 L, goal 2.5 L | C7 | "Water ran low", "1.5 L a day against 2.5 L" |
| LEARN-Report-31 | P1 | unit | Mood Low 8 of 30 days | C9 | "Rough patch in your pages" |
| LEARN-Report-32 | P1 | unit | 5 candidates | Selection | Top 3 by score, ties by fixed order |
| LEARN-Report-33 | P1 | unit | Zero candidates | Take care | Single row "Nothing is on fire" |
| LEARN-Report-34 | P1 | unit | C1, C3, C4 raised | Focus | One focus line each, in order |
| LEARN-Report-35 | P1 | unit | Only C1 raised, streak 5 | Focus | C1 line then streak milestone filler |
| LEARN-Report-36 | P1 | unit | Delivered at 8 pm, C3 raised | Focus sub | "Plan them tonight" |
| LEARN-Report-37 | P1 | unit | Week activeDays 2 | Snapshot | `kind: 'thin'` with quiet-week copy |
| LEARN-Report-38 | P1 | unit | Snapshot built | `ping` | Title "Your week just dropped", body under 120 chars |
| LEARN-Report-39 | P1 | unit | Ping inputs | Build | Uses no sleep, steps or screen value |
| LEARN-Report-40 | P1 | unit | `weeklyMin` 1200, clock Sunday 6 Dec 19:00 | `planRecap` | One `once` request `recap:week:2026-12-06` at 6 Dec 20:00 |
| LEARN-Report-41 | P1 | unit | `weeklyMin` 1200, clock Sunday 20:01 | `planRecap` | Request at next Sunday 20:00 |
| LEARN-Report-42 | P1 | unit | `monthlyMin` 540, clock 31 Dec 10:00 | `planRecap` | Request `recap:month:2027-01-01` at 1 Jan 9:00 |
| LEARN-Report-43 | P1 | unit | TZ `America/Los_Angeles`, `weeklyMin` 150, Sunday 2027-03-14 | Engine converts the request | Fires at 03:30 local the same day |
| LEARN-Report-44 | P1 | unit | Recap ping switched off | `reconcile()` | No `recap:` key remains in the ledger or the OS fake |
| LEARN-Report-45 | P1 | unit | Source tree | Grep for `scheduleRecaps` and for `recap` in `alarms/schedule.ts` | No match |
| LEARN-Report-46 | P1 | e2e (Maestro) | `weeklyMin` set 2 minutes ahead through `RecapTimes` (E2E build) | Wait 3 minutes | Exactly one recap notification shows |
| LEARN-Report-47 | P1 | e2e (Maestro) | Tap notification | Tap | Report opens on that snapshot, tray notification dismissed |
| LEARN-Report-48 | P1 | unit | Launch after Sunday 20:00, no snapshot | `closePeriods` | Snapshot created with `scheduledFor` Sunday 20:00 |
| LEARN-Report-49 | P1 | unit | Snapshot exists | `closePeriods` again | No duplicate |
| LEARN-Report-50 | P1 | unit | Account first run on Friday | `closePeriods` | No snapshot for the Sunday before |
| LEARN-Report-51 | P1 | unit | Data edited after snapshot | Reopen | Snapshot unchanged |
| LEARN-Report-52 | P1 | e2e (Maestro) | Notifications denied, miss Sunday | Cold launch Monday | RecapPing appears once |
| LEARN-Report-53 | P1 | unit | Unseen snapshot 10 minutes old | Launch | No interstitial |
| LEARN-Report-54 | P1 | unit | Unseen snapshot 9 days old (week) | Launch | No interstitial, Brain shows "New" |
| LEARN-Report-55 | P1 | unit | Interstitial already shown | Launch | Not shown again |
| LEARN-Report-56 | P1 | unit | Week and month both unseen | Launch | Newer one shown, other keeps "New" |
| LEARN-Report-57 | P1 | unit | Launch from notification tap | Launch | No interstitial |
| LEARN-Report-58 | P1 | unit | Foreground after 10 minutes | Resume | No interstitial |
| LEARN-Report-59 | P1 | unit | Thin snapshot unseen | Launch | No interstitial |
| LEARN-Report-60 | P1 | component | Tap Plan it | Tap | Todo created with project "Recap", button "Planned", toast with Undo |
| LEARN-Report-61 | P1 | component | Plan it then Undo | Tap Undo | Todo removed, button back to "Plan it" |
| LEARN-Report-62 | P1 | component | Same line next week | Open new snapshot | Button reads "Plan it" |
| LEARN-Report-63 | P1 | component | First Copy for AI | Tap | Names sheet shows |
| LEARN-Report-64 | P1 | component | Copy without names | Choose | Clipboard text has "a friend", no first name |
| LEARN-Report-65 | P1 | component | No snapshot | Render Week | "No recap yet" hero with next drop time and Preview button |
| LEARN-Report-66 | P1 | component | Preview tapped | Tap | Title "This week so far", nothing stored |
| LEARN-Report-67 | P1 | component | 3 weekly snapshots | Render | Earlier group lists the 2 older ones |
| LEARN-Report-68 | P1 | component | Opened | Render | `seenAt` set, Brain "New" hides |
| LEARN-Report-69 | P1 | component | Compute throws | Render | "Could not build your recap." and Try again |
| LEARN-Report-90 | P1 | unit | Steps, sleep in glow, water, check-in meals and drinks in their stores | gather | Reads them through stats (no store import): steps avg, sleep, meals healthy/okay/junk/skipped, drink nights, last party; check-in days count as active |
| LEARN-Report-91 | P1 | unit | No check-in answers, no steps | gather | `meals` and `steps` are null, never zeros |
| LEARN-Report-92 | P1 | unit | Habits 90% vs 78%, sleep 7h vs 6h 20m, water 2 L vs 2.4 L | compute | `moves` rows say "Up 12 points on last week", "Up 40m on last week", "Down 0.4 L on last week" with good/bad tone |
| LEARN-Report-93 | P1 | unit | Week still running (preview) | compute | Rates and averages are compared, gym counts are not |
| LEARN-Report-94 | P1 | unit | Nothing from last week | compute | Row says "Nothing from last week to compare", flat tone |
| LEARN-Report-95 | P1 | unit | 7 junk meals of 15 | compute | Care "Junk 7 of 15 meals", "Up from 4 last week", action opens CheckIn |
| LEARN-Report-96 | P1 | unit | 11 healthy of 14 | compute | Win "11 healthy meals", "Out of the 14 you logged" |
| LEARN-Report-97 | P1 | unit | Drinks on 3 nights, last party Saturday | compute | Care "Drinks on 3 nights", "Last party Saturday" |
| LEARN-Report-98 | P1 | unit | Steps 8,400 / 3,000 a day, 2 days of data | compute | Win at 7,000, care under 4,000, nothing under 3 days |
| LEARN-Report-99 | P1 | unit | Slipped habit, late call, low water, lows, sleep dip | compute | Action opens Streak, People, Water, Journal, Body |
| LEARN-Report-100 | P1 | unit | Nothing wrong, or a quiet week | compute | "Tick today's habits" or "Tick a habit", both open Streak |
| LEARN-Report-101 | P1 | component | Recap with moves and an action | Render, tap the action | "Versus last week", "Do this first", opens Streak |
| LEARN-Report-102 | P1 | component | Old stored recap with no moves or action | Render | Opens, no new sections |
| LEARN-Report-103 | P1 | unit | One day preview | rangeText | "14 Dec", never "14 Dec to 14 Dec" |
| LEARN-Report-70 | P1 | component | Inbox | Snapshot created | One Inbox recap item with matching text, seed item gone |
| LEARN-Report-71 | P1 | component | Plan it button | Measure | Height 44 or more |
| LEARN-Report-72 | P1 | component | Screen reader | Focus tile | "91 percent, habits" |
| LEARN-Report-73 | P1 | unit | 10,000 log rows | Compute month | Under 50 ms |
| LEARN-Report-74 | P1 | e2e (Playwright) | Web, tick habits over seeded days via demo | Open Report | Numbers equal habit data, differ after another tick |
| LEARN-Report-75 | P1 | unit | Year-crossing week | Range text | "28 Dec 2026 to 3 Jan 2027" |
| LEARN-Report-76 | P4 | e2e (Maestro) | Pending recap, `adb reboot` | Launch the app | `dumpsys alarm` lists the recap trigger |
| LEARN-Report-79 | P1 | unit | Alarms v1 store with the seeded "Weekly recap" alarm at 1230 | Alarms and recap migrations run | Alarm is gone and `recap.weeklyMin` is 1230 |
| LEARN-Report-80 | P1 | component | Alarms list | Tap "Weekly recap" | `RecapTimes` opens with two time fields, not AlarmEdit |
| LEARN-Report-81 | P1 | component | Quiet 22:00 to 06:00 | Set `weeklyMin` to 23:00 in `RecapTimes` | Note "This lands in quiet hours, so it arrives at 6 am." shows |
| LEARN-Report-77 | P2 | unit | Sync on | Serialize snapshot | Names and text encrypted, `inputs` included |
| LEARN-Report-78 | P3 | unit | Usage granted, 7 days data | Tiles | Screen tile appears, `screenAvgMin` set |

## Cross-feature contracts

Reads from other groups (selectors the stats layer must expose, or stores read directly until it exists):

| Need | Owner | Contract |
| --- | --- | --- |
| Habit rate, lit days, streaks, per-habit done and expected | Today and habits | `stats.habitsInRange(start, end)`, `habits/streak.ts` `mainStreak`, `scheduledOn`, `dayState` |
| Gym days | Glow gym | `stats.gymDays(start, end)` from `useGym.log` |
| Sleep, steps | Glow | `stats.sleepNights(start, end)` (`glow.sleepAvg`) from nights the user entered. P1 has no sample sleep outside demo. P3 adds Health Connect |
| Water per day | Glow water | New `useWater.history: Record<day, ml>`. Today water keeps only the current day (`water/store.ts:9-20`) |
| Eat-out count | Glow | `stats.mealsOut(start, end)` from `useGlow.meals` |
| Overdue calls | Squad | `stats.callsOverdue(day)` from `squad/logic.ts` `dueIn` |
| Missed doses, med expiry | Glow medicine | New `Med.createdAt` and per-day dose log. Today `taken` is timestamps only |
| Expiring documents, car parts due | Stash | `stats.expiring(day, 30)` from vault `isSoon` and car `CarCheck` status |
| Zen days, Manifest days, skill count | Manifest, Zen, Grow | `stats.zenDays()`, `stats.manifestDays()`, `stats.skillCount()` replace `brain.tsx:79-81` |
| Tasks done and overdue | Today and tasks | `stats.tasksDone(start, end)`, `stats.tasksOverdue(day)` |
| Quiet hours, notification permission, ping switches | Shared lib | `useSettings.quietFrom`, `quietTo`, `usePings.on[kind]` |
| Demo switch | Shared lib | `settings.demo` and each store's `seed()` |

Writes to other groups:

| Action | Target | Contract |
| --- | --- | --- |
| Plan it | Tasks | `tasks.addTodo({ title, project: 'Recap', due, priority })` and `removeTodo(id)` for Undo |
| Goal Skill kind | Grow | `grow.addSkill({ name, targetHours, perWeek, nudge })` |
| Recap schedule | Notify engine | `registerPlanner('recap', ...)` in `src/features/recap/planner.ts`. Alarms only shows a row that opens `RecapTimes` (D18) |
| Recap Inbox item | Inbox | `inbox.add({ key: 'recap:<period>:<endDay>', kind: 'recap', title, body, to: 'Report', params })` (F7) |
| Stats for others | Stats layer | `stats.journalStreak()`, `stats.goalsActive()`, `stats.pageNow()`, `stats.booksThisYear()`, `stats.wordsDue()`, `stats.cardsDue()`, `stats.screenToday()`, `stats.recapNew()` |
| Brief and Main | Today | May read `stats.cardsDue()` and `stats.wordsDue()`. Events: `recap:snapshot-created`, `journal:saved`, `book:finished` for P2 sync hooks |

Places today where a screen shows a number owned by another feature, to fix:
1. `brain.tsx:79-81` shows Zen, Manifest and Level up counts as literals.
2. `brain.tsx:65` counts goals itself and `Goals.tsx:13-14` reads Reading. Both move to `stats`.
3. `brain.tsx:67,82` sums screen time itself.
4. The recap shows habits, sleep, water and calls numbers it does not own (`recap/store.ts:13-23`) as text.
5. `inbox.ts:32` carries its own recap sentence that disagrees with Report.
6. `Report` quotes "Page 112 of 280" for a book (`recap/store.ts:22`), which Reading owns.
7. The Grow plus button routes into GoalAdd (`Grow.tsx:32`), so skill creation straddles two groups.
8. Kids opens `CardAdd` and `Cards` (`src/app/Kids.tsx:38,40`), and CardAdd returns to Kids (`CardAdd.tsx:48-49`). Kids is out of scope here, but CardAdd must use history back.
9. Pings screen row "Flash cards, Word drop at 8 am" (`Pings.tsx:19`) maps to the shared `cards` kind (`notify.ts:11`), which Words and Cards both use.

## Phase plan

### P1 Make it real

Each task fits in under a day. Tests listed are the ones it turns green.

1. Add `src/lib/time.ts`-style `addDays(key, n)` and `dayDiff` to `srs.ts` (interim). Move cards, words, journal and reading to day keys. Tests: Cards-08, Cards-09, WordCheck-12, Journal-08, Journal-09.
2. Empty and seed split for the 7 stores. Cards-01, Words-01, Journal-01, Goals-01, Reading-01, ScreenTime-01, Cards-16. Strip personal names from `words/list.ts`. Words-18.
3. Add base fields (`id`, `createdAt`, `updatedAt`, `deletedAt`) to every record, migrate old persisted rows (version 2 migration in `persisted`). Cards-17.
4. Add stats selectors for this group and swap every count in `brain.tsx`. Cards-10 to Cards-14, Cards-22.
5. Cards: three grades, session re-queue, undo, empty state, deck chips. Cards-02 to Cards-07, Cards-15, Cards-18 to Cards-20.
6. CardAdd: deck sheet, validation, history back, discard guard, duplicate guard, picture copy. CardAdd-01 to CardAdd-16, CardAdd-18.
7. Hide read-aloud and Hear it until P3. CardAdd-16, Words-15.
8. Words: persisted drop state, handled words, undo, exhausted state, known list reset. Words-02 to Words-09, Words-14.
9. Words and Dictionary: ping prompt, real time picker, number picker, dated notification scheduling, quiet hours. Words-10 to Words-13, Words-19, Words-20, Dictionary-07 to Dictionary-11.
10. Dictionary: honest copy, remove saved, own word, large list. Dictionary-01 to Dictionary-06, Dictionary-12 to Dictionary-14, Dictionary-18, Dictionary-19.
11. WordCheck: Forgot re-queue, undo, summary, bad-word skip, session cap, generated Note. WordCheck-01 to WordCheck-14, WordCheck-16.
12. Journal: auto-save, no default mood, counted-page rule, day param, delete with undo, throwback and all-pages list. Journal-02 to Journal-15, Journal-18, Journal-19, Journal-21.
13. Journal photos: copy to documents, missing placeholder, permission denial. Journal-16, Journal-17, Journal-20.
14. Mood: month navigation, three styles and legend, locale week start, tappable cells, quick mood, computed pattern, conditional care Note. Mood-01 to Mood-17.
15. Goals: progress modes, +1 with undo, done section, overdue, pace. Goals-02 to Goals-15.
16. GoalAdd: explicit target, kinds, date pickers, nudge day and time with `goal` kind, validation, confirm and undo, Skill to Grow. GoalAdd-01 to GoalAdd-18.
17. Reading: empty state, confirm moves, finish with undo, pace line, finished list, year goal edit, `ReadLog`. Reading-01 to Reading-16.
18. ScreenTime: honest unsupported and "arrives" states, hide sample, Brain "Soon", drop recap tile. ScreenTime-02 to ScreenTime-05.
19. Add feed fields in other features: `water.history`, `Med.createdAt` and dose log, `ReadLog` and review logs. Needed for Report-01 to Report-03.
20. Recap engine: `stats.periodStats`, windows, metrics, thin rule. Report-01 to Report-08, Report-37.
21. Recap text: headline, sub, tiles, locale. Report-09 to Report-18, Report-75.
22. Recap lines: take care and focus rules. Report-19 to Report-36.
23. Snapshots: store, `closePeriods`, retention, Inbox item. Report-48 to Report-51, Report-70.
24. One scheduler: remove `recap/schedule.ts`, DATE triggers with computed ping, refresh hooks, AlarmEdit monthly time. Report-38 to Report-47, Report-44.
25. Missed recap launch rule and RecapPing live content. Report-52 to Report-59, RecapPing-01 to RecapPing-10.
26. Report UI: snapshot reading, empty and preview, history, Plan it direct create with undo, Copy for AI sheet, error state, 44 pt targets. Report-60 to Report-69, Report-71 to Report-74.
27. Persist the Brain "New" tag per snapshot. Cards-14, Report-68.

### P2 Accounts and squad

1. Wire the 7 stores to per-record sync with the base fields. Sync tombstones from `deletedAt`.
2. Encrypt journal text, card text, word notes, goals and reading with the passphrase key. Photos stay local. Journal-22.
3. Exclude `AppUsageDay` and `AppLimit` app names from sync. ScreenTime-24.
4. Sync recap snapshots with encrypted text. Report-77. Decide the aggregate screen time question first (Open questions).
5. Conflict rule per record, last write wins. Prefs rows (`WordPrefs`, `ReadingPrefs`) merge by field.
6. Journal privacy line updates to "Text syncs encrypted. Photos stay here." Journal-22.
7. Second device: `closePeriods` must not create a duplicate snapshot when the other device already did. Key by `period:endDay`.

### P3 Phone data

1. expo-speech: wire Hear it in Words, WordCheck, Cards and the CardAdd toggle. Cards-21, CardAdd-17, Words-16, Words-17, WordCheck-15.
2. Online dictionary lookup with cache and offline message. Dictionary-15 to Dictionary-17, placeholder back to "Search any word".
3. Usage Access module `lokin-usage` with config plugin. ScreenTime-06 to ScreenTime-08.
4. Usage store, daily sync, background task, retention gap handling. ScreenTime-09, ScreenTime-25, ScreenTime-26.
5. Permission state machine and screens. ScreenTime-10 to ScreenTime-12, ScreenTime-22.
6. Today view, top 8 plus Everything else, yesterday comparison. ScreenTime-13 to ScreenTime-15, ScreenTime-23.
7. Limit sheet and alerts, `screentime` ping kind. ScreenTime-16 to ScreenTime-21.
8. Recap screen time tile and C8 line turn on. Report-78.
9. Recap reads real sleep and steps from Health Connect when the Glow group ships it. No change in this group's code, a re-run of Report-21 and Report-22 with real data.

### P4 Quality

1. Merge date helpers into `src/lib/time.ts`, and haptics and image helpers into `src/lib`. Delete the copies in `cards/srs.ts`.
2. Split ping kinds: `words`, `cards`, `goals`, `reading`, `screentime`, `recap`. Update Pings rows and defaults. Words and goals stop sharing `cards` and `streak`.
3. Unit tests for SRS, streak, recap compute, window math and snapshot lifecycle at 90 percent branch coverage.
4. Accessibility pass: 14 px minimum text (fix `parts.tsx:25,46`), focus order, font scale 200 percent for all 13 screens.
5. Performance: virtualize card and word lists, index by day, memoize month cells. Cards-20, Dictionary-14, Report-73.
6. Backup and restore includes the 7 stores and photo folder.
7. Error handling: global error boundary per screen, storage full, corrupt rows quarantined.
8. Reboot and Doze checks for recap and drop notifications on a real device. Report-76.
9. Exact alarm fallback message for Android 14 on recap times.

## Open questions

1. RecapPing role. Do you accept it as the missed-recap full screen with a back-to-dismiss and no new "Later" button? Or do you want a visible close control, which adds copy.
2. Plan it. Create the task at once with an Undo toast (spec), or keep opening the task editor first?
3. Dictionary source for P3. A free online API (needs network, licence check) or a larger bundled offline list (adds app size)?
4. Screen time. Show real app names (spec) or the artboard's categories (Video, Chat, Games)? Limits notify only. Is that acceptable, since Android cannot block apps without extra permissions?
5. May aggregate screen time (a daily average) enter synced recap snapshots, given SCOPE says the data stays on the phone?
6. Copy for states that have no artboard: needs access, revoked, empty shelf, no cards, no goals, quiet week, thin recap, names sheet. Approve the proposed words or send replacements.
7. Should a thin week still send a notification ("Your week was quiet") or stay silent?
8. Weekly recap day is fixed to Sunday and monthly to the 1st. Only the times change. Confirm.
9. Skills created from GoalAdd move to Grow. Confirm that Grow owns the skill record and GoalAdd only hosts the form.
10. Should Journal have its own lock, or does the app lock cover it?
