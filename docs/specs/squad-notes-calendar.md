# Squad, notes and calendar

Spec for the group `squad-notes-calendar`. Screens: People, Person, PersonAdd, Kids, Midnight, Map, Notes, NoteList, NoteEdit, NoteDraw, Calendar, EventAdd, Fast. Features: `src/features/squad`, `src/features/notes`, `src/features/calendar`. Written on 10 Dec 2026 against build `apk-141bb7b`.

Test IDs use the prefix `SQUAD` for `squad-notes-calendar`, then the screen name, then a number, for example `SQUAD-Map-07`. Phase names are fixed: P1 Make it real, P2 Accounts and squad, P3 Phone data, P4 Quality. Every line number below was read from the code on the review date.

## Summary

This group holds the social core (people, birthdays, keep in touch, the family map), the notes app, and the calendar with lunar fasts. The local logic is solid. Notes has folders, tags, checklists, tables, audio, sketches, a bin and search. Calendar has a month grid, repeats and a computed tithi. Squad has a working 12 am wish ping and a call-gap list.

The group still feels like a demo for four reasons. It ships a stranger's life as the user's data (five people, 28 notes, a Mumbai flight, Ekadashi). The map and sharing are drawings with no data behind them. Several buttons and tips promise features that do not exist (From contacts, Scan text, Export PDF, "Office habit rests", "Meal alerts pause"). Basic edits are missing (delete a person, edit or delete an event, delete or rename a folder).

P1 makes the group honest and complete on one phone. P2 makes squad real: invites, shared birthdays, "we spoke" and live location with time boxes and ghost mode. P3 adds contacts import, document and text scan, PDF export and the widget. P4 adds tests, performance, backup and ping kinds.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Test prefix is `SQUAD` (D2). `SNC` is retired.
- No store keeps notification ids. The squad planner returns `wish:<id>:eve|mid|am` requests and the engine schedules them (D11).
- Kinds: `wish`, `squad`, `calendar` (D12). Event reminders use `calendar` with per event switches and no Pings row (QUESTIONS Q-N4).
- The registry lives in `src/lib/registry.ts` (F1). Records follow `BaseRecord` with `deletedAt` (D4). The notes bin uses `binnedAt`.
- P2 crypto follows this spec's pair key design with `@noble/*` (D38).
- Kids move to their own `kids` store in Step 1.

## Absurd or funny today

Each item has what the user sees, why it is a problem, the fix and the phase.

1. **A stranger is your squad.** Sees Rohan Mehta, Asha, Nani, Kabir and Papa on day one, with Asha's anniversary, ideas, shoe size and "Bestie since college" (`src/features/squad/store.ts:61-67`). Why: the user opens someone else's phone. Fix: `empty()` first run, the seed moves behind the demo switch. Phase: P1.
2. **Real midnight pings for people who do not exist.** Opening the Squad tab schedules a yearly 12 am and 8 am notification for every seeded birthday (`src/app/squad.tsx:47-49`, `src/features/squad/logic.ts:120-146`). Why: a new user gets "It's Rohan's birthday" at midnight. Fix: schedule only for real people, and cancel all wish pings when demo is switched off. Phase: P1.
3. **A birthday that is always tomorrow.** The seed sets Rohan's birthday to the day after install so the hero reads like the design (`store.ts:58-62`). Why: fake precision that is wrong on every other day. Fix: demo seed keeps it, real mode has no hero until a real birthday is near. Phase: P1.
4. **Hero shows a birthday eight months away.** `nextBirthday` has no horizon, so the pink hero offers "Open WhatsApp" for a birthday in August (`logic.ts:70-74`, `squad.tsx:39`). Fix: hero only within 7 days, otherwise a quiet "Next birthday" row. Phase: P1.
5. **The wish sounds the same for Nani and your manager.** Four fixed templates, the first says "Dinner is on me this weekend" (`logic.ts:76-90`). Why: a promise made for the user, to everyone, in a casual voice. Fix: templates by relationship, no promise in the default, editable. Phase: P1.
6. **"Midnight in Dubai" fires at midnight in your city.** Person says "Midnight in {city}" (`src/app/Person.tsx:53`) and the code admits it fires on this phone's midnight (`logic.ts:118-119`). City is free text that does nothing. Fix: store an IANA time zone, compute the real instant. Phase: P1.
7. **Opening the Birthday row sets a birthday.** Tapping the row writes today's date into state and Save keeps it (`src/app/PersonAdd.tsx:51-55`). Why: a wrong birthday and a real midnight ping from a row the user only looked at. Same for Anniversary. Fix: empty until the user picks, Save disabled until picked. Phase: P1.
8. **Edit silently adds a 30 day call gap.** A person with no gap opens as "30 days" and Save writes 30 (`PersonAdd.tsx:43,64`). A new person is saved as "spoke just now" (`PersonAdd.tsx:72`). Why: Papa suddenly appears under "Don't ghost them", and a call that never happened is logged. Fix: "Never" is a choice, new people have no last-spoke. Phase: P1.
9. **No way to delete a person.** `remove` exists in the store and no screen calls it (`store.ts:78`). "This person was removed." can never show (`Person.tsx:22-27`). Why: a typo or an ex stays forever, and SCOPE promises account deletion. Fix: Delete on PersonAdd with confirm and undo. Phase: P1.
10. **"From contacts" is a lie.** The button only opens the phone field (`PersonAdd.tsx:90-91`). Fix: hide until P3, then use expo-contacts. Phase: P1 hide, P3 real.
11. **Indian sample text for every locale.** Placeholders "Rohan Mehta", "Dubai", "+91 98765 43210" (`PersonAdd.tsx:94,104,126`). A number typed without a country code builds a broken wa.me link (`logic.ts:99-102`). Fix: neutral placeholders and a country picker defaulting to the phone's region. Phase: P1.
12. **Birthday by tapping "next" up to eleven times.** Day and month steppers (`src/features/squad/parts.tsx:46-58`). No year, so no "turns 27" even though the inbox seed says it (`src/lib/inbox.ts:29`). 29 February forces 28 February with no choice (`logic.ts:47-51`) while SCOPE says the user picks. Fix: native date picker with optional year, a Feb 29 choice. Phase: P1.
13. **"Today" for someone 40 days overdue.** The row trail says "Today" for any overdue person (`logic.ts:32-36`, `squad.tsx:62`). Why: Asha last spoke 21 days ago with a 14 day gap and the list says "Today", the same as a person due now. Fix: show how late (needs owner approval, the artboard shows "Today"). Phase: P1.
14. **Keep in touch never pings.** Pings lists "Squad check-ins, When it is time to call" (`src/app/Pings.tsx:18`) and nothing in squad schedules one. The only user of the `squad` kind is the calendar (`src/features/calendar/remind.ts:8`). Why: the switch controls event reminders, not calls. Fix: schedule call-due pings, give the calendar its own kind. Phase: P1.
15. **"We spoke" cannot be undone and has no history.** One timestamp overwritten (`store.ts:79`), no undo, no "yesterday" (`Person.tsx:31-34`). Fix: a call log with undo toast. Phase: P1.
16. **Quick add guesses the wrong Asha.** First-name match only, unknown names become a note titled "Spoke to X" (`src/app/QuickAdd.tsx:41-43`). Fix: ask when two match, offer to add the person when none match. Phase: P1.
17. **Tapping a notification drops the person.** The wish ping carries `id` but the root listener only reads `to` (`src/app/_layout.tsx:41-45`, `logic.ts:131`). Midnight then falls back to the nearest birthday, wrong when two friends share a day. A cold start tap is not handled at all (no `getLastNotificationResponse`). Fix: pass params, handle cold start. Phase: P1.
18. **Lock screen says "It's Asha's birthday" on a random Tuesday.** Midnight with no id shows `nextBirthday` however far (`src/app/Midnight.tsx:37`). Fix: no person means the "No birthdays coming up." card. Phase: P1.
19. **A hand-drawn map, the same for every city.** The Map is a fixed SVG of roads and a park (`src/app/Map.tsx:97-104`). Dots sit at hardcoded spots keyed to seed ids `papa` and `asha`, and anyone else lands on one of three fixed spots (`Map.tsx:22-23,108`). Fix: a real map. Phase: P2.
20. **"You" never moves.** Your dot is pinned at a fixed spot and only its caption comes from GPS (`Map.tsx:66-84,106`). Fix: plot the real fix. Phase: P2.
21. **"Papa and Asha see you for 1 hour" is backwards.** The status lists people who share with you, not people you share with (`Map.tsx:53,92`). With nobody it reads "Nobody see you for 1 hour." Fix: audience is a real list, grammar fixed. Phase: P1 grammar, P2 real.
22. **Sharing is on before you ever pressed it.** New installs start with sharing on for an hour (`store.ts:71`), and `on` stays true in storage after it expires until the Map opens (`Map.tsx:54`). Squad says "2 sharing" from seed flags that nothing can change (`squad.tsx:40`, grep finds no setter for `sharing`). Fix: default off, count from real links. Phase: P1, P2.
23. **"Start sharing" shares with nobody and "Go ghost" stops nothing.** No background permission in `app.json:19-29`, no task, no server. Why: the privacy switch is a decoration. Fix: real sharing with time boxes (see Map). Phase: P2.
24. **Delete everything leaves notes and events.** The wipe resets squad, account, auth, pings and settings only (`src/app/Settings.tsx:28-36`). Notes, calendar and every other store keep their memory state and rewrite storage. Scheduled notifications stay. Fix: one `resetAll` over a store registry that also cancels notifications. Phase: P1.
25. **Kids is a stranger's child.** Mira, Space (4 cards, 12 stars) and Times tables (40 cards, 31 stars) are seed numbers that no store backs (`src/features/account/store.ts:29-35`, `src/app/Kids.tsx:38`). Adding a card never changes them. "Brush, homework, reading" is fixed text and the two toggles have no consumer (`Kids.tsx:31-32`). Only the first kid shows (`Kids.tsx:8`) and none can be added or removed. Fix: empty kids, real add, counts from the cards store. Phase: P1.
26. **28 notes of someone else's life.** "Mumbai trip", "Locked note: Bank locker number and nominee details", recipes, a podcast with Kabir, three items already in the bin (`src/features/notes/store.ts:71-118`). The locked sample asks for a real fingerprint. Fix: empty first run with a "Welcome" note at most. Phase: P1.
27. **"Shared 2" and no way to share.** Two seed notes have `shared: true` and no UI sets the flag (`store.ts:102,110`). Why: SCOPE promises shared notes with your squad. Fix: hide the row until P2, then real sharing. Phase: P1 hide, P2.
28. **"Scan document" and "Scan text" open the camera.** They insert a photo captioned "Scanned document" or "Text scan" (`src/app/NoteEdit.tsx:303-304`). Search then matches the caption (`src/features/notes/format.ts:105`) and the search box promises "scans" (`src/app/Notes.tsx:34`). Fix: remove both chips until ML Kit lands, rename the placeholder. Phase: P1 remove, P3 real.
29. **"Export PDF" shares Markdown.** It sends text titled `.pdf` (`NoteEdit.tsx:201-205`). On web it prints the whole editor with the toolbar (`NoteEdit.tsx:203`). Fix: hide until expo-print. Phase: P1 hide, P3 real.
30. **"Lock" is not encryption and says "Fingerprint".** Locked text sits in plain AsyncStorage. The label says "Fingerprint to open" on phones that use a PIN or face (`format.ts:64`, `NoteEdit.tsx:106`). A phone with no screen lock opens locked notes with no prompt and no warning (`src/features/notes/parts.tsx:66-73`). An unlocked note stays open until the app restarts (`parts.tsx:63`). Fix: honest copy, relock on background, warn when the phone has no lock, encrypt locked bodies in P2. Phase: P1, P2.
31. **Delete is "Delete" and gone without a word.** The chip is labelled Delete, moves to the bin, and returns to the list with no toast and no undo (`NoteEdit.tsx:211,340`). In the bin a tap restores at once, so you cannot read a binned note without restoring it (`src/app/NoteList.tsx:41`). `destroy` exists and no button calls it (`store.ts:178`). Fix: "Move to bin" with an undo toast, a read-only bin view, Delete forever and Empty bin. Phase: P1.
32. **Folders cannot be renamed, deleted or nested.** Only `addFolder` exists, colours cycle by count (`store.ts:180-184`). SCOPE lists subfolders and smart folders. Fix: rename, recolour, delete (notes go to No folder), one nesting level. Phase: P1.
33. **Attachments live in the cache folder.** Photos, files and recordings keep the picker or recorder cache uri (`NoteEdit.tsx:182,186,316`, `src/features/notes/recorder.tsx:31-32`). The OS can clear the cache and the note shows a dead file. Fix: copy into the document directory. Phase: P1.
34. **Back out of a new sketch and a "Sketch" note stays.** NoteDraw creates the note and titles it on mount (`src/app/NoteDraw.tsx:24-31`) and only NoteEdit deletes empty notes. Fix: create on first stroke. Phase: P1.
35. **One sketch per note, every stroke rewrites all notes.** `note.sketch` is a single array inside the notes blob (`store.ts:32`), and each stroke calls `update` which persists the whole notes array (`NoteDraw.tsx:41`). A long sketch makes every keystroke elsewhere slower. The eraser paints white strokes that stay in the data (`src/features/notes/sketch.tsx:14-19`). Search for "sketch" finds every drawing (`format.ts:107`). Fix: sketch as a block, stroke store per note, real erase, no fake search token. Phase: P1, P4.
36. **Calendar events cannot be edited or deleted.** Event rows have no press (`src/app/Calendar.tsx:50-52`) and EventAdd has no `id` mode. Reminders created with an event are never cancelled (nothing calls `cancelAll` for events). Fix: event detail edit, delete with scope for repeats, cancel pings. Phase: P1.
37. **A blank title saves as "Movie with Kabir".** `title.trim() || PLACEHOLDER[kind]` (`src/app/EventAdd.tsx:103`). Fix: require a title. Phase: P1.
38. **A repeating reminder rings once.** Weekly, monthly and yearly events get one DATE ping on the first day (`EventAdd.tsx:116`, `remind.ts:17-24`). "Every day" gets a DAILY ping that starts tomorrow even if the event starts in March. Fix: schedule the next occurrences and re-arm on open. Phase: P1.
39. **Four tips that lie.** "Flights also add a packing list and an airport cab reminder" (`EventAdd.tsx:20`) does neither. "Plans show on Today when the day comes" shows one next event only (`src/features/today/next.ts:13-30`). "The office habit rests that day" and "Meal alerts pause that day" have no code behind them (no habit, meal or water module reads the calendar, `Fast.tsx:77` is a fixed word). "Ticket in your vault" shows for a flight with no ticket (`Calendar.tsx:16`) and the Attach row never changes (`EventAdd.tsx:160`). Fix: build the link or remove the line. Phase: P1.
40. **Month navigation is swipe only and the grid is dead.** No arrows, no day tap, no way to add on a day (`Calendar.tsx:39-42,85`, `src/features/calendar/parts.tsx:69-73`). Past events vanish from the list while their dots stay (`Calendar.tsx:76-80`). Fix: arrows, tap a day for its list, add on a day. Phase: P1.
41. **A time stepper, not a clock.** Time is minus 1 h, minus 15 min, plus 15, plus 1 h buttons (`EventAdd.tsx:123,148-151`). Fix: native time picker. Phase: P1.
42. **US calendar for everyone.** Monday first is hardcoded (`calendar/parts.tsx:8,39`), time is always 12 hour with am and pm (`calendar/dates.ts:45-51`), month names are English. Fix: read the locale and the phone's 24 hour setting. Phase: P1.
43. **Ekadashi is the default for everyone.** Seeded fast rules (`calendar/store.ts:136-138`), "Ekadashi" as the Fast placeholder and default (`EventAdd.tsx:25,37,86`), a seeded "Vitamin D after dinner" medicine (`store.ts:155`) that is not in the medicine cabinet. Fix: fasts are opt in during Setup, medicine comes from the medicine store. Phase: P1.
44. **Sunrise is always 6:00 am.** The tithi is read at 6:00 local for every city (`calendar/lunar.ts:49-57`). A user in London and one in Mumbai get one rule. The Confirm button then dumps you on Today instead of back to the calendar (`Fast.tsx:42`). Fix: location aware sunrise (P3 with city coordinates), Confirm returns to Calendar. Phase: P1 nav, P3 sunrise.
45. **"Remind me" on Fast is a hidden toggle.** A plain row flips between "The evening before" and "None" on tap (`Fast.tsx:76`). Meal reminders say "Paused" always (`Fast.tsx:77`). Fix: real switch, copy tied to real behaviour. Phase: P1.
46. **Wish and call pings never reach Inbox.** The scope says every ping lands in Inbox. Squad schedules local notifications only and never calls the inbox store (grep finds no `useInbox` in `features/squad`). Fix: push an inbox item on delivery. Phase: P1.
47. **"Saved just now." is a guess.** The label ages from an in memory time and is shown before the AsyncStorage write finishes (`format.ts:35-40`). Fix: flip to saved after the write resolves, show "Not saved" on failure. Phase: P4.
48. **Link a note searches locked bodies.** The picker uses `haystack` and limits to 8 results (`NoteEdit.tsx:83`, `format.ts:98-109`). A locked note's body can match a query and reveal its title. Fix: match locked notes by title only, as `matches` already does. Phase: P1.
49. **Smart folders and sort are fixed.** "Newest first" is hardcoded (`NoteList.tsx:55`). SCOPE asks for sort. Fix: sort menu with Edited, Created, Title. Phase: P1.
50. **"Turn a note into a task or goal" is missing.** SCOPE Level 1 lists it and no chip exists (`NoteEdit.tsx:329-343`). Fix: add "Make a task". Phase: P1.

51. **Copy for AI doubles every bullet.** Lists store literal "• " and "1. " characters in the text (`src/features/notes/editor.tsx:33-37,87-90`), then Markdown export prefixes "- " or "1. " again (`src/features/notes/format.ts:79-80`). The pasted prompt reads "- • Milk" and "1. 1. Milk". Fix: store list kind on the block, render markers, export once. Phase: P1.
52. **Bold bolds the whole block.** Marks live on a block and Enter keeps typing in the same block, so one bold word turns a whole page bold (`editor.tsx:49-65,84-92`). SCOPE lists Apple Notes parity. Fix: Enter starts a new block so each paragraph has its own style, inline spans decided in Open questions. Phase: P1.
53. **Checklists cannot be reordered.** SCOPE promises tick, reorder and move done items down. There is no drag and no move done down. "Untick all" hides behind a long press on the checklist button (`NoteEdit.tsx:268`). Fix: drag handle, a sheet chip. Phase: P1.
54. **Gallery tiles cut long titles.** Tiles are 138 high with hidden overflow (`src/features/notes/parts.tsx:75-83`), against "nothing truncates names". Fix: minimum height, grow with text. Phase: P1.
55. **Fast reminders re-arm only when you open Calendar.** The sync runs from the Calendar screen effect (`Calendar.tsx:35-37`) and keeps one ping for the next fast (`src/features/calendar/sync.ts:11-26`). Skip Calendar for a month and the next fast has no reminder. Fix: re-arm from app start and after a ping fires, schedule the next three. Phase: P1.
56. **One computed fast needs Confirm and the other does not.** Seed Ekadashi needs it, seed Purnima does not (`calendar/store.ts:137-138`), though both are computed and SCOPE says the user confirms every calculated date. EventAdd sets it by basis (`EventAdd.tsx:111`). Fix: one rule, every computed date needs a confirm, owner to confirm the artboard (Calendar shows Purnima with no Confirm). Phase: P1.
57. **"Last 7 days" is off by an hour twice a year.** Day buckets subtract `n * 86400000` ms from midnight (`format.ts:20,29-30`), which lands on the wrong day across a DST change. Fix: calendar day arithmetic. Phase: P1.
58. **A fast can be missed entirely.** Tithi is sampled once per day at 6:00 am (`calendar/store.ts:70-73`). A tithi that starts after one sunrise and ends before the next is never seen. Fix: sample twice a day and assign a short tithi to the day it begins. Phase: P1.
59. **"Every month" skips short months and "Every year" loses 29 February.** The test is `d === start.getDate()` (`calendar/store.ts:122-123`). A monthly event on the 31st does not appear in April. Fix: clamp to the last day of the month. Phase: P1.
60. **Quick add files an idea into a folder that may not exist.** It writes folder `ideas` by name (`src/app/QuickAdd.tsx:49`) and the seed is the only place the folder is created (`notes/store.ts:152`). In an empty first run the idea has an unknown folder. The note title is also the whole sentence, repeated in the body (`QuickAdd.tsx:30-34`). Fix: Ideas is a system folder that always exists, the title comes from the first line. Phase: P1.

## Screens

Shared record header used by every type in this group:

```ts
type Meta = { id: string, createdAt: number, updatedAt: number, deletedAt: number | null }
```

All times are epoch milliseconds in UTC. Dates without a time are `YYYY-MM-DD` strings in a stated zone. `deletedAt` is a tombstone for sync, UI deletes set it, a purge job removes tombstones after 30 days.

### People (`src/app/squad.tsx`)

- Purpose: Squad tab root. Shows the next birthday with a ready wish, a link to the map, and who is due a call.

**Works today**
- Birthday hero with an editable message, Open WhatsApp and Rewrite (`squad.tsx:13-35`). Edits persist on every key and reschedule on blur (`squad.tsx:27`).
- "Don't ghost them" sorted by due date, rows open Person (`squad.tsx:41-66`).
- 29 February falls on 28 February in non leap years (`src/features/squad/logic.ts:47-51`).
- WhatsApp app link with a wa.me fallback (`logic.ts:98-109`).
- Add button in the header (`squad.tsx:52`). Long names wrap (`Group` rows, no truncation).

**Fake or broken today**
- Seeded people and a birthday forced to tomorrow (`src/features/squad/store.ts:58-67`).
- Hero ignores distance in time (`logic.ts:70-74`) and shows only one person when two share a day.
- "2 sharing" counts seed flags with no setter (`squad.tsx:40,54`).
- Overdue and due today both read "Today" (`logic.ts:32-36`).
- Only people with a gap appear, so a new user with no gaps sees an empty screen below the map row, with no empty state (`squad.tsx:55-66`).
- Wish pings are scheduled on first open of this tab (`squad.tsx:47-49`), not when the person is saved, and `!p.notifIds` skips anyone whose ping failed once.
- No 9:00 pm draft ping, SCOPE Midnight wishes rule has three pings and the code has two (`logic.ts:140-141`).
- No search, no list of all people, no groups. A person with no gap and no birthday is unreachable except by opening Map or Person by hand. Nothing lists everyone.

**Spec for real behaviour**
1. First run shows the empty state. Title "Your squad is empty." Body "Add the people you want to keep up with." Button "Add someone" opens PersonAdd. No hero, no sections. The map row still shows, with trail "Off" until sharing is on.
2. Add a section "Everyone" below "Don't ghost them" that lists all people alphabetically with relationship as the sub line. Tapping a row opens Person. This is the only complete list, so it is required. (Needs owner approval because the artboard has no such section. See Open questions.)
3. Hero rules. Show the hero for the person with the nearest birthday if it is 0 to 7 days away. If several people share the nearest day, show one hero card per person, stacked, max 3, then "and 2 more" linking to the Everyone list. Outside 7 days show one plain row "Next birthday" under the map row: name, date, "in 23 days".
4. The hero message edits the person's `wish` field. Debounce writes by 400 ms. Reschedule pings on blur only, never per keystroke.
5. `birthdayWhen` copy stays: "Today", "Tonight at 12:00 am" for tomorrow, "In n days" under 7, else "3 March". Compute in the person's time zone when `tz` is set.
6. Map row trail reads from the link store: "n sharing" where n counts links with an active, unexpired grant towards me. Zero reads "Nobody yet". Never reads a person flag.
7. Don't ghost them lists everyone with `everyDays` set. Sort by days overdue descending, then name. Trail: "Today" when due today, "Tomorrow", "In n days", and when overdue "n days late" (pending owner approval, see Open questions, until then "Today"). Sub line "Every n days" stays.
8. Wish pings are scheduled by the store on save (`addPerson`, `updatePerson`), not by this screen. This screen only calls `ensureWishPings()` once on focus, which re-arms the next two years for anyone missing pings (after reboot, time zone change or permission grant).
9. Pings per birthday follow SCOPE: 9:00 pm the evening before ("{Name}'s birthday is at midnight. Check your wish."), 12:00 am ("It's {Name}'s birthday" with the wish as body), 8:00 am if not yet wished ("Wish {Name} yet?"). Each is a one time DATE trigger for the next occurrence, re-armed when it fires or on app open. Yearly triggers are not used, because the 8 am nudge must be cancelled once the user wished. Cancel all three when the person is deleted, the birthday changes or the wish ping kind is off.
10. Midnight pings use `delivery: alarmClock` where the exact alarm permission is granted. If `SCHEDULE_EXACT_ALARM` is denied (Android 14), show a one time note on this screen: "Exact alarms are off. Wishes may arrive a few minutes late." with an Open settings action. Never block the flow.
11. Quiet hours do not silence wish pings (SCOPE, Pings).
12. Each delivered wish ping writes an Inbox item with `kind: 'wish'`, `to: 'Midnight'`, `params: { id }`.
13. Pull to refresh does nothing in P1. In P2 it triggers a sync and a peer fetch.
14. Loading and error states. The list renders from the local store, so there is no spinner. In P2, if the last sync failed show a one line note under the header: "Can't reach Betterish. Showing what's on this phone." with Retry.
15. Offline. Everything works offline. P2 peer data shows its last fetch time.
16. Accessibility. Each row has one label: "Asha, every 14 days, 7 days late". The hero is one focus group: name, when, message field, then buttons. Add button label "Add person". Targets at least 44.
17. Edge cases. 200 people: rows are virtualised with `FlatList`, Group is used only up to 30 rows. Names of 80 characters wrap. Two people named Asha show the relationship as the sub line in Everyone. A birthday on 29 February with `feb29: 'mar1'` counts as 1 March in non leap years. Time zone change on the phone: re-arm on `AppState` active when `Intl` zone differs from the stored one. DST: pings use absolute instants computed per year from the zone, never "24 h later".
18. Demo mode. With `settings.demo` on, the store loads `seed()` (the five artboard people, Rohan's birthday set relative to the install day). Switching demo off asks once, then wipes people, call logs and cancels their pings.

**Data model**
```ts
type Rel = 'Friend' | 'Family' | 'Relative' | 'Work'
type MonthDay = { d: number, m: number }          // m is 0 based
type Birthday = MonthDay & { y?: number, feb29?: 'feb28' | 'mar1' }
type Person = Meta & {
  name: string, note?: string, rel: Rel,
  photoUri?: string, phone?: string,                 // E.164 when known
  birthday?: Birthday, anniversary?: MonthDay,
  tz?: string,                                        // IANA, for the 12 am wish
  city?: string,
  everyDays: number | null,                           // null means no call gap
  ideas?: string, lastGift?: string, sizes?: string,
  wish?: string,                                      // user text, else template by rel
  wishedYear?: number,                                // year the user last opened WhatsApp for
  linkId?: string | null,                             // P2: squad link to a Betterish account
}
type CallLog = Meta & { personId: string, at: number, source: 'manual' | 'quickadd' | 'mutual' | 'import' }
```
`lastSpokeAt` is derived: the latest non deleted `CallLog.at` for the person. It is never stored on `Person`.

**Dependencies**: `expo-notifications`, `expo-linking`, `@react-native-community/datetimepicker` (via PersonAdd), tasks store for none, settings store (`demo`), inbox store, `src/lib/stats.ts` (exports `callsOverdue`, `nextBirthdayIn`).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-People-01 | P1 | component | Empty store, demo off | People renders | Text "Your squad is empty." and button "Add someone" show, no hero, no section titles |
| SQUAD-People-02 | P1 | e2e (Playwright) | Fresh install | Tap "Add someone" | PersonAdd opens with an empty name field |
| SQUAD-People-03 | P1 | unit | Person birthday 6 days away | `heroPeople(people, now)` | Returns that person |
| SQUAD-People-04 | P1 | unit | Birthday 8 days away | `heroPeople` | Returns none and `nextBirthdayRow` returns the person |
| SQUAD-People-05 | P1 | unit | Three people share tomorrow | `heroPeople` | Returns 3, sorted by name |
| SQUAD-People-06 | P1 | unit | Birthday 29 Feb, `feb29: 'mar1'`, now is 27 Feb 2027 | `daysUntil` | Returns 2 |
| SQUAD-People-07 | P1 | unit | Person every 14 days, last call 21 days ago | `dueLabel` | Returns "7 days late" |
| SQUAD-People-08 | P1 | unit | Three people with gaps | Sort | Most overdue first, ties by name |
| SQUAD-People-09 | P1 | component | Hero message edited | 5 keystrokes in 300 ms | One store write after 400 ms and no reschedule until blur |
| SQUAD-People-10 | P1 | unit | Birthday on 12 Dec in Dubai (UTC+4), phone in London | `wishInstant(person, 2026)` | Returns the instant of 00:00 on 12 Dec in Dubai |
| SQUAD-People-11 | P1 | unit | Birthday date inside a DST change in the person's zone | `wishInstant` | Returns local midnight, not 24 h after the previous one |
| SQUAD-People-12 | P1 | unit | Person saved with a birthday | `addPerson` | Three DATE pings are scheduled (eve 9 pm, 12 am, 8 am) and ids stored |
| SQUAD-People-13 | P1 | unit | User taps Open WhatsApp on the wish | `markWished(id)` | 8 am ping is cancelled and `wishedYear` is set |
| SQUAD-People-14 | P1 | unit | Ping kind `wish` is off | `addPerson` with birthday, then `reconcile()` | No `wish:` key reaches the OS fake |
| SQUAD-People-15 | P1 | unit | Person deleted | `deletePerson` | All three pings cancelled |
| SQUAD-People-16 | P1 | component | Demo on, then switched off | Confirm | People, call logs and pings are gone and empty state shows |
| SQUAD-People-17 | P1 | component | 40 people | Render | List is virtualised, first paint under 500 ms in the test renderer |
| SQUAD-People-18 | P1 | component | Row for "Asha" due in 3 days | Read the accessibility label | "Asha, every 14 days, call in 3 days" |
| SQUAD-People-19 | P1 | unit | Wish ping delivered | Handler runs | Inbox gets one `wish` item that opens Midnight with the person id |
| SQUAD-People-20 | P1 | e2e (Maestro) | Android 14, exact alarm denied | Open Squad | Note "Exact alarms are off. Wishes may arrive a few minutes late." shows once |
| SQUAD-People-21 | P1 | component | Everyone section, 2 people named Asha | Render | Both rows show, each with its relationship as the sub line |
| SQUAD-People-22 | P2 | component | No active grants towards me | Render | Map row trail reads "Nobody yet" |
| SQUAD-People-23 | P2 | component | 2 active grants towards me | Render | Map row trail reads "2 sharing" |
| SQUAD-People-24 | P2 | component | Last sync failed | Render | Banner "Can't reach Betterish. Showing what's on this phone." with Retry |
| SQUAD-People-25 | P1 | unit | Quiet hours 10 pm to 7 am | A wish ping at 12:00 am is scheduled | It is not suppressed and carries no quiet hours delay |

### Person (`src/app/Person.tsx`)

- Purpose: One person. Last spoke, call, "We spoke", birthday, anniversary, location, gift notes.

**Works today**
- Hero with last spoke text and gap (`Person.tsx:39-51`), Call opens the dialer (`logic.ts:111-113`), We spoke sets now and buzzes (`Person.tsx:31-34`).
- Missing fields show "Add" and open the matching editor section (`Person.tsx:35,53-61`).
- Not found state (`Person.tsx:22-28`).

**Fake or broken today**
- No id opens the first person (`Person.tsx:18`).
- Call without a number opens the edit form instead (`Person.tsx:48`), with no explanation.
- "Their midnight, their city" differs from the artboard ("Her midnight, her city") and says nothing true (`Person.tsx:53`).
- Location row says "Sharing" or "Off" from a seed flag and opens the global Map (`Person.tsx:55`).
- We spoke has no undo, no date choice, no history (`store.ts:79`).
- No Delete, no photo here, the person note under the name is editable nowhere (`note` is seeded and has no field in PersonAdd).
- Not shown: phone, relationship tag, WhatsApp button, wish text for the next birthday, age or "turns n".

**Spec for real behaviour**
1. Require `id`. A missing or unknown id shows "This person isn't here." with a Back to Squad button. Never fall back to another person. Deleted people (tombstoned) show the same.
2. Hero text: "Last spoke today", "yesterday", "n days ago", or "No call logged yet". Sub line: "You set every n days" or "No call gap set". When overdue the sub line adds " (n days late)".
3. Call. With a phone, open the dialer. Without one, open a small sheet: "Add a number to call Asha." with "Add number" and "Cancel". Never navigate away silently.
4. We spoke. Creates a `CallLog` with `source: 'manual'`, updates the hero, buzzes, and shows an undo toast "Logged. Undo" for 6 seconds. Undo tombstones the log. Long press opens a sheet: Today, Yesterday, Pick a date. Dates in the future are not allowed.
5. Below the hero add a "Recent calls" group of the last 5 logs (date and source) with "See all" when more. Each row can be removed with a confirm.
6. Birthday sub line: "Midnight in {city}" only when `tz` is set and differs from the phone zone, otherwise "Midnight, your time". Row trail is the date, with "turns 27" in the sub line when a year is known. Copy follows the artboard where it is gender neutral. The artboard says "Her midnight, her city", which is not neutral. Use "Their midnight, their city" (already in code) and log as an owner decision.
7. Location row (P2). Trail: "Sharing with you" when the person has an active grant to me, "You share" when I have a grant to them, "Both", or "Off". Tapping opens Map focused on them. A person with no link shows "Invite" and opens the invite sheet (P2).
8. Gifts rows stay. Empty rows show "Add". Edits happen in PersonAdd.
9. Edit opens PersonAdd with the id. Delete lives there.
10. P2. A linked person shows a small "On Betterish" tag under the name. Their shared birthday and time zone replace local ones, labelled "From Asha". The local value is kept in `localBirthday` and used if the link is removed.
11. Accessibility. Hero is one group "Asha. Last spoke 21 days ago. You set every 14 days." Buttons have visible text. We spoke announces "Logged" via live region.
12. Edge cases. A person with 100 logs shows 5. A phone number with spaces or a plus is normalised for display and kept raw for dialling. Name of 80 characters wraps in the header. Deleting a person while on this screen from a notification returns to Squad.

**Data model**: `Person`, `CallLog` as in People. Adds `localBirthday?: Birthday` (P2).

**Dependencies**: `expo-haptics`, `Linking`, squad store, toast helper in `src/lib` (P4 shared), stats layer.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Person-01 | P1 | component | No `id` param | Render | "This person isn't here." and a Back to Squad button, no other person shown |
| SQUAD-Person-02 | P1 | component | Tombstoned person | Render | Same not found state |
| SQUAD-Person-03 | P1 | unit | Person every 14 days, last log 21 days ago | `heroSub` | "You set every 14 days (7 days late)" |
| SQUAD-Person-04 | P1 | component | Person has no phone | Tap Call | Sheet "Add a number to call Asha." shows, no navigation |
| SQUAD-Person-05 | P1 | component | Person has a phone | Tap Call | `Linking.openURL` called with `tel:` and digits only |
| SQUAD-Person-06 | P1 | component | Tap We spoke | Press | One `CallLog` is added, hero reads "Last spoke today", toast shows Undo |
| SQUAD-Person-07 | P1 | component | After We spoke | Tap Undo within 6 s | The log is tombstoned and hero returns to the old text |
| SQUAD-Person-08 | P1 | component | Long press We spoke, pick Yesterday | Confirm | Log dated yesterday, hero reads "yesterday" |
| SQUAD-Person-09 | P1 | component | Long press, pick a future date | Confirm | Date picker blocks future dates |
| SQUAD-Person-10 | P1 | component | 7 logs | Render | Group shows 5 rows and a "See all" row |
| SQUAD-Person-11 | P1 | component | Person with `tz` Dubai, phone in London | Render | Birthday sub line "Midnight in Dubai" |
| SQUAD-Person-12 | P1 | component | Person with a birthday year 2000 | Render, now is 2026 | Sub line includes "turns 26" before the birthday, "turns 27" after |
| SQUAD-Person-13 | P1 | e2e (Playwright) | Person exists | Tap Edit, change name, Save | Person shows the new name |
| SQUAD-Person-14 | P1 | component | Name of 80 characters | Render at 2x font | Name wraps, no truncation |
| SQUAD-Person-15 | P2 | component | Person with an active grant to me | Render | Location row trail "Sharing with you" |
| SQUAD-Person-16 | P2 | component | Linked person with a birthday | Render | Birthday row sub line "From Asha" and local value kept |
| SQUAD-Person-17 | P2 | component | Link removed | Render | Birthday returns to the local value, tag "On Betterish" gone |
| SQUAD-Person-18 | P1 | component | Screen reader on | Focus the hero | One announcement: name, last spoke, gap |

### PersonAdd (`src/app/PersonAdd.tsx`)

- Purpose: Add or edit a person. Doubles as the edit screen with `?id=`.

**Works today**
- Photo from the library, square crop (`PersonAdd.tsx:57-60`), relationship pills (`PersonAdd.tsx:96-98`), inline editors per row, deep link to a section with `?open=` (`PersonAdd.tsx:48`).
- Name required with a note "Add a name first." (`PersonAdd.tsx:63,95`).
- Save re-schedules wish pings (`PersonAdd.tsx:73-74`).
- Anniversary can be removed (`PersonAdd.tsx:110-115`).

**Fake or broken today**
- Birthday and Anniversary default to today when opened (`PersonAdd.tsx:51-55`).
- Call gap defaults to 30 and overwrites null (`PersonAdd.tsx:43,64`). New people get `lastSpoke` now (`PersonAdd.tsx:72`).
- "From contacts" opens the phone field (`PersonAdd.tsx:90-91`).
- Steppers for day and month (`src/features/squad/parts.tsx:46-58`), no year, no Feb 29 choice.
- No Delete. Birthday cannot be cleared once set (only Anniversary has Remove).
- City is free text with no effect. No time zone. No note field though `note` is shown on Person.
- Placeholders are sample data (`PersonAdd.tsx:94,104,126`). Gap choices stop at 90 days, no custom or "Never".
- Cancel discards with no confirm even after edits. Photo URI is the picker cache path.
- Saving an existing person navigates `back('People')` even if you came from Person (`PersonAdd.tsx:75`).

**Spec for real behaviour**
1. Title "New person" or "Edit person". Cancel with unsaved changes asks "Discard changes?" with Keep editing and Discard. Save is disabled until the name is non empty. The inline "Add a name first." note stays for a tap on the disabled Save.
2. Fields: photo, name, Who, Birthday, Their city (with time zone), Anniversary, Call every, Sizes and gift ideas, Phone, About (the one line shown under the name on Person).
3. Birthday. Tapping the row opens the native date picker (`@react-native-community/datetimepicker`) and saves nothing until the user confirms. The picker allows no year ("Skip year" toggle), because many people do not know it. Clear removes the value. If the day is 29 February show a two button choice: "28 February" or "1 March" for non leap years. Default is 28 February.
4. Anniversary behaves the same, with Remove.
5. Their city. A search field over a bundled list of about 400 IANA zones with city names (a static JSON in `src/features/squad/zones.json`). Choosing one stores `tz` and `city`. Free text is still allowed and stores `city` only, with hint "We can't find that zone. The wish will fire at your midnight." The row sub line reads "For the 12 am wish".
6. Call every: pills 3 days, 7 days, 14 days, 30 days, 90 days, plus "Never" and "Custom". Custom opens a number input 1 to 365. Default for a new person is Never. An existing null stays null.
7. A new person gets no `CallLog`. Last spoke shows "No call logged yet". Add a toggle "Spoke to them recently" off by default, when on, logs today.
8. From contacts. P1 hides the button. P3 opens the system contact picker (`expo-contacts` with `presentContactPickerAsync`, no permission needed) and fills name, phone, photo and birthday, then lets the user edit. Denial or cancel changes nothing. No bulk import in P1.
9. Phone. Field with a country picker defaulting to the phone's region (`Localization.getLocales()[0].regionCode`). Stored as E.164. Invalid numbers show "That doesn't look like a number." and do not block save.
10. Delete. Edit mode shows a red "Delete person" row at the bottom. Confirm sheet: "Delete {name}? Their call history goes too." with Delete and Cancel. After delete show an undo toast on Squad for 6 seconds. Undo restores the tombstone and re-arms pings.
11. Save returns to where the user came from (`router.back()`), and a new person opens Person via `replace`.
12. Photo. Copy the picked image into `documentDirectory/people/{id}.jpg` at 512 px. Permission denial shows "Allow photos in settings to add one." and leaves the field empty. Web uses the file input.
13. Pings. The squad planner `planPersonPings(person, now)` returns the eve, midnight and morning requests (keys `wish:<id>:eve`, `wish:<id>:mid`, `wish:<id>:am`). Saving the person changes the store and the engine re-plans (D11). If the birthday is removed the planner returns nothing and the engine cancels all three.
14. Accessibility. Every row has a label with its value: "Birthday, 3 March. Double tap to change." The pill group is a radio group. Date picker is the native one, so screen reader support comes with it. Targets at least 44.
15. Edge cases. Duplicate name: warn "You already have an Asha. Add anyway?" Name with emoji is allowed. A 29 Feb anniversary uses the same two choice rule. Photo larger than 20 MB is rejected with "That photo is too big." Rotating the phone keeps state.

**Data model**: `Person` as in People. No new record.

**Dependencies**: `@react-native-community/datetimepicker`, `expo-image-picker`, `expo-image-manipulator` (resize), `expo-file-system`, `expo-localization`, `expo-contacts` (P3), `libphonenumber-js` for E.164, a zones JSON.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-PersonAdd-01 | P1 | component | New person form | Open the Birthday row and close it | Birthday is still empty and Save keeps it empty |
| SQUAD-PersonAdd-02 | P1 | component | New person form | Pick 3 March with "Skip year" on, confirm | Birthday is `{ d: 3, m: 2 }` with no year |
| SQUAD-PersonAdd-03 | P1 | component | Birthday 29 Feb picked | Confirm | Sheet asks for 28 Feb or 1 Mar and stores the choice |
| SQUAD-PersonAdd-04 | P1 | component | Existing person with `everyDays: null` | Open and Save with no change | `everyDays` is still null |
| SQUAD-PersonAdd-05 | P1 | component | New person, no gap touched | Save | `everyDays` is null and no `CallLog` exists |
| SQUAD-PersonAdd-06 | P1 | component | "Spoke to them recently" on | Save | One `CallLog` dated now |
| SQUAD-PersonAdd-07 | P1 | component | Name empty | Tap Save | Note "Add a name first." and no write |
| SQUAD-PersonAdd-08 | P1 | component | Edits made | Tap Cancel | "Discard changes?" shows, Keep editing stays on screen |
| SQUAD-PersonAdd-09 | P1 | component | No edits | Tap Cancel | Screen closes without a prompt |
| SQUAD-PersonAdd-10 | P1 | component | Time zone Asia/Dubai chosen | Save | `tz` and `city` stored |
| SQUAD-PersonAdd-11 | P1 | component | Free text city with no match | Save | `tz` is undefined and hint is shown |
| SQUAD-PersonAdd-12 | P1 | unit | Phone "98765 43210", region IN | Normalise | "+919876543210" |
| SQUAD-PersonAdd-13 | P1 | component | Edit mode | Tap Delete person, confirm | Person tombstoned, Squad shows undo toast |
| SQUAD-PersonAdd-14 | P1 | component | After delete | Tap Undo | Person restored and three pings re-armed |
| SQUAD-PersonAdd-15 | P1 | component | Existing name "Asha" | Save another "Asha" | Duplicate warning with Add anyway |
| SQUAD-PersonAdd-16 | P1 | component | Region is not IN | Render | Placeholders contain no Indian names or +91 |
| SQUAD-PersonAdd-17 | P1 | component | Photo permission denied | Tap Add photo | Message "Allow photos in settings to add one." |
| SQUAD-PersonAdd-18 | P1 | component | Came from Person | Save | Navigates back to Person |
| SQUAD-PersonAdd-19 | P1 | e2e (Playwright) | Fresh install | Add "Asha" with birthday tomorrow, Save | Person screen opens and Squad hero shows "Tonight at 12:00 am" |
| SQUAD-PersonAdd-20 | P3 | e2e (Maestro) | Contacts has Asha with a birthday | Tap From contacts, pick her | Name, phone, photo and birthday fill, nothing saved yet |
| SQUAD-PersonAdd-21 | P1 | component | "Pick from contacts" on a phone | Render | Button is shown. It opens the phone contact picker and fills name, number, birthday and Instagram |
| SQUAD-PersonAdd-22 | P1 | component | Custom gap 400 | Confirm | Input rejects, range 1 to 365 |
| SQUAD-PersonAdd-23 | P1 | component | Screen reader on | Focus the Birthday row | Label "Birthday, 3 March. Double tap to change." and the Who pills are a radio group |
| SQUAD-PersonAdd-40 | P1 | component | Name empty | Press Save | Buzzes once, nothing saved, red "Add a name first.", gone once typed |

### Kids (`src/app/Kids.tsx`)

- Purpose: Kid profile inside the parent's account. No Google login, no location, no medicine tips.

**Works today**
- Shows one kid, toggles for Flash cards and Daily routine, fixed Off rows for location and medicine (`Kids.tsx:30-35`).
- Deck rows from the kid, "Make a card" opens CardAdd (`Kids.tsx:36-40`).
- Empty state text exists but is unreachable in practice (`Kids.tsx:11-17`).

**Fake or broken today**
- Seeded kid Mira and two decks with fixed counts and stars (`src/features/account/store.ts:29-35`). Cards store has no kid link and no stars (`src/features/cards/store.ts`).
- "Brush, homework, reading" is fixed text (`Kids.tsx:32`). The two toggles are read by nothing.
- Only `kids[0]` is shown (`Kids.tsx:8`). No add, rename, remove, age.
- "Make a card" saves into deck "Space" by default (`src/app/CardAdd.tsx:30`) whatever the kid.
- Tab bar highlights Today for a Settings child screen (`Kids.tsx:13`).
- No parent gate. A kid with the phone can open Kids.

**Spec for real behaviour**
1. Entry stays Settings, Kids. A list screen is needed for more than one kid. Without an artboard, P1 keeps one profile screen and adds a header action "Add kid" and a kid switcher (pills of names) when there are two or more. Owner to approve the switcher (Open questions).
2. Empty state. Title "No kids yet." Body "Kid profiles live inside your account. They get flash cards and a routine, nothing else." Button "Add a kid".
3. Add kid. A sheet with Name (required) and Birth year (optional, used for the age line). Saves a `Kid`.
4. Rename and Delete in a "Profile" group. Delete confirm: "Delete {name}? Their decks and stars go too." with Delete and Cancel, then an undo toast.
5. Flash cards toggle controls whether this kid's decks show on Cards. Daily routine toggle controls whether the kid routine exists on Today. Both are read by their owners through `selectKidFlags(kidId)`. Until those owners ship, the toggle sub line reads "Coming soon" and the toggle is disabled. No dead switch ships enabled.
6. "Brush, homework, reading" becomes the kid's routine steps joined by commas, editable in a P1 follow up. If there are no steps the row has no sub line.
7. Decks come from the cards store. A deck belongs to a kid by `kidId` on the deck. Card count is a live count and stars a sum of the kid's earned stars, via `selectKidDeckStats(kidId)` (owner: cards group, flagged in contracts). Zero decks hides the "Card decks" section.
8. "Make a card" passes `kidId`, and CardAdd preselects the kid's first deck. No kid, no button.
9. Location sharing and Medicine tips rows stay fixed text "Always off for kids". Map must never list a kid and Medicine must hide tips for kids. Add tests that enforce both.
10. Parent gate. Kids is behind the app lock when app lock is on (it is under Settings). If not, no extra gate in P1.
11. Sync (P2). Kids and their decks sync in the parent's account as encrypted records. A kid never gets an account, a login, a link or a location grant.
12. Accessibility. Rows are buttons with state: "Flash cards, on". Targets at least 44. Switcher pills are a radio group.
13. Edge cases. Name of 60 characters wraps. Two kids with the same name get "(2)" in the switcher only. Birth year in the future is rejected. 10 kids render without a scroll problem.

**Data model**
```ts
type Kid = Meta & { name: string, birthYear?: number, flashCards: boolean, routine: boolean, routineSteps: string[] }
```
Decks stay in the cards store with `kidId: string | null` added there.

**Dependencies**: account or a new `kids` slice (move out of `account` store, owner decision), cards store, toast helper.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Kids-01 | P1 | component | Empty store | Render | "No kids yet." and "Add a kid" |
| SQUAD-Kids-02 | P1 | component | Empty store | Add "Mira" | Kid saved, profile shows "Mira" |
| SQUAD-Kids-03 | P1 | component | Kid with 3 cards in deck "Space" in the cards store | Render | Deck row shows "3 cards" |
| SQUAD-Kids-04 | P1 | component | A card is added from Make a card | Return | Deck count increases by 1 |
| SQUAD-Kids-05 | P1 | component | Kid with no decks | Render | No "Card decks" section |
| SQUAD-Kids-06 | P1 | component | Delete kid | Confirm | Kid tombstoned and undo toast shows |
| SQUAD-Kids-07 | P1 | unit | Any state | `squadMapPeople()` | Never returns a kid |
| SQUAD-Kids-08 | P1 | component | Two kids | Render | Switcher pills show both names |
| SQUAD-Kids-09 | P1 | component | Routine toggle owner not shipped | Render | Toggle disabled, sub line "Coming soon" |
| SQUAD-Kids-10 | P1 | component | Birth year 2099 | Save | Rejected with "Pick a year that has happened." |
| SQUAD-Kids-11 | P2 | unit | Kid created | Sync push | Payload is encrypted and has no `linkId` |
| SQUAD-Kids-12 | P1 | component | Screen reader on | Focus the Flash cards row | Label "Flash cards, on" and the target is at least 44 high |

### Midnight (`src/app/Midnight.tsx`)

- Purpose: The 12:00 am wish alert, drawn as a lock screen. Opens from the birthday notification.

**Works today**
- Always dark lock screen with live clock and date (`Midnight.tsx:16-52`).
- Open WhatsApp with the wish, then Squad (`Midnight.tsx:62`). "At 8 am" schedules a one off ping, then Today (`Midnight.tsx:63`, `logic.ts:149-158`).
- No birthdays fallback card (`Midnight.tsx:66-71`).

**Fake or broken today**
- No `id` means nearest birthday on any day (`Midnight.tsx:37`).
- The notification listener drops `id` (`_layout.tsx:41-45`), so the screen cannot know whom the ping was for.
- No cold start handling.
- "At 8 am" ignores the wish ping switch (`logic.ts:149-158`), and schedules 8 am today or tomorrow with no check that it is the birthday.
- No "wished" state. The 8 am nudge from `scheduleWish` still fires after the user wished at midnight.
- Wish text is read at schedule time into the notification body, so a later edit leaves the notification stale until the next save (`logic.ts:140`).
- The lock screen look is a drawing. Opening it from Squad (no notification) is not a path.
- The heading says "It's {name}'s birthday" even for an anniversary.

**Spec for real behaviour**
1. Route params `id` (person) and `kind` ('birthday' or 'anniversary'). The root notification handler passes all `data` fields as params and handles `getLastNotificationResponse` on cold start. A missing or unknown id shows the fallback card "No birthdays coming up." with Open Squad.
2. The card shows the person's current wish text, read live from the store at open time.
3. Open WhatsApp. Opens the app link, else wa.me, and marks `wishedYear = currentYear`. It cancels the 8 am ping for that year. Then goes to Squad. If WhatsApp is missing, the web fallback opens and a toast says "Opened in your browser."
4. "At 8 am" schedules one DATE ping at 8:00 am in the person's zone (today if it is still before 8, else tomorrow only if the birthday is today in their zone). It respects the wish ping switch: if off, show "Wish pings are off. Turn them on in Pings." with a link. It returns to Today.
5. Add "Edit message" as a text link under the buttons that opens a multiline field inline, saved to `person.wish`. (Not on the artboard, owner approval needed. See Open questions.) Without it, the user edits on Squad.
6. P1 ships birthday pings only. Anniversary pings (P2) reuse this screen with the title "{Name}'s anniversary" and their own templates. The copy needs an owner decision (Open questions).
7. The screen respects the notification being late. The clock shows the real time. If opened after 8 am the nudge button reads "Later today" and schedules 6:00 pm.
8. Locked phone. The notification shows on the lock screen. Tapping it goes through the app lock first (`Gate`), then lands here.
9. Accessibility. The clock block is a header. Buttons have 48 height. Always dark means contrast is checked at 4.5:1 for `LOCK.meta` text on `LOCK.card`.
10. Edge cases. Two birthdays the same day: the ping has the person id, so each opens its own screen. Phone in airplane mode: WhatsApp link works offline until send. Time zone change since scheduling: pings are re-armed on foreground. A person deleted after the ping fired shows the fallback card.

**Data model**: `Person.wishedYear`. No new record. No notification ids are stored (D11).

**Dependencies**: `expo-notifications` (`getLastNotificationResponseAsync`), `Linking`, `src/app/_layout.tsx` (owner: shell group, flagged in contracts), squad store.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Midnight-01 | P1 | component | No `id`, birthdays 200 days away | Render | Fallback card "No birthdays coming up." |
| SQUAD-Midnight-02 | P1 | component | Valid `id` | Render | Title "It's Rohan's birthday" and the live wish text |
| SQUAD-Midnight-03 | P1 | unit | Notification response with `data.id` | `routeFromNotification` | Calls `go('Midnight', { id })` |
| SQUAD-Midnight-04 | P1 | unit | App cold started by a tap | Startup | `getLastNotificationResponseAsync` is read once and routed |
| SQUAD-Midnight-05 | P1 | component | Tap Open WhatsApp | Press | `wishedYear` set, 8 am ping cancelled, navigates to Squad |
| SQUAD-Midnight-06 | P1 | unit | WhatsApp not installed | `openWhatsApp` | Falls back to wa.me |
| SQUAD-Midnight-07 | P1 | component | Wish pings off | Tap At 8 am | Message "Wish pings are off. Turn them on in Pings." and nothing scheduled |
| SQUAD-Midnight-08 | P1 | unit | Now is 9:30 am on the birthday | `nudgeTime` | Returns 6:00 pm today and label "Later today" |
| SQUAD-Midnight-09 | P1 | component | Two friends share the day | Open each ping | Each opens its own person |
| SQUAD-Midnight-10 | P1 | component | Person deleted after ping | Open | Fallback card |
| SQUAD-Midnight-11 | P1 | component | 2x font | Render | Buttons wrap, nothing cut off |
| SQUAD-Midnight-12 | P1 | e2e (Maestro) | Birthday set one minute ahead via debug clock | Tap the delivered notification | Midnight opens for that person |
| SQUAD-Midnight-13 | P1 | e2e (Maestro) | App lock on, phone locked | Tap the 12 am notification | Biometric gate shows first, then Midnight for that person |

### Map (`src/app/Map.tsx`)

- Purpose: Family map. Share my location for a time box, see who shares with me, go ghost.

**Works today**
- Share window pills 15 min, 1 hour, 8 hours (artboard) and a Start sharing or Go ghost button (`Map.tsx:123-124`).
- Expiry timer stops sharing while the screen is open (`Map.tsx:57-63`).
- Foreground location permission and a caption under your dot (`Map.tsx:66-84`).
- Back button, sheet above the tab bar (`Map.tsx:112-125`).

**Fake or broken today**
- Drawn SVG map (`Map.tsx:97-104`), fixed dots (`Map.tsx:22-23,106-110`), no data from anyone.
- Share defaults to on (`store.ts:71`), stored `on` outlives expiry (`Map.tsx:54`).
- Status string names people who share with you, not people you share with (`Map.tsx:92`). "Nobody see you" grammar.
- Start sharing needs no permission, starts no tracking and sends nothing (`store.ts:81`). `app.json:19-29` has foreground location only, no background permission, no foreground service type, no `expo-location` plugin entry.
- Permission asked on mount with no explanation (`Map.tsx:69`). Denial shows nothing.
- One global share. No audience choice, SCOPE says "chosen people".
- Timers only run while this screen is mounted. Leaving the screen leaves no way to stop sharing except coming back.
- No last seen, no distance, no list for screen readers, no way to centre on someone.
- No zoom or pan, because it is a drawing.

**Spec for real behaviour (P1 part)**
1. Default state is Ghost: `share.ghost = true`, no active grants. The sheet reads "Share my location" and the status "Ghost mode. Nobody sees you."
2. P1 has no backend, so Start sharing is disabled with the sub line "Sharing arrives with squad accounts." Show the sheet but no fake dots. The drawn map is replaced by a plain card with the same sheet. Do not ship the drawing with fake dots.
3. Ask for location permission only when the user presses Start sharing (P2) or "Show me" (P1, optional). Never on mount.

**Spec for real behaviour (P2 detail: live location, time boxes, ghost)**

4. Terms. A grant is permission from me to one linked person to see my latest fix until `expiresAt`. A time box is the duration I pick when I start. Ghost mode is a persistent switch that overrides all grants.
5. States. `ghost` (default, nothing shared), `sharing` (at least one active grant, task running), `expired` (box ended, back to ghost automatically). Transitions: Start sharing, Go ghost, expiry, Unlink a person, sign out (all end sharing).
6. Time boxes. Segmented control: 15 min, 1 hour, 8 hours (artboard wins over REVIEW and SCOPE where they differ). "Until I stop" is not offered without owner approval (Open questions). The box applies to all selected people. The status line reads "{names} see you for {box}." where names are the people I granted, never the people who share with me. With one person: "Asha sees you for 1 hour." With three: "Asha, Papa and Nani see you for 1 hour." With more than three: "Asha, Papa and 3 more see you for 1 hour."
7. Audience. Press Start sharing opens a sheet "Who can see you?" with a checkbox row per linked person who has the location scope on (default: all checked, none if no link). Only people with an accepted link and the `location` scope appear. Kids never appear. Confirm starts the grants. Person screen has the same sheet for one person.
8. Permission flow on Android. Step 1: explain. Sheet "Share your location" with body "Betterish needs your location to share it. It uses your location in the background while sharing is on, and stops when the time ends." Buttons Continue and Not now. Step 2: request foreground, then background ("Allow all the time" on Android 11 and up opens settings). If foreground is granted and background is denied, offer "Share while Betterish is open" and show the status "Updates only while Betterish is open." Denied foreground: stay in ghost with "Location is off. Allow it in settings to share." and an Open settings button.
9. Background task. Add `expo-task-manager`. On Start, call `Location.startLocationUpdatesAsync('betterish-share', { accuracy: Balanced, timeInterval: 5 min, distanceInterval: 200 m, foregroundService: { notificationTitle: 'Sharing your location', notificationBody: 'Until {time}. Tap to stop.', killServiceOnDestroy: false } })`. While the phone is charging (via `expo-battery`) use `timeInterval` 1 min and `distanceInterval` 50 m. Battery saver on the phone is respected: stop high accuracy.
10. Manifest. Add `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` to `app.json` and the `expo-location` plugin with `isAndroidBackgroundLocationEnabled` and `isAndroidForegroundServiceEnabled`. Android 14 needs the service type `location`. Sideloaded APKs skip the Play background location review, a Play release needs a declaration (Open questions).
11. Each fix is encrypted on the phone with the link's location key (see Cross-feature contracts) and sent as `PUT /location/fix` with `{ grantIds, ciphertext, at, expiresAt }`. Only the latest fix exists on the server. No history is stored anywhere, on server or phone. The server drops the fix at `expiresAt` plus 5 minutes.
12. Expiry. Enforced in three places: the task checks `Date.now() > expiresAt` on every update and stops itself, a scheduled local notification at the end shows "Location sharing ended." (silent, channel `location`), and the server refuses fixes after `expiresAt`. Expiry never depends on this screen being open.
13. Ghost. "Go ghost" does, in order: stop the task, delete the grants locally, call `DELETE /location/share`, clear my latest fixes on the server, set `ghost = true`. Done criterion from REVIEW S6: a viewer's map drops my dot on its next poll, at most 15 seconds while their Map is open and at the next sync otherwise. If the network call fails, retry on every foreground and on reconnect, and show "Ghost mode. Syncing." until it succeeds. The local state is ghost immediately. Start sharing from ghost sets `ghost = false` and starts a new box.
14. Viewing. Poll `GET /location/peers` every 15 seconds while Map is focused and once on app foreground. A peer dot shows name, "now" or "n min ago". Older than 30 minutes the dot is grey and reads "last seen {time}". No fix, or grant expired: no dot, and the person appears in a "Not sharing" list. Tapping a dot opens a small card with Person and Call.
15. Map tiles. Use `@maplibre/maplibre-react-native` with a free vector or raster tile source. Raw OpenStreetMap tiles are not allowed for an app at scale by the OSM tile policy, so use a provider with a free tier or self hosted PMTiles (Open questions). Credit "OpenStreetMap contributors" in the corner. The web export shows the list view only, with the text "The map is on the phone app." (web safe flows test the list).
16. Your own dot is a real fix, shown only while the screen is open or I am sharing. It never uploads when ghost.
17. Offline. Sharing keeps the latest fix and sends it when the network returns, never a backlog. The viewer sees "last seen" growing. The sheet shows "No signal. Sending when you're back." when the last upload failed.
18. Battery and low power. Under 15 percent battery and not charging, stop high accuracy and widen to 10 minutes, and show a note "Low battery. Updates slowed down." Never stop the box.
19. Kids and privacy. Kids can never be a viewer or a sharer. No location history. A user can always see who currently sees them: a "Who sees me" list in the sheet with a Stop per person (revokes one grant).
20. Revocation. Unlinking a person ends all grants both ways and removes the peer's cached fix from this phone at once.
21. Notifications. When someone starts sharing with me, a silent data push causes the app to fetch and show a local notification "{Name} is sharing their location with you." tapping opens Map (kind `squad`, new sub kind not needed). Ping off means no notification but the data still loads on open.
22. Accessibility. The map is not the only path. A "People" list under the sheet gives each person, how fresh the fix is, and a Center on map button. Dots have labels "Asha, 2 minutes ago". The Start button announces the new state. Targets at least 44. Reduce motion removes dot animation.
23. Edge cases. Phone time zone change: boxes use epoch time, so no change. Device clock wrong: the server sends `serverNow` in the response and the client uses the offset to compute remaining time. Phone reboot: the service does not auto restart, status returns to ghost on next launch and the server expires the grant. Two phones on one account: sharing is per device, the latest fix wins. Huge squad (50 people): the audience sheet scrolls and a Select all chip exists. Sign out ends sharing first.

**Data model**
```ts
type ShareSpan = '15 min' | '1 hour' | '8 hours'
type LocationGrant = Meta & { linkId: string, span: ShareSpan, startedAt: number, expiresAt: number }
type ShareState = { ghost: boolean }                       // persisted, device level
type PeerFix = { linkId: string, lat: number, lng: number, accuracyM: number, at: number, expiresAt: number }  // cache only, never synced
```
`PeerFix` lives in memory and a small cache file that is wiped on unlink, ghost of the peer, expiry and sign out.

**Dependencies**: `expo-location`, `expo-task-manager`, `expo-battery`, `@maplibre/maplibre-react-native`, `expo-notifications`, API `POST /location/*`, link store, crypto module (P2), `app.json` permissions.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Map-01 | P1 | component | Fresh install | Render | Status "Ghost mode. Nobody sees you." and no dots |
| SQUAD-Map-02 | P1 | component | No backend | Render | Start sharing disabled with "Sharing arrives with squad accounts." |
| SQUAD-Map-03 | P1 | component | Render | Mount | `requestForegroundPermissionsAsync` is not called |
| SQUAD-Map-04 | P1 | unit | `names([])` and `names(['Asha'])` | `statusLine` | "Ghost mode. Nobody sees you." and "Asha sees you for 1 hour." |
| SQUAD-Map-05 | P2 | unit | Three granted names, box 1 hour | `statusLine` | "Asha, Papa and Nani see you for 1 hour." |
| SQUAD-Map-06 | P2 | unit | Five granted names | `statusLine` | "Asha, Papa and 3 more see you for 1 hour." |
| SQUAD-Map-07 | P2 | unit | People share with me but I grant nobody | `statusLine` | Ghost text, never names those people |
| SQUAD-Map-08 | P2 | component | Two linked people | Press Start sharing | Audience sheet lists both checked, a kid is never listed |
| SQUAD-Map-09 | P2 | unit | Foreground denied | Start | State stays ghost, message "Location is off. Allow it in settings to share." |
| SQUAD-Map-10 | P2 | unit | Foreground granted, background denied | Start | Status "Updates only while Betterish is open." and no task started |
| SQUAD-Map-11 | P2 | unit | Both granted | Start with 1 hour | Task starts with 5 min and 200 m, a foreground service title, grants created with `expiresAt` = now + 1 h |
| SQUAD-Map-12 | P2 | unit | Phone is charging | Task options | 1 min and 50 m |
| SQUAD-Map-13 | P2 | unit | Task update arrives after `expiresAt` | Handler | Task stops, no fix uploaded, ended notification scheduled once |
| SQUAD-Map-14 | P2 | unit | Server returns `serverNow` 4 min ahead of the phone | Compute remaining | Uses the server offset |
| SQUAD-Map-15 | P2 | unit | Sharing, tap Go ghost | Press | Task stopped, grants deleted locally, `DELETE /location/share` called, `ghost` true |
| SQUAD-Map-16 | P2 | unit | Ghost call fails offline | Press Go ghost | State is ghost at once, retry queued, status "Ghost mode. Syncing." |
| SQUAD-Map-17 | P2 | server | Two accounts linked, A shares | B polls | B receives A's fix within 15 s |
| SQUAD-Map-18 | P2 | server | A is shared with B | A goes ghost | B's next poll returns no fix for A |
| SQUAD-Map-19 | P2 | e2e (Maestro, two emulators) | A shares 15 min | B opens Map | B sees A's dot move after A's mock location changes |
| SQUAD-Map-20 | P2 | unit | Peer fix 42 min old | Render | Dot grey, label "last seen" with time |
| SQUAD-Map-21 | P2 | unit | Peer grant expired | Render | No dot and the person is under "Not sharing" |
| SQUAD-Map-22 | P2 | unit | Fix upload fails | Next update | Only the latest fix is queued, no backlog |
| SQUAD-Map-23 | P2 | unit | Link removed | Handler | Peer cache wiped and grants towards that peer revoked |
| SQUAD-Map-24 | P2 | unit | Battery 12 percent, not charging | Task options | 10 minute interval and note shown |
| SQUAD-Map-25 | P2 | unit | Fix payload | Inspect request | Body is ciphertext only, no lat or lng in plain text |
| SQUAD-Map-26 | P2 | unit | Server receives a fix after `expiresAt` | PUT | 403 and nothing stored |
| SQUAD-Map-27 | P2 | component | Screen reader | Focus People list | Each row: name, freshness, Center on map |
| SQUAD-Map-28 | P2 | component | Web export | Render Map | List view and the text "The map is on the phone app." |
| SQUAD-Map-29 | P2 | component | Who sees me | Press Stop on one person | Only that grant is revoked |
| SQUAD-Map-30 | P2 | e2e (Maestro) | Android 14 | Start sharing, leave the app 5 min | Foreground notification is visible and a fix is uploaded |
| SQUAD-Map-31 | P2 | unit | Sign out while sharing | `signOut` | Sharing ends first, then data clears |
| SQUAD-Map-32 | P1 | component | 2x font | Render sheet | Pills and button wrap, nothing overlaps the tab bar |
| SQUAD-Map-33 | P2 | unit | Peer starts sharing with me | Silent push and fetch | Local notification "{Name} is sharing their location with you." that opens Map |

Shared types for the three notes screens:

```ts
type FolderColor = 'lime' | 'lav' | 'pink' | 'yellow'
type Folder = Meta & { name: string, color: FolderColor, parentId: string | null, system?: 'ideas' }
type TextStyleName = 'Title' | 'Heading' | 'Body' | 'Mono'
type Mark = 'Bold' | 'Italic' | 'Underline' | 'Strike' | 'Highlight'
type ListKind = 'Bullets' | 'Numbers' | 'Quote'
type Block =
  | { id: string, type: 'text', text: string, style: TextStyleName, marks: Mark[], list?: ListKind, collapsed?: boolean }
  | { id: string, type: 'check', items: { id: string, text: string, done: boolean }[] }
  | { id: string, type: 'table', rows: string[][] }
  | { id: string, type: 'attach', attachmentId: string }        // photo, file, audio, scan
  | { id: string, type: 'sketch', sketchId: string }
  | { id: string, type: 'link', noteId: string }
type Note = Meta & {
  title: string, folderId: string | null, tags: string[],
  pinned: boolean, locked: boolean, sharedWith: string[],         // linkIds, P2
  blocks: Block[], doneToBottom: boolean,
}
type Attachment = Meta & {
  noteId: string, kind: 'image' | 'file' | 'audio' | 'scan',
  path: string,                                                   // under documentDirectory/notes/{noteId}/
  name: string, mime: string, bytes: number, secs?: number, ocrText?: string,
}
type Sketch = Meta & { noteId: string, strokes: { d: string, color: string, width: number, opacity?: number }[] }
```
`Attachment` and `Sketch` are separate records so a long sketch or a rename does not rewrite the notes list. Attachment files never sync (SCOPE: they stay on the phone and need export). Their records sync as metadata so a second phone shows "File on another phone".

### Notes (`src/app/Notes.tsx`)

- Purpose: Notes home. Search, folders, smart folders, tags.

**Works today**
- Live counts for notes, folders, open checklists, shared and bin (`Notes.tsx:22-27,40-48`).
- Search across title, text, items, cells, tags and file names (`src/features/notes/format.ts:98-116`), locked notes match by title only (`format.ts:114`).
- Tags sorted by use, each opens a list (`Notes.tsx:24-28,50-59`).
- Bin purge older than 30 days runs when this screen mounts (`Notes.tsx:20`, `src/features/notes/store.ts:179`).

**Fake or broken today**
- 28 seeded notes and three folders (`store.ts:71-118,151-155`).
- Search placeholder promises scans (`Notes.tsx:34`), the scan does not exist.
- "Shared" row counts a flag nothing can set (`Notes.tsx:47`).
- No New folder action here, only inside the Move sheet of an editor (`NoteEdit.tsx:351`). No rename, recolour or delete of a folder.
- Purge only when this screen is opened, so a bin can hold 90 day old notes if the user never comes here.
- Search runs on every keystroke over every note with no debounce and no match preview (`Notes.tsx:29`).
- Search results show a row with no match highlight. Tag chips are 44 high but tag names are never normalised (case, spaces) in lists.

**Spec for real behaviour**
1. First run. Empty state: title "Nothing here yet." Body "Write it down before you forget it." Button "New note". Folder tiles still show Ideas (system folder) and the smart rows. Counts are live.
2. Demo mode loads the 28 sample notes and three folders through `seed()` and wipes them on switch off, including attachments written for them.
3. Search. Placeholder "Search notes and tags" until P3, then "Search notes, scans and tags". Debounce 150 ms. Results show a sub line with a 60 character snippet around the first match and the matched term in bold. Locked notes match by title only and show the lock icon. Empty result: "No notes match." Empty query shows the home. Clearing restores scroll.
4. Folders. Long press a folder tile opens a sheet: Rename, Colour (4), Delete. Delete confirm: "Delete {name}? Its notes move to All notes." with Delete and Cancel. The system folder Ideas cannot be renamed or deleted. A trailing dashed tile "New folder" is added (owner approval, no artboard). One nesting level: a subfolder shows inside its parent's list as a row group above the notes.
5. "Shared" row is hidden until P2, then counts notes with `sharedWith.length > 0`.
6. "Recently deleted" trail is the count of binned notes. "Gone after 30 days" stays.
7. Purge runs at app start and once per day while the app is open, not on screen mount. It also deletes attachment files and sketches of purged notes.
8. Tags. Stored lowercase, spaces become hyphens, leading # removed, no length limit. Merge tags that normalise to the same text. Counts exclude binned notes. Tag chips wrap.
9. Header sub line "n notes" or "1 note", live. The Today tab row reads the same selector `noteCount` from `src/lib/stats.ts`, never its own filter.
10. Loading and error. Local data, no spinner. If the store fails to hydrate show "Can't open your notes." with Try again and Export what's left (P4). 
11. Offline works. P2 shows a small "Syncing" dot only while pushing.
12. Accessibility. Folder tile label "Ideas, 5 notes" (exists, `parts.tsx:110`). Search has a clear button with a label (exists). Tag chips are links with the tag as the label.
13. Edge cases. 5000 notes: search uses a cached lowercase haystack per note keyed by `updatedAt`, first results in under 100 ms. Folder with 60 character name wraps in the tile (tile grows). A tag with an emoji is allowed. Locale: counts use `Intl.PluralRules`.

**Data model**: `Folder`, `Note` above.

**Dependencies**: notes store, `src/lib/stats.ts`, `expo-file-system` (purge files), settings `demo`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Notes-01 | P1 | component | Empty store | Render | "Nothing here yet." and "New note" show, Ideas tile shows 0 |
| SQUAD-Notes-02 | P1 | unit | Demo off, fresh install | Read the store | Zero notes, one folder (Ideas) |
| SQUAD-Notes-03 | P1 | component | 3 live notes, 2 binned | Render | Header "3 notes", bin trail "2" |
| SQUAD-Notes-40 | P1 | component | 4 notes | Render landing | Recent lists the 3 newest; tap opens one |
| SQUAD-Notes-04 | P1 | unit | Note "Dal makhani" | `matches(n, 'makh')` | True |
| SQUAD-Notes-05 | P1 | unit | Locked note body contains "locker" | `matches(n, 'locker')` | False, title match only |
| SQUAD-Notes-06 | P1 | component | Typing 6 characters in 200 ms | Observe | Search runs once, 150 ms after the last key |
| SQUAD-Notes-07 | P1 | component | Match in the middle of a long text | Render result | Sub line is a snippet with the term in bold |
| SQUAD-Notes-08 | P1 | component | Long press a folder tile | Choose Rename | Sheet with a field, Save renames, notes keep their folder |
| SQUAD-Notes-09 | P1 | component | Delete a folder with 3 notes | Confirm | Notes show under All notes with no folder, folder tombstoned |
| SQUAD-Notes-10 | P1 | component | Long press Ideas | Open sheet | Rename and Delete are not offered |
| SQUAD-Notes-11 | P1 | unit | Tags "Work", " work ", "#work" | `normTag` | All become "work" |
| SQUAD-Notes-12a | P1 | unit | Folder tile | `tiltOf(id)` | Same id gives the same angle, never beyond 1.5 degrees (`notes/tilt.ts`) |
| SQUAD-Notes-12 | P1 | unit | Note binned 31 days ago | `purge()` at startup | Note, its attachments and sketch are removed |
| SQUAD-Notes-13 | P1 | unit | Binned note 29 days old | `purge()` | Kept |
| SQUAD-Notes-14 | P1 | component | Shared row in P1 | Render | Row not shown |
| SQUAD-Notes-15 | P1 | unit | 5000 notes | Search "zzz" with a warm cache | Under 100 ms |
| SQUAD-Notes-16 | P1 | e2e (Playwright) | Fresh install | Tap New note, type "Hello", go back | Notes shows 1 note and search "hell" finds it |
| SQUAD-Notes-17 | P1 | component | 2x font, folder named 60 characters | Render | Tile grows, name fully visible |
| SQUAD-Notes-18 | P1 | unit | `noteCount` selector | Add and bin a note | Value follows, Today row text matches |
| SQUAD-Notes-19 | P2 | component | 2 notes with `sharedWith` | Render | Shared row trail "2" |
| SQUAD-Notes-20 | P1 | component | Screen reader on | Focus a tag chip | Label is the tag, role link, target at least 44 |

### NoteList (`src/app/NoteList.tsx`)

- Purpose: A folder, smart folder, tag or the bin, as a list or gallery.

**Works today**
- Folder, `checklists`, `shared`, `deleted` and `#tag` filters (`NoteList.tsx:24-39`). Pinned section then day buckets (`NoteList.tsx:43-51`).
- List and Gallery toggle persists (`store.ts:185-186`). Locked rows ask for the fingerprint (`parts.tsx:76-82`).
- "Gone in n days" sub line in the bin (`format.ts:63`).

**Fake or broken today**
- Unknown folder id shows every note under "All notes" (`NoteList.tsx:24-26,35`).
- Tapping a binned note restores it at once (`NoteList.tsx:41`). No read-only preview, no delete forever, no empty bin (`store.ts:178` unused).
- Sort fixed at newest edit first, sub line "Newest first" (`NoteList.tsx:38,55`).
- Gallery tiles fixed 138 high, long titles cut (`parts.tsx:122-130`).
- Day buckets use ms math (`format.ts:20,29-30`).
- No new subfolder, no select and move many, no pin from the list.
- Header "+" for a tag or smart folder list opens a note with no folder (`NoteList.tsx:56`), and for a tag list it does not add the tag.

**Spec for real behaviour**
1. Unknown or deleted folder id shows "This folder isn't here." with Back to Notes. Never fall back to all notes.
2. Sort menu in the header sub line, a text button "Newest edited" that opens a sheet: Newest edited, Oldest edited, Newest created, Title A to Z. Persist per list kind. Sub line shows the active choice. Pinned stay on top.
3. Bin. Rows open a read-only preview (NoteEdit in a `readOnly` mode with a banner "In the bin. Gone in 12 days.") with two buttons Restore and Delete forever. Delete forever confirms: "Delete forever? This can't be undone." Header action "Empty bin" confirms the same way and shows the count. Restore returns the note to its folder, or to No folder if the folder is gone.
4. Row swipe (list view): left swipe in normal lists = Bin with undo toast, right swipe = Pin. In the bin: Restore and Delete forever. Swipe actions also exist as a long press menu for accessibility.
5. Gallery tile: minimum height 138, grows with text, title wraps. Two columns up to 600 dp wide, three above.
6. Section buckets by calendar day: Today, Last 7 days (days 1 to 7 ago), Last 30 days, then month names of this year, then years. Computed with `Date` day arithmetic, not milliseconds. Month and year names use the locale.
7. Header "+" creates a note with the current folder or tag already applied (`?folder=` or `?tag=`).
8. Search field filters inside the list with the same snippet rule as Notes. Search state clears when leaving.
9. Empty copy. Normal list: "No notes here yet." Search: "No notes match." Bin: "The bin is empty." Checklists smart folder: "No open checklists." Tag: "Nothing tagged #{tag}."
10. Performance. Lists over 100 rows use `FlashList` or `FlatList` with section headers, not `Group` with all rows mounted.
11. Locked notes. Rows show the lock icon and the sub line "Opens with your phone lock" (see NoteEdit). Opening asks first. A failed or cancelled prompt stays on the list.
12. Accessibility. Each row label: title, sub line, date, "pinned" or "locked". Sort button is a button with state. Gallery tiles have labels like rows. Swipe actions have an accessible alternative.
13. Edge cases. 500 pinned notes: Pinned section collapses after 10 with "Show all". Note with an empty title and empty body shows "New note". Two notes edited in the same millisecond keep a stable order by `id`. A tag containing regex characters works because matching is plain text.

**Data model**: `Note`, `Folder`. `view` and `sort` live in a small `notesUi` slice (device only, never synced).

**Dependencies**: notes store, `@shopify/flash-list` (P4, optional), toast helper.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-NoteList-01 | P1 | component | `f` is a deleted folder id | Render | "This folder isn't here." |
| SQUAD-NoteList-02 | P1 | unit | 3 notes with different edit times | Sort "Oldest edited" | Order reversed, pinned still first |
| SQUAD-NoteList-03 | P1 | unit | Sort chosen in a folder | Reopen | Same choice remembered |
| SQUAD-NoteList-04 | P1 | component | Bin with 2 notes | Tap one | Read-only preview with banner, note is still in the bin |
| SQUAD-NoteList-05 | P1 | component | Preview open | Tap Restore | Note leaves the bin and opens editable |
| SQUAD-NoteList-06 | P1 | component | Preview open | Tap Delete forever, confirm | Note and its files are destroyed |
| SQUAD-NoteList-07 | P1 | component | Bin with 3 notes | Empty bin, confirm | Bin empty, copy "The bin is empty." |
| SQUAD-NoteList-08 | P1 | component | Restoring a note whose folder was deleted | Restore | Note has no folder |
| SQUAD-NoteList-09 | P1 | unit | Zone `America/New_York`, now is 1 Nov 2026 02:30 right after DST end, note edited 7 calendar days ago | `sectionOf` | "Last 7 days" |
| SQUAD-NoteList-10 | P1 | unit | Note edited 8 calendar days ago | `sectionOf` | "Last 30 days" |
| SQUAD-NoteList-11 | P1 | component | Gallery, title of 120 characters | Render | Tile grows, title fully visible |
| SQUAD-NoteList-12 | P1 | component | Tag list `#work` | Tap "+" | New note starts with tag "work" |
| SQUAD-NoteList-13 | P1 | component | Folder list | Tap "+" | New note starts in that folder |
| SQUAD-NoteList-14 | P1 | component | Swipe a row left | Release | Note binned and toast "Moved to bin. Undo" |
| SQUAD-NoteList-15 | P1 | component | After swipe | Tap Undo | Note back in place |
| SQUAD-NoteList-16 | P1 | component | Locked note row | Tap, prompt cancelled | Stays on the list |
| SQUAD-NoteList-17 | P1 | component | Screen reader on | Focus a pinned locked row | Label includes "pinned" and "locked" |
| SQUAD-NoteList-18 | P1 | component | 600 notes | Render | Virtualised, under 30 mounted rows |
| SQUAD-NoteList-19 | P1 | e2e (Playwright) | Two notes, one binned via menu | Open bin, Restore | Note returns to All notes |
| SQUAD-NoteList-20 | P1 | component | Empty tag list | Render | "Nothing tagged #work." |

### NoteEdit (`src/app/NoteEdit.tsx`)

- Purpose: The editor. Text styles, checklists, tables, attachments, links, find, tags, move, share, lock.

**Works today**
- Title, text blocks with Title, Heading, Body and Mono, marks, lists, collapse (`NoteEdit.tsx:279-298`, `src/features/notes/editor.tsx:14-100`).
- Checklists with tick, haptic, Enter adds an item, Backspace on empty removes (`editor.tsx:104-127`, `NoteEdit.tsx:161-169`).
- Tables with add row, add column (`editor.tsx:140-178`).
- Photo, camera, file, audio recording and playback, note links, long press to remove with a confirm on native (`NoteEdit.tsx:173-190`, `editor.tsx:181-250`).
- Find in note with a count (`NoteEdit.tsx:214-219,234-242`). Pin, lock, move, tags, share, Copy for AI (`NoteEdit.tsx:195-210,329-367`).
- Empty new notes are dropped (`NoteEdit.tsx:78-81`). Bin and lock states (`NoteEdit.tsx:88-110`).

**Fake or broken today**
- Scan document and Scan text open the camera (`NoteEdit.tsx:303-304`). Export PDF shares Markdown (`NoteEdit.tsx:201-205`).
- Attachments use cache uris (`NoteEdit.tsx:182,186`, `recorder.tsx:31-32`).
- Auto save writes the whole notes array on every keystroke (`store.ts:162-165`) and "Saved" is not tied to the write (`format.ts:35-40`).
- Delete has no toast or undo, label says Delete (`NoteEdit.tsx:211,340`).
- Bold, italic and the rest are per block and Enter stays in the block (`editor.tsx:49-65,84-92`). List markers are real characters and numbering goes stale (`editor.tsx:33-37`).
- Copy for AI doubles list markers (`format.ts:79-80`).
- No checklist reorder, no move done down, Untick all is a long press (`NoteEdit.tsx:268`).
- Table: no delete row or column, Remove table has no confirm on any platform (`editor.tsx:149`).
- Lock label "Fingerprint", relock never, no encryption, no warning on phones without a lock (`parts.tsx:63-73`, `NoteEdit.tsx:97-110`).
- Link picker shows 8 results, searches locked bodies (`NoteEdit.tsx:83`).
- Find has a count but no next or previous and does not scroll to the match (`NoteEdit.tsx:234-242`).
- One sketch only and it renders at the end of the note whatever the order (`NoteEdit.tsx:252`).
- No "make a task", no sort or share to squad, no word count, no earlier versions.
- Web file removal has no confirm (`editor.tsx:195`). Opening a file uses `Linking.openURL` on a file uri (`editor.tsx:232`), which Android blocks for file scheme uris (use a content uri via sharing).

**Spec for real behaviour**
1. Create lazily. Opening "New note" does not write a record. The first change (a character, a block, a tag) creates it. No cleanup effect is needed. An empty note is never stored.
2. Auto save. Edits update in memory at once and persist after 500 ms of quiet, on blur, on route leave and on `AppState` background. The meta line shows "Saving" while a write is pending, "Saved just now." or "Saved 9:12 pm." after `persist` resolves and "Not saved. Storage is full." with a Retry when the write fails. Time formats follow the locale.
3. Title. First line of the body becomes the title while the title is empty (exists). With no text the list shows "New note".
4. Blocks. Enter in a text block splits it into a new block that inherits `list` (not `style` for Title and Heading, which return to Body). Backspace at the start of a block merges with the previous text block. Marks apply to the block, which is now a paragraph. Inline formatting inside a paragraph is out of scope for P1 (Open questions). The sheet labels read "This paragraph" under the Text style title.
5. Lists. A block with `list` renders its own marker, never stores it in `text`. Numbers count the consecutive numbered blocks. Markdown and Share export the marker once. Quote renders the bar.
6. Checklists. Drag handle on press and hold reorders items. "Move ticked to bottom" is a switch in the "This note" sheet (`doneToBottom`), off by default. "Untick all" becomes a chip in the Text style sheet with the confirm "Untick every item?" The long press shortcut stays as an extra. Deleting the last item removes the block with an undo toast.
7. Tables. Chips when a table is focused: Add row, Add column, Delete row, Delete column, Remove table. Remove table asks "Remove this table?" with Remove and Keep. Delete row or column on a one row or one column table is disabled.
8. Attachments. On pick, copy the file into `documentDirectory/notes/{noteId}/{attachmentId}.{ext}` and store an `Attachment`. Photos are resized to 2048 px on the long side at quality 0.8. A file over 25 MB is rejected with "That file is over 25 MB." Opening a file shares it through the system sheet or opens it with a content uri via `expo-sharing`, so it works on Android 7 and up. If the file is missing show "This file isn't on this phone." (P2: "This file is on another phone."). Removing an attachment asks first on every platform, and deletes the file after the undo window.
9. Scan. P1 removes both Scan chips. P3 adds "Scan document" (ML Kit document scanner, multi page, saves a PDF attachment with the pages) and "Scan text" (ML Kit text recognition, inserts a text block and stores `ocrText` on the attachment so search finds it). Camera denial shows "Camera is off. Allow it in settings." with Open settings.
10. Audio. Recording stays as is, with these additions: the file is copied into the note folder, the sheet warns at 10 minutes and stops at 30, an interruption (call, another app taking the mic) stops and keeps what was recorded, and playback shows a seek bar. Mic denial text exists (`recorder.tsx:18`) and gains an Open settings button.
11. Links. The picker lists all live notes, searched by title and body, 8 at a time with "Show more". Locked notes match by title only. A link to a binned or deleted note shows "Deleted note" (exists). Long press removes with confirm.
12. Find in note. Count, plus Previous and Next buttons that scroll to and ring the active match. Case insensitive. Empty query shows no count.
13. Move and tags. Move lists folders with nesting, New folder inline (exists). Tag sheet suggests tags from live notes only, normalises input like Notes, lets the user remove a tag by tapping a selected chip (exists) and shows the chip count.
14. Make a task. New chip "Make a task" in the "This note" sheet. It creates a Todo through `useTasks.addTodo` with the note title, steps from the first checklist (ticked items done) and a `noteId` back reference, then shows "Task made. Open it" with a link to Tasks. A second tap says "Already a task" and opens it. "Make a goal" (owner decision) does the same for Goals.
15. Share and export. Share sends Markdown text (exists). Copy for AI prefixes the existing sentence (exists) and warns before copying a locked note: "This note is locked. Copy anyway?" Export PDF is hidden in P1. In P3 it renders HTML (text, checklists, tables, images, sketches as inline SVG) with `expo-print` and shares the PDF with `expo-sharing`. Web uses `window.print()` on a print stylesheet that hides the toolbar.
16. Lock. Copy changes to "Opens with your phone lock." and the chip to "Lock". Locking needs a device credential: if the phone has none, show "Set a screen lock on your phone first." and do not lock (today it locks and opens freely, `parts.tsx:68-70`). An unlocked note relocks when the app goes to background for more than 30 seconds or on the next launch. Unlocked state is in memory only. P2: the body of a locked note is encrypted with a note key derived from the vault key, so it is encrypted at rest and in sync, and only the title is searchable.
17. Delete. The chip reads "Move to bin". It shows the toast "Moved to bin. Undo" for 6 seconds and returns to the list. Pinned state clears (exists).
18. Read only. In the bin preview all inputs are disabled and the toolbar is replaced by Restore and Delete forever.
19. Keyboard. The toolbar sits above the keyboard. On Android 15 edge to edge (SDK 58) `KeyboardAvoidingView behavior="padding"` can double the inset, so use `react-native-keyboard-controller` or test on a device and pick one path (Phase P1 task).
20. Sketch blocks. The toolbar "Sketch" button adds a new sketch block at the cursor and opens NoteDraw for it. Existing sketches render in place and open on tap. Many sketches per note are allowed.
21. Large notes. A note with 5000 lines stays editable because each paragraph is a block. Typing latency under 50 ms on a mid range phone. Notes over 1 MB of text warn: "This note is very large. It may sync slowly."
22. Offline and P2 sync. Per note record. Conflict rule: last write wins per note, the previous version stays on the server for 30 days (SCOPE). A row "Earlier version" in the "This note" sheet restores it (owner approval, no artboard).
23. Accessibility. Every toolbar button has a label (exists). Sheets move focus to their title when opened and back to the toolbar when closed. Check items announce "Checklist item, ticked". Drag reorder has Move up and Move down actions. The meta line is a live region only for failure.
24. Edge cases. Title of 200 characters wraps. A pasted 10 MB string is cut at 1 MB with a warning. Two taps on Move to bin do one bin. Rotating keeps the focused block. Right to left text aligns right. A note opened from a notification or link that was destroyed shows "This note isn't here."

**Data model**: `Note`, `Block`, `Attachment`, `Sketch`, `Folder` above. Todo gains `noteId?: string` (tasks owner).

**Dependencies**: `expo-file-system`, `expo-image-manipulator`, `expo-sharing`, `expo-print` (P3), an ML Kit document scanner and text recognition module (P3, chosen in a one day spike, may need a local Expo module), `react-native-draggable-flatlist` or Reanimated based drag (P1), `expo-audio`, `expo-clipboard`, `expo-local-authentication`, tasks store, toast helper.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-NoteEdit-01 | P1 | component | Open New note | Do nothing and leave | No note record exists |
| SQUAD-NoteEdit-02 | P1 | component | Open New note | Type "a" | One note exists with that text |
| SQUAD-NoteEdit-03 | P1 | component | Typing 10 keys over 200 ms | Wait 500 ms | One persist call |
| SQUAD-NoteEdit-04 | P1 | component | Persist rejects | Wait | Meta line "Not saved. Storage is full." with Retry |
| SQUAD-NoteEdit-05 | P1 | component | Persist resolves | Wait | Meta line "Saved just now." |
| SQUAD-NoteEdit-06 | P1 | unit | App goes to background with pending text | `AppState` change | Flush is called |
| SQUAD-NoteEdit-07 | P1 | component | Cursor mid block, press Enter | Type | Two blocks exist, second inherits list kind |
| SQUAD-NoteEdit-08 | P1 | component | Second block empty at start | Backspace | Merges into the previous block |
| SQUAD-NoteEdit-09 | P1 | unit | Bullets block "Milk" | `toMarkdown` | "- Milk" once |
| SQUAD-NoteEdit-10 | P1 | unit | Numbers blocks "A" and "B" | `toMarkdown` | "1. A" and "2. B" |
| SQUAD-NoteEdit-11 | P1 | component | Bold on paragraph 2 only | Render | Paragraph 1 is not bold |
| SQUAD-NoteEdit-12 | P1 | component | Checklist of 3 | Drag item 3 to top | Order 3, 1, 2 |
| SQUAD-NoteEdit-13 | P1 | component | `doneToBottom` on, tick item 1 | Wait | Item 1 moves below unticked items |
| SQUAD-NoteEdit-14 | P1 | component | 2 ticked items | Tap Untick all, confirm | Both unticked |
| SQUAD-NoteEdit-15 | P1 | component | Table focused | Delete row | One row removed, last row disabled |
| SQUAD-NoteEdit-16 | P1 | component | Table focused | Remove table | Confirm shows, Keep leaves it |
| SQUAD-NoteEdit-17 | P1 | component | Pick a photo (cache uri) | Confirm | File copied under `notes/{noteId}/`, block references the attachment |
| SQUAD-NoteEdit-18 | P1 | component | Pick a 30 MB file | Confirm | "That file is over 25 MB." and no block |
| SQUAD-NoteEdit-19 | P1 | component | Attachment file missing | Tap it | "This file isn't on this phone." |
| SQUAD-NoteEdit-20 | P1 | component | Attach sheet | Render | No Scan document, no Scan text chip |
| SQUAD-NoteEdit-21 | P1 | component | Note sheet | Render | No Export PDF chip |
| SQUAD-NoteEdit-22 | P1 | e2e (Maestro) | Android emulator, mic allowed | Record 3 s, stop, play | Audio row shows 0:03 and plays |
| SQUAD-NoteEdit-23 | P1 | component | Mic denied | Open recorder | Message plus Open settings button |
| SQUAD-NoteEdit-24 | P1 | component | Interruption during recording | Event | Recording stops and the clip is kept |
| SQUAD-NoteEdit-25 | P1 | component | 20 notes | Open Link a note | 8 shown and "Show more" |
| SQUAD-NoteEdit-26 | P1 | unit | Locked note body "bank" | Link search "bank" | Not matched |
| SQUAD-NoteEdit-27 | P1 | component | Find "milk" with 3 matches | Press Next three times | Scrolls to each, wraps to first |
| SQUAD-NoteEdit-28 | P1 | component | Note with a checklist | Tap Make a task | Todo created with steps and `noteId`, toast with link |
| SQUAD-NoteEdit-29 | P1 | component | Already made a task | Tap again | "Already a task" |
| SQUAD-NoteEdit-30 | P1 | component | Phone has no screen lock | Tap Lock | "Set a screen lock on your phone first." and note not locked |
| SQUAD-NoteEdit-31 | P1 | component | Locked note unlocked, app backgrounded 31 s | Return | Asks to unlock again |
| SQUAD-NoteEdit-32 | P1 | component | Locked note | Tap Copy for AI | "This note is locked. Copy anyway?" |
| SQUAD-NoteEdit-33 | P1 | component | Tap Move to bin | Wait | Toast with Undo, note binned |
| SQUAD-NoteEdit-34 | P1 | component | Toast shown | Tap Undo | Note restored and the editor stays open |
| SQUAD-NoteEdit-35 | P1 | component | Note in bin, opened from a link | Render | Read only banner with Restore and Delete forever |
| SQUAD-NoteEdit-36 | P1 | component | 2x font and 200 character title | Render | Title wraps, toolbar intact |
| SQUAD-NoteEdit-37 | P1 | component | Screen reader | Open a sheet | Focus moves to the sheet title, close returns it to the toolbar |
| SQUAD-NoteEdit-38 | P1 | component | Checklist item | Read label | "Checklist item, ticked" |
| SQUAD-NoteEdit-39 | P1 | e2e (Playwright) | Fresh install | Create note, add checklist, tick, add tag, move to a new folder | Notes shows the folder with 1 note and the tag chip |
| SQUAD-NoteEdit-40 | P1 | component | 5000 line paste | Paste | Cut at 1 MB with a warning, typing stays responsive |
| SQUAD-NoteEdit-41 | P1 | component | Two sketches | Render | Both show in place, in block order |
| SQUAD-NoteEdit-42 | P1 | e2e (Maestro) | Android 15 emulator | Focus a block | Toolbar sits above the keyboard with no double gap |
| SQUAD-NoteEdit-43 | P3 | e2e (Maestro) | Camera allowed | Scan text on a printed page | A text block appears and search finds a word from it |
| SQUAD-NoteEdit-44 | P3 | unit | Note with image, table, sketch | `toHtml` | Contains img, table and svg elements |
| SQUAD-NoteEdit-45 | P3 | e2e (Maestro) | Export PDF | Run | Share sheet opens with a `.pdf` file |
| SQUAD-NoteEdit-46 | P2 | unit | Locked note | Sync push | Body field is ciphertext and the title is not searchable on the server |
| SQUAD-NoteEdit-47 | P2 | unit | Two phones edit offline, B later | Sync both | B wins and A's version is kept 30 days |
| SQUAD-NoteEdit-48 | P2 | component | Note has a file from another phone | Tap it | "This file is on another phone." |

### NoteDraw (`src/app/NoteDraw.tsx`)

- Purpose: Full screen sketch with Pen, Marker, Eraser and Ruler.

**Works today**
- Finger drawing with smooth curves, four tools, Undo (`src/features/notes/sketch.tsx:65-116`, `NoteDraw.tsx:34`).
- Strokes in a 358 by 560 space that scales to fit (`sketch.tsx:8-9`).
- Starts from a note or from scratch (`NoteDraw.tsx:19-31`).

**Fake or broken today**
- A note titled "Sketch" is created on mount (`NoteDraw.tsx:24-31`), kept if you leave without drawing.
- One sketch per note (`store.ts:32`), stored in the notes blob. Every stroke persists everything (`NoteDraw.tsx:41`).
- Eraser paints white (`sketch.tsx:14-19`) so data grows and erased areas stay as strokes. In a note with white paper only. Undo removes the eraser stroke, not what it hid, which is correct, but a long session grows without bound.
- No redo, no colours, no sizes, no clear. Header cannot rename.
- "Sketch" text is searchable for every drawing (`format.ts:107`).
- Heavy paths: no point simplification beyond rounding.

**Spec for real behaviour**
1. Create on first stroke. Opening NoteDraw from a note with a `sketchId` edits it. Opening with no id creates nothing until the first pointer up. Leaving with no strokes leaves no record.
2. Records. A `Sketch` record per drawing, strokes in their own record or file. Autosave 500 ms after the last stroke and on leave. The notes list does not rewrite.
3. Tools. Pen, Marker, Eraser, Ruler as on the artboard. Eraser removes whole strokes that its path touches (vector erase) instead of painting white. Ruler draws a straight line from press to release.
4. Undo and Redo. Undo (artboard) keeps working. Redo appears after an undo as a second round button next to Undo (owner approval). History holds 100 steps.
5. Colours and sizes. P1 keeps the four fixed inks from the artboard. A colour and width picker is a follow up that needs an artboard (Open questions).
6. Simplify. On pointer up reduce points with a 0.6 unit tolerance (Ramer Douglas Peucker). Cap a sketch at 5000 strokes and show "This sketch is full." at the cap.
7. Header. Title is the note title (or "Sketch" when the note is new), sub line "Sketch". Back goes to the note if one exists, else to Notes. Tapping the title renames the note.
8. Share. A "Share as image" action in the header menu renders the sketch to PNG (`react-native-view-shot` or `Svg.toDataURL`) on a white background and shares it.
9. Dark mode. The paper stays white by design. Strokes stay dark ink. The canvas has a visible border in dark mode so it reads as a page.
10. Search. A note with a sketch no longer matches the word "sketch". Sketch only notes show the sub line "Sketch" (exists).
11. Accessibility. The canvas has a label "Drawing canvas" (exists). The tool row is a radio group (exists). Undo is disabled with state when empty. Drawing is not possible by screen reader, so provide an Add photo of a drawing alternative in NoteEdit (already via Photo).
12. Edge cases. Rotating the phone keeps the drawing because coordinates are in sketch space. Palm touches: only one pointer draws. Low memory: strokes are saved before the app is killed on background. A very fast scribble of 2000 points becomes under 200 after simplification.

**Data model**: `Sketch` above. The stroke type is unchanged.

**Dependencies**: `react-native-svg`, `react-native-view-shot` (share image), `expo-sharing`, notes store.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-NoteDraw-01 | P1 | component | Open from scratch | Leave without drawing | No note and no sketch record |
| SQUAD-NoteDraw-02 | P1 | component | Open from scratch | Draw one stroke | One note titled "Sketch" and one sketch record |
| SQUAD-NoteDraw-03 | P1 | component | Stroke finished | Wait 500 ms | Sketch persists, notes list not rewritten |
| SQUAD-NoteDraw-04 | P1 | unit | Eraser path crosses stroke 2 | Pointer up | Stroke 2 removed, strokes 1 and 3 kept |
| SQUAD-NoteDraw-05 | P1 | component | 3 strokes | Undo then Redo | 2 strokes then 3 strokes |
| SQUAD-NoteDraw-06 | P1 | unit | 2000 point path | `simplify` | Under 200 points and max deviation under 0.6 |
| SQUAD-NoteDraw-07 | P1 | unit | 5000 strokes | Draw another | Rejected with "This sketch is full." |
| SQUAD-NoteDraw-08 | P1 | unit | Note has a sketch and no text | `matches(n, 'sketch')` | False |
| SQUAD-NoteDraw-09 | P1 | component | Ruler tool | Press and drag | One straight stroke |
| SQUAD-NoteDraw-10 | P1 | component | Two sketches in one note | Open the second | Edits only the second |
| SQUAD-NoteDraw-11 | P1 | component | Empty sketch | Render | Undo disabled with state |
| SQUAD-NoteDraw-12 | P1 | e2e (Maestro) | Draw, back, reopen | Reopen the note | Sketch shows and opens on tap |
| SQUAD-NoteDraw-13 | P1 | e2e (Playwright) | Pointer events on the canvas | Draw a line | Sketch block appears in the note |
| SQUAD-NoteDraw-14 | P3 | e2e (Maestro) | Share as image | Run | Share sheet opens with a PNG |

Shared types for the three calendar screens:

```ts
type EventKind = 'Plan' | 'Flight' | 'Day off'
type RepeatKind = 'Never' | 'Every day' | 'Every week' | 'Every month' | 'Every year'
type RemindChoice = 'None' | 'At the time' | '1 hour before' | 'Evening before' | 'Morning of'
type CalEvent = Meta & {
  kind: EventKind, title: string,
  date: string,                       // 'YYYY-MM-DD' in `tz`, or the phone zone when tz is null
  time: number | null,                // minutes after local midnight, null = all day
  tz: string | null,                  // IANA, set for flights, null = floating (follows the phone)
  repeat: RepeatKind, exdates: string[],      // days removed from a repeating series
  remind: RemindChoice,
  vaultDocId: string | null, note?: string,
}
type FastBasis =
  | { type: 'tithi', tithis: number[], at: 'sunrise' | 'evening' }
  | { type: 'weekday', day: number }
  | { type: 'date', date: string }
type Have = 'Fruit' | 'Water' | 'No water'
type FastRule = Meta & {
  name: string, basis: FastBasis, have: Have, meal?: string,
  remind: 'The evening before' | 'None',
}
type FastDate = Meta & { ruleId: string, computed: string, date: string, confirmedAt: number | null }
```
`FastDate` replaces `confirmed[]` and `moved{}` on the rule (`src/features/calendar/store.ts:41-45`) with one record per occurrence that the user has touched. Computed dates the user has not touched need no record.

### Calendar (`src/app/Calendar.tsx`)

- Purpose: Month grid and the list of plans, flights, days off and fasts for the month.

**Works today**
- Month grid with dots, swipe to change month (`Calendar.tsx:39-42,85`, `src/features/calendar/parts.tsx:15-80`).
- List rows for events and fast days, flights link to Vault (`Calendar.tsx:44-74`).
- Fast rows show "Confirm" until confirmed and open Fast (`Calendar.tsx:56-71`).
- Repeats: day, week, month, year (`calendar/store.ts:110-127`).
- Empty month note (`Calendar.tsx:86`).

**Fake or broken today**
- Seeded flight and office holiday (`calendar/store.ts:129-139`), seeded fast rules, seeded medicine.
- No edit, no delete for events (`Calendar.tsx:50-52`).
- Swipe only, no arrows, no day tap, no "add on this day" (`Calendar.tsx:39-42`, `parts.tsx:69-73`).
- Current month hides past rows but keeps their dots (`Calendar.tsx:76-80`).
- Header shows the month with no year for this year, with no way to see which year after swiping to January (`Calendar.tsx:84`, it shows the year only when different).
- Monday first, 12 hour time, English names (`parts.tsx:8,39`, `dates.ts:45-51`).
- Birthdays and anniversaries from Squad are not shown (SCOPE: "special days"). Tasks due are not shown.
- "Ticket in your vault" shows for any flight (`Calendar.tsx:16`).
- Monthly on the 31st skips short months, yearly 29 Feb vanishes (`store.ts:122-123`).
- Fast reminder sync only runs here (`Calendar.tsx:35-37`).
- Whole list recomputes the tithi for three months on every render of a changed `fasts` array (`store.ts:82-96`), 90 trig evaluations per rule. Fine today, slow with many rules.

**Spec for real behaviour**
1. First run. No events and no fasts. Empty month: title "Nothing planned this month." with an "Add event" button. The old second sentence ("Swipe the month to look around.") is dropped because arrows now exist.
2. Header. Month name, and the year always shown when not the current year, and in January and December for context ("December 2026"). Right action "Add event" opens EventAdd with the selected day. Left arrows: Previous month and Next month buttons (44 pt) beside the title, plus a "Today" button when away from the current month. Swipe still works.
3. Day tap. Tapping a day selects it (ring) and the list shows only that day's items with a heading "Fri, 11 December". Tap again or the "Show month" chip returns to the month list. The EventAdd button passes `date`.
4. Dots. A dot for every day with at least one item, in the same view as the list rule. Past days in the current month still show items under "Earlier this month (n)" collapsed. Dots match what the list can show.
5. Sources, in order inside a day: all day items, then timed items by time. Sources: events, fast days, birthdays and anniversaries of Squad people (rows "Asha's birthday", sub line "Turns 27" when the year is known, tap opens Person), and nothing else in P1. Tasks and reminders stay on Today (Open questions). Festival dates are not shipped.
6. Event rows open EventAdd in edit mode. Fast rows open Fast. Birthday rows open Person. The Flight row with a ticket opens that vault document, without one it opens EventAdd. Sub line "Ticket in your vault" only when `vaultDocId` is set.
7. Repeats. `Every month` on a day that is missing in a month (29, 30, 31) clamps to the last day of that month. `Every year` on 29 Feb falls on 28 Feb in non leap years. Occurrence generation is a pure function `occurrencesInRange(event, from, to)` that respects `exdates` and handles ranges, so Today and Brief use the same code.
8. Locale. First weekday from `Localization.getCalendars()[0].firstWeekday`. Clock from `uses24hourClock`. Month and weekday names from `Intl.DateTimeFormat(locale)`. The weekday header letters follow the locale.
9. Time zones. A floating event shows at its clock time in the phone's zone. An event with a `tz` that differs from the phone's shows its time in the phone's zone with the original in the sub line, e.g. "7:20 am Mumbai time". DST: an event at 02:30 on a spring forward day shows at 03:30 and rings once. An event at 01:30 on a fall back day rings once, at the first 01:30.
10. Fast reminder sync. Called from app start and after any fast or notification change, never from this screen. See Fast.
11. Performance. Fast day computation is cached per rule, year and month in memory and invalidated when the rule changes. Three month window per rule computed lazily.
12. Loading and error. Local data, no spinner. If a rule fails to compute (bad basis) its row shows "Can't work this one out" with a link to Fast instead of crashing.
13. Offline works. P2: events sync as per record with `updatedAt`, last write wins, a series edit rewrites one record.
14. Accessibility. The grid cells are buttons with labels "Friday 11 December, 2 items" and a selected state. Month arrows have labels "Previous month" and "Next month". Swipe is never the only path. Rows read "Flight to Mumbai, Monday 14 December, 7:20 am, ticket in your vault".
15. Edge cases. 200 events in a month: list virtualised. Year 2100 and 1900 render. An event dated 29 Feb 2028 repeating yearly is in the grid on 28 Feb 2027. A user in a zone with a half hour offset sees correct times. Midnight rollover while the screen is open: "today" and the ring update at 00:00 via a timer set to the next midnight.

**Data model**: `CalEvent`, `FastRule`, `FastDate` above.

**Dependencies**: `expo-localization`, calendar store, squad store (birthdays), vault (document open), `src/lib/time.ts` (P4 shared helper to replace six copies, today in `calendar/dates.ts`, `today/dates.ts`).

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Calendar-01 | P1 | component | Empty store | Render | "Nothing planned this month." and "Add event" |
| SQUAD-Calendar-02 | P1 | component | Fresh install | Render | No seeded events or fasts |
| SQUAD-Calendar-03 | P1 | component | Viewing December | Tap Next month | January shows with the year in the header |
| SQUAD-Calendar-04 | P1 | component | Away from this month | Render | "Today" button shows and returns to this month |
| SQUAD-Calendar-05 | P1 | component | Two events on 14 Dec | Tap day 14 | List shows only those two, heading "Mon, 14 December" |
| SQUAD-Calendar-30 | P1 | component | Day with an event | Select day, Add to this day | EventAdd opens on that date |
| SQUAD-Calendar-06 | P1 | component | Day selected | Tap Add event | EventAdd opens with `date` set to that day |
| SQUAD-Calendar-07 | P1 | component | Event on 3 Dec, today is 10 Dec | Render | List starts at today, "Earlier this month (1)" collapsed, dot on the 3rd |
| SQUAD-Calendar-08 | P1 | component | Person with birthday 12 Dec | Render December | Row "Asha's birthday" and a dot on the 12th |
| SQUAD-Calendar-09 | P1 | component | Birthday row | Tap | Person opens |
| SQUAD-Calendar-10 | P1 | component | Event row | Tap | EventAdd opens in edit mode |
| SQUAD-Calendar-11 | P1 | component | Flight with no `vaultDocId` | Render | Sub line is "Flight" |
| SQUAD-Calendar-12 | P1 | component | Flight with `vaultDocId` | Render | Sub line "Ticket in your vault" and tap opens that document |
| SQUAD-Calendar-13 | P1 | unit | Monthly event on 31 Jan | `occurrencesInRange` for April | 30 April |
| SQUAD-Calendar-14 | P1 | unit | Yearly event 29 Feb 2028 | Range in 2027 | 28 Feb 2027 |
| SQUAD-Calendar-15 | P1 | unit | Weekly event with an `exdate` | Range | That day is missing |
| SQUAD-Calendar-16 | P1 | unit | Phone locale `en-US` and `en-GB` | `firstWeekday` | Sunday and Monday |
| SQUAD-Calendar-17 | P1 | unit | 24 hour clock on | `fmtTime(19*60+30)` | "19:30" |
| SQUAD-Calendar-18 | P1 | unit | Event 02:30 on a spring forward day in `America/New_York` | Occurrence instant | 03:30 local and one ping |
| SQUAD-Calendar-19 | P1 | unit | Event 01:30 on a fall back day | Occurrence instant | First 01:30 only, one ping |
| SQUAD-Calendar-20 | P1 | unit | Flight tz `Asia/Kolkata`, phone `Europe/London` | `displayTime` | Phone time with "Mumbai time" in the sub line |
| SQUAD-Calendar-21 | P1 | component | Clock passes midnight with the screen open | Timer fires | Today's ring moves to the next day |
| SQUAD-Calendar-22 | P1 | component | Grid cell | Read label | "Friday 11 December, 2 items" |
| SQUAD-Calendar-23 | P1 | component | Screen reader on | Open Calendar | Month arrows are reachable and labelled |
| SQUAD-Calendar-24 | P1 | component | Bad fast basis | Render | Row "Can't work this one out", no crash |
| SQUAD-Calendar-25 | P1 | component | 200 events | Render | Virtualised list |
| SQUAD-Calendar-26 | P1 | e2e (Playwright) | Fresh install | Add an event for tomorrow, return | Calendar shows it with a dot |
| SQUAD-Calendar-27 | P2 | unit | Event edited on two phones | Sync | Last write wins and `updatedAt` kept |

### EventAdd (`src/app/EventAdd.tsx`)

- Purpose: Add or edit a plan, flight, fast or day off.

**Works today**
- Four kinds with defaults per kind (`EventAdd.tsx:15,33-40`). Custom month grid date picker (`EventAdd.tsx:132-143`).
- Repeat and Remind me choices, Evening before and Morning of (`EventAdd.tsx:27-29,43-51`).
- Choosing Fast fills the next Ekadashi date (`EventAdd.tsx:85-89`).
- Reminders through `scheduleDaily` or one DATE ping (`EventAdd.tsx:116`, `remind.ts:15-25`).

**Fake or broken today**
- Time stepper in 15 minute and 1 hour buttons (`EventAdd.tsx:123,148-151`).
- Blank title saves as the placeholder (`EventAdd.tsx:103`).
- Add only. No edit mode, no delete (no `id` param).
- "Attach from vault" never changes and opens Vault with no picking (`EventAdd.tsx:160`). Flight defaults `att` to Ticket (`EventAdd.tsx:36`).
- Tips for Flight, Day off and Fast describe features that do not exist (`EventAdd.tsx:18-23`).
- Repeating events ring once (`EventAdd.tsx:116`). Daily starts at once (`remind.ts:16`).
- Reminder for a past moment returns null and the user is not told (`remind.ts:20`).
- Notification permission is never asked here. If the user has not granted it, the reminder is silently lost.
- Calendar reminders use the Squad ping kind (`remind.ts:8`).
- Date defaults to two days from now (`EventAdd.tsx:74`) and Flight defaults to 7:20 am, Plan to 7:30 pm (`EventAdd.tsx:35-36`). Placeholders are sample text ("Movie with Kabir", "Flight to Mumbai", "Ekadashi").
- Fast kind always sets `have: 'Fruit'` and a rule name from the title. Cancel never confirms. Saving a Fast does not tell the user which dates it found.

**Spec for real behaviour**
1. Edit mode `?id=` loads the event and shows "Edit event". A red "Delete event" row at the bottom. Repeating events ask "Delete this event or all?" with This one (adds an `exdate`), All of them, Cancel. A non repeating delete confirms "Delete {title}?" Delete cancels pending pings and shows an undo toast on Calendar. `?date=` pre fills the date.
2. Title required. Save is disabled while empty. The placeholder is shown only as a hint and is never saved. Placeholders become neutral ("Dentist", "Flight", "Fast", "Day off") with no names.
3. Date. Native date picker (`@react-native-community/datetimepicker`), replacing the custom grid. Past dates are allowed with the note "This date has passed. No reminder will ring." Default is today.
4. Time. A row with a switch "All day" and, when off, the native time picker. Default for new Plan is the next full hour. The +15 and +1 h steppers are removed. Default Flight time is empty and required (flights need a time).
5. Flights. Extra row "Time zone" (departure), default is the phone's zone, picker over the same zones list as PersonAdd. `tz` is saved. Arrival is out of scope.
6. Repeat. Options as now. For Fast: Never, Every Ekadashi, Every Purnima, Every Amavasya, Every {weekday}. Repeat is hidden for Day off? No, Day off may repeat (a weekly rest day). Keep all.
7. Remind me. Choices as now. Choosing anything but None asks for the notification permission once (`askPermission`). If denied: save the event and show "Saved. Reminders are off. Turn them on in settings." with Open settings. Never block saving.
8. Scheduling. Pure function `planPings(event, now)` returns the next occurrences, 14 for daily, 8 for weekly, 6 for monthly, 3 for yearly, capped at 40 pings for calendar overall. Each is a DATE ping with `kind: 'calendar'`. A re-arm job runs at app start and after a ping delivery and tops the list up. A reminder moment in the past is skipped and, for the first occurrence only, the user sees "That reminder time has passed." in a note under the row. "Every day" no longer uses `scheduleDaily` because that ignores the start date.
9. Ping kind. Add `calendar` to `PingKind` and a row on Pings ("Calendar", "Plans and fasts"). The calendar stops using `squad` (`remind.ts:8`). Quiet hours apply to calendar pings.
10. Attach from vault. Opens Vault in pick mode (`?pick=1`), the chosen document id returns through a result event or router param and is saved as `vaultDocId`. The trail shows the document name or "None". Kind Flight shows the row. Other kinds hide it.
11. Tips. Plan: "Plans show on your Calendar. The next one shows on Today." Flight: "Attach your ticket from the vault." Fast: "You confirm each date. Meal alerts pause that day." only once the meal and water pause exists (contract), else "You confirm each date." Day off: "Days off show on your Calendar." until habits read days off, then "Office habit rests that day." The artboard copy wins when its feature ships. Until then use the truthful lines and log it as an owner decision (Open questions).
12. Fast kind. Saves a `FastRule` and shows a summary after save: "Next dates: Sun 20 Dec, Wed 3 Jan. Confirm each one." The user lands on that rule's Fast screen, not Calendar. Rule name falls back to the repeat label ("Ekadashi") when the title is empty. `have` defaults to Fruit.
13. Discard. Cancel with changes asks "Discard this event?" with Keep editing and Discard.
14. Accessibility. Rows are buttons with value labels: "Date, Friday 11 December. Double tap to change." Switch has a label. Pickers are native. Targets 44 or more.
15. Edge cases. Title of 200 characters wraps. Event on 29 Feb repeating yearly warns "On non leap years this falls on 28 February." Event 00:00 and 23:59 save fine. Time zone change before the ping: pings are floating, recomputed on foreground. A series with 1000 `exdates` stays small (cap 500, then ask to delete the series). Two quick taps on Save make one event.

**Data model**: `CalEvent`, `FastRule`.

**Dependencies**: `@react-native-community/datetimepicker`, `expo-notifications`, `expo-localization`, vault pick mode (vault owner), `src/lib/notify.ts` kind list, zones JSON.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-EventAdd-01 | P1 | component | Title empty | Render | Save looks enabled |
| SQUAD-EventAdd-02 | P1 | component | Title empty | Tap disabled Save | Hint "Add a title first." and no record |
| SQUAD-EventAdd-03 | P1 | component | New event | Render | No placeholder is ever saved as the title |
| SQUAD-EventAdd-04 | P1 | component | Date row | Tap | Native date picker opens, no custom month grid, no time stepper buttons |
| SQUAD-EventAdd-05 | P1 | component | Time row | Switch All day off, pick 19:30 | `time` is 1170 |
| SQUAD-EventAdd-06 | P1 | component | Flight kind | Save without a time | Blocked with "Add the flight time." |
| SQUAD-EventAdd-07 | P1 | component | Flight, phone zone London | Pick `Asia/Kolkata` | `tz` saved |
| SQUAD-EventAdd-08 | P1 | component | Edit route with `id` | Render | Fields filled, "Edit event", Delete row shown |
| SQUAD-EventAdd-09 | P1 | component | Repeating event | Delete | Choice sheet with This one, All of them, Cancel |
| SQUAD-EventAdd-10 | P1 | component | "This one" chosen | Confirm | `exdates` gets the day and the series stays |
| SQUAD-EventAdd-11 | P1 | component | Event with pings | Delete all | `cancelScheduledNotificationAsync` called for each id and undo toast shows |
| SQUAD-EventAdd-12 | P1 | unit | Weekly event, "Evening before" | `planPings` | 8 pings, each 20:00 the evening before an occurrence |
| SQUAD-EventAdd-13 | P1 | unit | Daily event starting in 3 months | `planPings` | First ping 3 months out, none today |
| SQUAD-EventAdd-14 | P1 | unit | Reminder moment already past | `planPings` | Skipped, note "That reminder time has passed." |
| SQUAD-EventAdd-15 | P1 | unit | 60 daily events | `planPings` overall | At most 40 pings, nearest first |
| SQUAD-EventAdd-16 | P1 | unit | Ping fires | Re-arm job | List is topped up to the cap |
| SQUAD-EventAdd-17 | P1 | component | Notification permission denied | Save with a reminder | Event saved, message "Saved. Reminders are off. Turn them on in settings." |
| SQUAD-EventAdd-18 | P1 | unit | Calendar ping kind off | `planPings` | Returns none |
| SQUAD-EventAdd-19 | P1 | unit | Calendar event ping | Inspect content | `data.kind` is `calendar`, not `squad` |
| SQUAD-EventAdd-20 | P1 | component | Squad pings off, calendar pings on | Save event with reminder | Ping is scheduled |
| SQUAD-EventAdd-21 | P1 | component | Attach row | Pick a document in Vault | Trail shows the name, `vaultDocId` saved |
| SQUAD-EventAdd-22 | P1 | component | Kind is Plan | Render | No Attach row |
| SQUAD-EventAdd-23 | P1 | component | Kind Flight, no ticket | Save | Calendar row sub line is "Flight" |
| SQUAD-EventAdd-24 | P1 | component | Kind Fast, title empty, Every Ekadashi | Save | Rule name "Ekadashi" and the Fast screen opens |
| SQUAD-EventAdd-25 | P1 | component | Kind Plan | Read the tip | No sentence about packing lists, cabs, habits or meal alerts |
| SQUAD-EventAdd-26 | P1 | component | Edits made | Tap Cancel | "Discard this event?" shows |
| SQUAD-EventAdd-27 | P1 | component | Yearly 29 Feb | Save | Warning about 28 February shows |
| SQUAD-EventAdd-28 | P1 | component | Double tap Save | Press twice | One event |
| SQUAD-EventAdd-29 | P1 | component | Past date | Pick it | Note "This date has passed. No reminder will ring." |
| SQUAD-EventAdd-30 | P1 | component | 2x font, 200 character title | Render | Wraps, Save reachable |
| SQUAD-EventAdd-31 | P1 | e2e (Playwright) | Fresh install | Add "Dentist" for tomorrow 9:00 | Calendar shows it, Today shows it as next |
| SQUAD-EventAdd-32 | P1 | e2e (Maestro) | Android emulator | Add an event 2 minutes ahead with "At the time" | A notification arrives and tapping opens Calendar |
| SQUAD-EventAdd-40 | P1 | component | Title empty | Press Save | Buzzes once, nothing saved, red "Add a title first." under the title, gone once typed |
| SQUAD-EventAdd-31 | P1 | component | Remind row | Open a new plan | No "has passed" warning. Reminder reads "At the time" while an hour before is already behind |
| SQUAD-EventAdd-32 | P1 | component | 11:30 pm | Open a new plan | Opens tomorrow 9 am, no warning |

### Fast (`src/app/Fast.tsx`)

- Purpose: One fast rule. Confirm or move a computed date, pick what you have, see reminders and food medicine flags.

**Works today**
- Computed tithi dates, Confirm and Change within two days (`Fast.tsx:33-49`, `calendar/lunar.ts`).
- What I have: Fruit, Water, No water (`Fast.tsx:50,70`).
- Evening before ping for the next fast (`calendar/sync.ts:11-26`).
- A removed rule shows a not found note (`Fast.tsx:25-31`).

**Fake or broken today**
- Seeded Ekadashi and Purnima and a seeded medicine "Vitamin D after dinner" (`calendar/store.ts:136-138,155`). No edit of the medicine list.
- Defaults to the `ekadashi` rule when `id` is missing (`Fast.tsx:18`).
- Confirm sends you to Today (`Fast.tsx:42`).
- Remind me toggles on a plain tap (`Fast.tsx:76`).
- "Meal reminders: Paused" is fixed text and nothing pauses (`Fast.tsx:77`). "Water reminders" follows `have` but no water code reads it (`Fast.tsx:78`).
- No rename, no delete, no way to see the next dates, no past dates.
- Tithi at one instant per day and 6:00 am for every place (`lunar.ts:49-57`, `store.ts:70-73`).
- Computation precision is not stated. A user cannot tell a computed date from an official one beyond the Confirm button.
- Meds are not the Medicine cabinet's (`store.ts:155`).

**Spec for real behaviour**
1. Require `id`. A missing or unknown rule shows "This fast isn't here." with Back to Calendar. Never default to Ekadashi.
2. First run has no rules. Calendar's empty month and EventAdd (Fast) are the entry points. Setup asks once: "Do you keep fasts?" with Ekadashi, Purnima, Amavasya, A weekday, None. The answer creates the matching rules. (Setup is the onboarding group's screen, flagged in contracts.) Demo seed keeps Ekadashi and Purnima.
3. Date card. Text: "Dates differ by city and tradition. Is this one right for you?" while unconfirmed. "This date is set. Reminders follow it." after. Confirm saves a `FastDate` with `confirmedAt` and returns to Calendar (`router.back()`), not Today. Change opens the five date chips (two days either side) and saves a `FastDate` with the moved date and confirms it at once.
4. Honest precision. Under the date card a note in small text: "Worked out for {city}, sunrise about {time}. Check it against your panchang." The city is the user's city (Settings, with a default from the phone zone). P1 uses the zones JSON coordinates and a pure sunrise function. P3 can use coarse GPS. The tithi is sampled at sunrise and again 12 hours later. A tithi seen only at the second sample (it began after one sunrise and ended before the next) is assigned to the day it begins. All computed dates need Confirm (the seeded Purnima rule gets the same). Owner decision logged since the artboard shows no Confirm on Purnima.
5. What I have. Seg stays. Changing it updates `have` and clears `meal`. A rule keeps an optional custom meal text edited on a row "Meal rule" (new row, owner approval) with the field.
6. Remind me. Becomes a switch row "Remind me" with sub line "The evening before at 8:00 pm", reading `remind`. The time is fixed at 8 pm in P1. Turning it off cancels the pings at once.
7. Meal and Water reminders. Rows read real state: "Meal reminders: Paused on fast days" and "Water reminders: Paused" or "On" depending on `have`. They are true only when the consuming features read `selectFastDay(date)` (contract). Until then these two rows are hidden. No fixed text.
8. Medicine flags. Meds come from the Medicine cabinet via `selectFoodMeds()` (those saved as "With food" or "Empty stomach"). Each card: "You take {name} {when}." and "Ask your doctor before you move or skip a dose." (exact copy kept). None: no cards. Never invent a dose.
9. Rename and delete. A "Rule" group at the bottom: Rename, Delete fast. Delete confirms "Delete {name}? Its dates and reminders go." and cancels pings. Undo toast on Calendar.
10. Next dates. A group "Coming up" with the next 3 computed dates, each Confirmed or "Confirm". Tapping one opens the same screen for that date (`?raw=`).
11. Reminder sync. `syncFastReminders()` moves to a module called from app start, after Confirm, Change, rename, delete and ping delivery. It keeps pings for the next 3 fast days per rule, not 1. Pings use `kind: 'calendar'`. Body "{Name} tomorrow" and the food rule sentence. The "Meal reminders pause tomorrow." sentence appears only when the pause is real.
12. Notification tap opens Fast for that date (`id`, `raw`).
13. Accessibility. Date card is a group. Confirm and Change are buttons with the date in the label. Seg is a radio group (exists). Rows are buttons with state.
14. Edge cases. A rule with `type: 'date'` has no repeats and no Coming up. Moving a date onto another confirmed date warns "You already confirmed that day." Phone time zone change recomputes. A date in the past shows "Done" and cannot be changed. Very long rule names wrap.

**Data model**: `FastRule`, `FastDate`. Medicine flags come from the medicine store, not here.

**Dependencies**: calendar store, `lunar.ts`, sunrise helper, zones JSON, medicine store (`selectFoodMeds`), settings (city), `expo-notifications`.

**Acceptance tests**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Fast-01 | P1 | component | No `id` | Render | The list of fasts with "Add a fast", no error |
| SQUAD-Fast-02 | P1 | component | Unknown `id` | Render | Same not found state |
| SQUAD-Fast-03 | P1 | component | Unconfirmed date | Tap Confirm | `FastDate.confirmedAt` set and the user returns to Calendar |
| SQUAD-Fast-04 | P1 | component | Unconfirmed date | Tap Change, pick +1 day | New date saved and confirmed |
| SQUAD-Fast-05 | P1 | component | Date in the past | Render | Shows Done and Change is disabled |
| SQUAD-Fast-06 | P1 | component | Chosen day already confirmed | Pick it | Warning "You already confirmed that day." |
| SQUAD-Fast-07 | P1 | unit | Fake `tithiAt` where a tithi exists only between two sunrises | `rawDatesInMonth` | The tithi is assigned to the day it begins |
| SQUAD-Fast-08 | P1 | unit | A fixture of 24 Ekadashi dates for 2027 in Mumbai copied from one named published panchang (source and edition in the fixture header) | `rawDatesInMonth` for each month | At least 22 match exactly and every date is within 1 day |
| SQUAD-Fast-09 | P1 | unit | Same rule, Mumbai and Los Angeles, a 2027 fixture month where the tithi starts between the two sunrises | Compute | The Los Angeles date is one day earlier than the Mumbai date, as the fixture records |
| SQUAD-Fast-10 | P1 | component | Fast card | Render | Note "Worked out for {city}, sunrise about {time}. Check it against your panchang." |
| SQUAD-Fast-11 | P1 | component | Remind me switch on | Turn off | Pings cancelled |
| SQUAD-Fast-12 | P1 | unit | Rule with remind on | `syncFastReminders` | Pings for the next 3 fast days |
| SQUAD-Fast-13 | P1 | unit | Calendar not opened for 30 days | App start | Pings re-armed |
| SQUAD-Fast-14 | P1 | unit | Ping delivered | Handler | Next fast gets a ping |
| SQUAD-Fast-15 | P1 | component | No medicines in the cabinet | Render | No medicine cards |
| SQUAD-Fast-16 | P1 | component | Medicine "Vitamin D" saved With food | Render | Card "You take Vitamin D after dinner." with the doctor line |
| SQUAD-Fast-17 | P1 | component | Pause consumers not shipped | Render | No Meal or Water row |
| SQUAD-Fast-18 | P1 | component | Delete fast | Confirm | Rule and pings gone, undo toast |
| SQUAD-Fast-19 | P1 | component | Rename | Save | Name updates in Calendar |
| SQUAD-Fast-20 | P1 | component | Rule `type: 'date'` | Render | No "Coming up" group |
| SQUAD-Fast-21 | P1 | component | Setup answer "Ekadashi" | Finish | One Ekadashi rule exists |
| SQUAD-Fast-22 | P1 | component | Font scale 2 and the doubled text helper | Render | No `numberOfLines` on card text and every button is at least 44 high and inside the scroll content |
| SQUAD-Fast-23 | P1 | e2e (Playwright) | Fresh install | Add a Fast from EventAdd | Fast screen opens with next dates |
| SQUAD-Fast-24 | P1 | e2e (Maestro) | Android | Tap the evening before notification | Fast opens for that date |
| SQUAD-Fast-25 | P3 | unit | Coarse GPS granted | Compute | Sunrise uses GPS and the note names the place |

## Cross-feature contracts

### What this group exposes

Selectors in `src/lib/stats.ts` (pure functions over store snapshots plus `useStat` hooks). No count in JSX.

| Name | Returns | Read by |
| --- | --- | --- |
| `noteCount` | Live notes (not binned) | Today list row (`src/app/index.tsx:60`), Settings storage line |
| `openChecklistCount` | Notes with an unticked item | Notes smart folder |
| `callsOverdue` | People past their gap, with days late | Recap and Brief (`src/features/today/next.ts`), Squad badge |
| `nextBirthdayIn` | Person and days until | Today, Brief, Widget (`useTonight`, `next.ts:33-38`) |
| `birthdaysOn(date)` | People with a birthday or anniversary on a day | Calendar overlay, Today |
| `occurrencesInRange(event, from, to)` | Days of an event, with `exdates` and clamping | Calendar, Today, Brief |
| `nextEvent` | Next plan | Today (`next.ts:13-30` moves to this group) |
| `isDayOff(date)` | True when a `Day off` event covers the day | Habits (rest day logic) |
| `selectFastDay(date)` | Active fast on a day, with `have` | Water, Glow meals, Medicine (food flags) |
| `callLogsFor(personId)` | Call logs | Person, Recap |
| `sharingWithMe` / `iAmSharing` | Counts of active grants | Squad map row, Map |

### What this group reads from others

| Source | Name | Used for |
| --- | --- | --- |
| Settings | `settings.demo` | `seed()` or `empty()` in each store |
| Settings | `settings.city`, locale | Sunrise for fasts, formats |
| Medicine | `selectFoodMeds()` | Fast medicine cards (replaces `calendar.meds`, `calendar/store.ts:155`) |
| Vault | pick mode and `docName(id)` | EventAdd attach, Calendar ticket row |
| Tasks | `addTodo` with `noteId` | NoteEdit "Make a task" |
| Goals | `upsert` | NoteEdit "Make a goal" if approved |
| Cards | `selectKidDeckStats(kidId)`, `kidId` on decks | Kids |
| Account | kids slice (move to a `kids` store) | Kids, Settings count (`Settings.tsx:71,85`) |
| Inbox | `push` | Wish, call due, calendar and location pings |
| Notify | `PingKind` (add `calendar`), `usePings` | All pings |
| Shell | `_layout.tsx` notification handler | Must forward all `data` fields as params and read the cold start response (`_layout.tsx:41-45`) |
| Setup | Fast and birthday steps | Creates fast rules and people |
| Habits | Habit rest on `isDayOff` | Day off promise |
| Packing | Create a list from a Flight | Optional, see Open questions |

### Places where a screen shows a number owned by another feature today

1. Today list "Notes" count reads the notes store directly (`src/app/index.tsx:60`). Acceptable, but it must move to `noteCount`.
2. Brief and Widget read people for "tonight" through `useTonight` (`src/features/today/next.ts:33-38`), which splits the name by hand. Move to `nextBirthdayIn`.
3. Settings shows kid profile count from the account store (`Settings.tsx:71,85`) and Kids shows deck counts and stars from seed numbers (`Kids.tsx:38`). Cards owns the real numbers.
4. Squad shows "n sharing" from a flag on people (`squad.tsx:40`). Sharing links own it.
5. Fast shows a medicine from `calendar.meds` (`calendar/store.ts:155`). Medicine owns it.
6. Calendar shows "Ticket in your vault" with no vault lookup (`Calendar.tsx:16`).
7. Pings treats calendar reminders as Squad check-ins (`remind.ts:8`, `src/app/Pings.tsx:18`).
8. Inbox seed says "Rohan turns 27 at midnight" (`src/lib/inbox.ts:29`). It must come from `nextBirthdayIn`.
9. Notes tag chips and counts are computed in two screens (`Notes.tsx:24-28`, `NoteEdit.tsx:84`). One selector.
10. Settings "Delete everything" resets some stores by hand (`Settings.tsx:28-36`). It needs a store registry.
11. Quick add writes to Squad and Notes by name (`QuickAdd.tsx:30-57`), including the hardcoded `ideas` folder.

### Store registry and demo switch (S1)

Each store exports `seed()` and `empty()`. `persisted()` init calls `empty()`. A registry in `src/lib/registry.ts` (P1-FOUNDATIONS F1) lists every store so Demo on loads all seeds, Demo off and Delete everything call all `reset()` functions, and each reset cancels that store's notifications. This group registers `squad`, `notes`, `calendar`. Wiping sample data also deletes attachment files and sketches written for sample notes.

### P2 squad contracts (invites, shared birthdays, we spoke, live location)

This section is the design for the Squad core in P2. The Map section above holds the location detail. These pieces share one link record and one key exchange.

**Link.** A `Link` is a squad connection between two Betterish accounts.
```ts
type Scope = 'birthday' | 'spoke' | 'location'
type Link = Meta & {
  peerUserId: string, peerName: string, peerPublicKey: string,
  mine: Scope[], theirs: Scope[],               // what I share with them, what they share with me
  status: 'pending' | 'accepted' | 'revoked',
  personId: string | null,                      // the local Person this link belongs to
}
type Invite = Meta & {
  code: string, scopes: Scope[], expiresAt: number, personId: string | null,
  status: 'open' | 'accepted' | 'expired' | 'revoked', singleUse: true,
}
```

**Invite flow.**
1. Entry points: Person (row "Invite to Betterish" when the person has no link) and PersonAdd after save. These need an artboard (Open questions). Squad's empty state also offers "Invite someone".
2. The inviter picks scopes (Birthday on, We spoke on, Location off by default, each with a one line explanation) and taps Share invite. The app calls `POST /invites` and shares the text "Join me on Betterish: {link}" through the system sheet. Link form `https://{domain}/i/{code}`, custom scheme fallback `betterish://invite/{code}`. Codes are 10 characters of base32, single use, valid 7 days.
3. The invitee opens the link. If Betterish is not installed the page offers the APK. If installed, the app opens an Accept screen: "{Name} invited you." with the scopes in words and two buttons "Accept" and "Not now". They must be signed in first (Google, then passphrase). The Accept screen has no artboard (Open questions).
4. On Accept the app generates nothing new. It sends its public key (`POST /invites/:code/accept`). Both phones derive the pair key (see below). A `Link` with `status: accepted` is created on both sides and a `Person` is created for the invitee (or linked to an existing one, matched by the invite's `personId`).
5. Revoke. Either side can end the link from Person ("Remove from squad"). It deletes the link, all grants, cached peer data and the shared fields on both phones. The local `Person` stays with its local values.
6. Expired, used or revoked codes show "This invite has expired. Ask {Name} for a new one." No details of the inviter leak beyond their first name.

**Keys.** Each account has an X25519 keypair created at first sign in. The private key is stored in the encrypted vault (wrapped with the passphrase key) and synced as a record. The public key is on the server. The pair key is `HKDF(X25519(myPrivate, theirPublic))`, with one subkey per scope (`birthday`, `spoke`, `location`). Every shared payload is XChaCha20 Poly1305 encrypted with that scope key. The server stores ciphertext, sender id, link id, `updatedAt` and `expiresAt` only. Libraries: `@noble/curves`, `@noble/ciphers`, `@noble/hashes` (pure JS, run on Hermes, `expo-crypto` supplies random bytes). A crypto owner reviews this before P2 starts (Open questions).

**Shared birthdays.** With the `birthday` scope on, each side publishes `{ d, m, y?, tz, name }` from its own profile (needs Settings fields "Your birthday" and "Your time zone", flagged). The viewer's `Person` shows these as the source of truth and labels them "From Asha". The 12 am wish uses the sender's `tz`, so a friend in another country gets the right midnight with no city picking. If the sender edits their birthday the viewer's pings re-arm on next sync. If the scope is turned off or the link is removed, the person reverts to `localBirthday`. A birthday shared from a person to many friends costs one record per link.

**We spoke (mutual).** Tapping We spoke on a linked person writes the local `CallLog` and, when the `spoke` scope is on both ways, sends `{ at }` to the peer. The peer receives it as a pending item in Inbox: "Asha says you spoke today. Count it?" with Yes and No. Yes adds a `CallLog` with `source: 'mutual'`. No drops it. Nothing is auto counted (Open questions). The sender never sees whether the peer counted it. If a log is undone within 6 seconds the send is cancelled. After that, undo removes only the local log.

**Sync.** Squad records follow PLATFORM S6: `BaseRecord` fields (`id`, `createdAt`, `updatedAt`, `deletedAt`, D4) in the clear and the rest as ciphertext, encrypted with the vault key for private data (people, call logs, notes, events) and with the pair key for shared payloads. People, call logs, grants metadata, notes, folders, sketches, events, fast rules and fast dates sync. Attachment files do not. Last write wins per record. Tombstones purge after 30 days. A failure never blocks the UI.

**API surface (Hono, MongoDB Atlas).**

| Method and path | Purpose |
| --- | --- |
| `POST /invites` | Create an invite with scopes, returns a code |
| `GET /invites/:code` | Public preview, inviter first name and scopes |
| `POST /invites/:code/accept` | Send the invitee public key, returns a link |
| `DELETE /links/:id` | Remove a link for both sides |
| `PUT /links/:id/scopes` | Change what I share |
| `POST /sync/:store` | Cursor based per record sync (S5) |
| `PUT /location/share` | Create grants `{ linkIds, expiresAt }` |
| `DELETE /location/share` | Ghost: remove all my grants and latest fixes |
| `PUT /location/fix` | Upload the latest encrypted fix for each grant |
| `GET /location/peers` | Latest fixes shared with me, with `serverNow` |
| `POST /push/register` | Expo push token for silent "something changed" pushes |

All routes need a signed in user. Rate limit 60 per minute per user, `PUT /location/fix` 1 per 20 seconds per grant. Atlas free tier holds text only (512 MB shared). One fix per grant is under 1 KB, so 1000 users sharing at once is under 1 MB.

**Push.** The server sends a data only Expo push ("sync") with no content when a link, grant or shared field changes for a user. The app fetches and renders local notifications. Expo's push service is free.

**Tests for the P2 squad contracts**

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Squad-01 | P2 | unit | Signed in user | `createInvite(['birthday'])` | Request has scopes, response code is 10 characters |
| SQUAD-Squad-02 | P2 | server | Open invite | Accept twice | Second accept returns 410 |
| SQUAD-Squad-03 | P2 | server | Invite older than 7 days | Accept | 410 "expired" |
| SQUAD-Squad-04 | P2 | component | Link opened, not signed in | Launch | Sign in first, then the Accept screen |
| SQUAD-Squad-05 | P2 | component | Accept screen | Tap Accept | Link and Person exist on both sides |
| SQUAD-Squad-06 | P2 | unit | Two keypairs | Derive pair key on both sides | Equal keys, different per scope |
| SQUAD-Squad-07 | P2 | unit | Server payload | Inspect any shared record | Ciphertext only, no name, date or coordinate in plain text |
| SQUAD-Squad-08 | P2 | unit | Linked friend in Dubai, my phone in London | Wish instant | Midnight in Dubai from their `tz` |
| SQUAD-Squad-09 | P2 | unit | Friend edits their birthday | Next sync | My wish pings are re-armed for the new date |
| SQUAD-Squad-10 | P2 | unit | Birthday scope turned off | Sync | Person returns to `localBirthday` |
| SQUAD-Squad-11 | P2 | unit | We spoke tapped, scope on both ways | Press | Local log plus one `spoke` message sent |
| SQUAD-Squad-12 | P2 | unit | We spoke tapped, undone within 6 s | Undo | Message never sent |
| SQUAD-Squad-13 | P2 | component | Peer receives a spoke message | Open Inbox | "Asha says you spoke today. Count it?" with Yes and No |
| SQUAD-Squad-14 | P2 | unit | Peer taps Yes | Handler | `CallLog` with `source: 'mutual'` |
| SQUAD-Squad-15 | P2 | unit | Peer taps No | Handler | No log |
| SQUAD-Squad-16 | P2 | unit | Remove from squad | Confirm | Link, grants, cache and shared fields gone, Person kept |
| SQUAD-Squad-17 | P2 | server | Two phones, offline edits | Resume both | Converge within 10 seconds (S5) |
| SQUAD-Squad-18 | P2 | server | Rate limit | 61 requests in a minute | 429 |
| SQUAD-Squad-19 | P2 | server | Delete account | Run | All links, grants, fixes and records are wiped |
| SQUAD-Squad-20 | P2 | unit | Silent push arrives | Handler | App syncs, no content shown from the push itself |

## Phase plan

Each task is under a day for one engineer. Tests named are the ones that must pass at the end of the task. Write them first.

### P1 Make it real

1. Store registry and `seed()` or `empty()` per store, demo switch wiring, `resetAll` that cancels notifications. Makes pass SQUAD-People-16, SQUAD-Notes-02, SQUAD-Calendar-02.
2. Move squad, notes, calendar seeds into `seed()`. Empty first run for all three. SQUAD-People-01, SQUAD-Notes-01, SQUAD-Calendar-01.
3. Add `src/lib/stats.ts` selectors for this group and replace the Today notes count and `useTonight`. SQUAD-Notes-18, SQUAD-People-03, SQUAD-People-04.
4. Squad data model: `Meta` fields, `CallLog`, derived last spoke, migration from the old `lastSpoke`. SQUAD-Person-03, SQUAD-Person-06.
5. Zones JSON and `wishInstant` with `Intl` time zones. Verify `Intl.DateTimeFormat` with `timeZone` on Hermes. SQUAD-People-10, SQUAD-People-11.
6. Squad planner `planPersonPings` with three `once` requests per birthday, registered on the notify engine. SQUAD-People-12, 13, 14, 15.
7. Notification handler: forward params, cold start. SQUAD-Midnight-03, 04, SQUAD-Midnight-09.
8. Inbox writes for wish pings. SQUAD-People-19.
9. People screen: empty state, hero rules, Everyone list, late labels (after owner reply), virtualisation. SQUAD-People-02 to 08, 17, 18, 21.
10. Person screen: not found, Call sheet, We spoke with undo and date, recent calls. SQUAD-Person-01, 02, 04 to 10, 14, 18.
11. PersonAdd: native date picker, Feb 29 choice, no default dates, Never gap, discard guard. SQUAD-PersonAdd-01 to 09.
12. PersonAdd: time zone search, phone normalisation, neutral placeholders, hide From contacts. SQUAD-PersonAdd-10, 11, 12, 16, 21, 22.
13. PersonAdd: photo copy, permission denial, delete with undo, duplicate warning. SQUAD-PersonAdd-13, 14, 15, 17, 18, 19.
14. Midnight: wished state, 8 am nudge rules, anniversary left out, fallback card. SQUAD-Midnight-01, 02, 05 to 08, 10, 11.
15. Map in P1: ghost default, disabled Start, no fake dots, status grammar, no permission on mount. SQUAD-Map-01 to 04, 32.
16. Kids: empty state, add and delete kid, cards link, disabled toggles. SQUAD-Kids-01 to 10.
17. Notes data split: `Attachment`, `Sketch`, `Folder` records, lazy create, ideas system folder. SQUAD-NoteEdit-01, 02, SQUAD-Notes-02.
18. Auto save with debounce, flush on background, honest saved label. SQUAD-NoteEdit-03 to 06.
19. Block model: Enter splits, list kind, markdown export fix. SQUAD-NoteEdit-07 to 11.
20. Checklist drag, done to bottom, untick all. SQUAD-NoteEdit-12 to 14.
21. Table row and column delete, remove confirm. SQUAD-NoteEdit-15, 16.
22. Attachment copy into the document directory, size limit, missing file state. SQUAD-NoteEdit-17 to 19.
23. Remove Scan and Export PDF chips, placeholder copy. SQUAD-NoteEdit-20, 21.
24. Recording: copy, limits, interruption, denied state. SQUAD-NoteEdit-22 to 24.
25. Link picker paging and locked match rule, find next and previous. SQUAD-NoteEdit-25 to 27.
26. Make a task. SQUAD-NoteEdit-28, 29.
27. Lock rules: no device lock, relock, copy warning, honest copy. SQUAD-NoteEdit-30 to 32.
28. Move to bin with undo, read only bin preview, delete forever, empty bin. SQUAD-NoteEdit-33 to 35, SQUAD-NoteList-04 to 08.
29. Notes folder management (rename, recolour, delete, system folder, New folder tile), tag normalisation. SQUAD-Notes-08 to 11.
30. Search: debounce, snippets, cached haystack, purge at app start. SQUAD-Notes-04 to 07, 12, 13, 15.
31. NoteList: unknown folder, sort menu, day buckets by calendar day, gallery growth, create with context, swipe actions. SQUAD-NoteList-01 to 03, 09 to 15, 17 to 20.
32. NoteDraw: create on first stroke, sketch records, vector erase, redo, simplify, many sketches per note. SQUAD-NoteDraw-01 to 13, SQUAD-NoteEdit-41.
33. Keyboard handling on Android 15. SQUAD-NoteEdit-42.
34. Accessibility pass on notes screens (focus, labels, live region). SQUAD-NoteEdit-37, 38, 36, SQUAD-NoteList-17.
35. Calendar data model: `CalEvent` with `tz`, `exdates`, `FastDate`, `occurrencesInRange` with clamping. SQUAD-Calendar-13 to 15.
36. Locale helpers: first weekday, 24 hour, names. SQUAD-Calendar-16, 17.
37. DST and time zone display for events and flights. SQUAD-Calendar-18 to 20.
38. Calendar screen: arrows, day tap, add on day, earlier this month, birthdays overlay, edit routes. SQUAD-Calendar-03 to 12, 21 to 26.
39. EventAdd: required title, native pickers, edit and delete modes, series delete. SQUAD-EventAdd-01 to 11.
40. `calendar` ping kind and `planPings` with re-arm and cap. SQUAD-EventAdd-12 to 20.
41. EventAdd attach from vault (pick mode), truthful tips, discard guard. SQUAD-EventAdd-21 to 30.
42. Fast: not found, confirm returns to Calendar, honest precision note, sunrise helper, two sample tithi. SQUAD-Fast-01 to 10.
43. Fast reminders from app start, next 3, switch row, rename and delete. SQUAD-Fast-11 to 14, 18 to 20.
44. Fast medicine cards from the medicine store, pause rows hidden until consumers ship. SQUAD-Fast-15 to 17.
45. Setup fast and birthday steps (with the onboarding owner). SQUAD-Fast-21.
46. Playwright web flows for the group. SQUAD-People-02, SQUAD-PersonAdd-19, SQUAD-Notes-16, SQUAD-NoteEdit-39, SQUAD-NoteList-19, SQUAD-Calendar-26, SQUAD-EventAdd-31, SQUAD-Fast-23, SQUAD-NoteDraw-13.
47. Maestro flows on an emulator. SQUAD-People-20, SQUAD-Midnight-12, SQUAD-NoteEdit-22, 42, SQUAD-NoteDraw-12, SQUAD-EventAdd-32, SQUAD-Fast-24.

### P2 Accounts and squad

1. Link, Invite and Grant types, stores and sync registration. SQUAD-Squad-01.
2. Hono routes for invites, links, scopes. SQUAD-Squad-02, 03, 18.
3. Key generation, vault wrapping, pair key derivation. SQUAD-Squad-06, 07.
4. Invite share sheet and deep link handler (`betterish://invite`). SQUAD-Squad-04.
5. Accept screen (after artboard). SQUAD-Squad-05.
6. Link removal both sides. SQUAD-Squad-16, 19.
7. Shared birthdays: publish and read, Settings fields. SQUAD-Squad-08 to 10, SQUAD-Person-16, 17.
8. We spoke mutual send, Inbox item, accept or drop. SQUAD-Squad-11 to 15.
9. Per record sync for squad, notes, calendar. SQUAD-Squad-17, SQUAD-Calendar-27, SQUAD-NoteEdit-47.
10. Locked note body encryption. SQUAD-NoteEdit-46.
11. Sharing for notes with squad links (`sharedWith`), Shared folder row. SQUAD-Notes-19.
12. `expo-task-manager`, `expo-battery`, manifest permissions and plugin config. SQUAD-Map-10, 11, 12.
13. Permission flow and explainer sheet. SQUAD-Map-09, 10.
14. Grants API and encrypted fix upload. SQUAD-Map-25, 26, 22.
15. Expiry in task, notification and server. SQUAD-Map-13, 14.
16. Ghost with retry. SQUAD-Map-15, 16, 18.
17. Audience sheet and Who sees me. SQUAD-Map-08, 29.
18. Peer polling, last seen rules, People list. SQUAD-Map-17, 20, 21, 27.
19. Map tiles with MapLibre and web list view. SQUAD-Map-28.
20. Low battery mode, sign out ends sharing, unlink wipes cache. SQUAD-Map-23, 24, 31.
21. Silent push and sync banner on People. SQUAD-Squad-20, SQUAD-People-22 to 24.
22. Two emulator Maestro run. SQUAD-Map-19, 30.
23. Note file records show "on another phone". SQUAD-NoteEdit-48.

### P3 Phone data

1. `expo-contacts` picker in PersonAdd. SQUAD-PersonAdd-20.
2. Contacts birthdays in Setup (with the onboarding owner).
3. Document scanner module spike, then Scan document. SQUAD-NoteEdit-43.
4. Text recognition and `ocrText` search. SQUAD-NoteEdit-43.
5. `expo-print` PDF export for a note. SQUAD-NoteEdit-44, 45.
6. Share sketch as image. SQUAD-NoteDraw-14.
7. Coarse location for sunrise. SQUAD-Fast-25.
8. Home widget rows for next birthday and next event (with the widget owner). Reads `nextBirthdayIn` and `nextEvent`.
9. Calendar export of a note or an event to `.ics` (optional, `expo-sharing`).

### P4 Quality

1. Shared date helpers in `src/lib/time.ts`, delete the six copies, keep the calendar tests green.
2. Shared haptics, pickers, toast and sheet helpers replace the copies in this group.
3. Notes store to `expo-sqlite`, one row per note, FTS5 search. Keeps SQUAD-Notes-15 green at 20000 notes.
4. Debounced, per record persistence for notes (replaces whole array writes).
5. Jest suites: squad logic, notes format, calendar occurrences, lunar. Coverage gate 80 percent on `features/squad`, `features/notes`, `features/calendar`.
6. Maestro smoke flows in CI nightly, Playwright on every push.
7. Accessibility audit with TalkBack on every screen in the group. Targets, labels, order, font scale 2x.
8. Performance budgets: Notes search under 100 ms at 5000 notes, People first paint under 500 ms with 200 people, Calendar month render under 100 ms with 200 events.
9. Backup and restore includes people, call logs, notes, attachments, sketches, events, fasts.
10. Error handling: hydrate failure screen, sync failure banner, storage full state.
11. Missed wish ping opens Midnight on next launch, once, via `deliveredAt` (REVIEW P4).
12. Honest save indicator tied to the write (SQUAD-NoteEdit-04 and 05 stay green with the SQLite path).

## Open questions

Only decisions the product owner must make.

1. Hero rule: 7 days before a birthday, is that right, or do you want 14 or 30?
2. Overdue copy: show "7 days late" instead of "Today" on Squad rows? The artboard says "Today".
3. May People add an "Everyone" section? Without it a person with no gap and no birthday has no list entry.
4. Invite and Accept screens, the Invite row on Person, the audience sheet and "Who sees me" have no artboard. Who designs them?
5. "Until I stop" as a fourth time box? REVIEW lists it, the artboard and SCOPE list 15 min, 1 hour, 8 hours.
6. "We spoke" from a friend: ask before counting (current spec) or count it automatically?
7. Map tiles. OpenStreetMap's own tiles are not allowed for app traffic. Pick a free provider with a key (MapTiler, Stadia), or self hosted PMTiles on free storage?
8. Play Store: do you plan a Play release? If yes, background location needs a Play declaration and review. Sideloaded APKs do not.
9. Fasts: opt in at Setup (spec) or keep Ekadashi and Purnima as the starter set from SCOPE?
10. Should every computed fast date need Confirm, including Purnima? The artboard shows Purnima without it.
11. Which tradition rule for Ekadashi (Smarta or Vaishnava)? The app computes one and you confirm. Do you want a switch?
12. Inline text formatting in notes (bold one word) needs a rich text engine. Accept paragraph level formatting in P1 and decide on a WebView editor later?
13. Notes sharing with the squad (P2): view only, or edit together? Edit together means a merge rule beyond last write wins.
14. "Make a goal" next to "Make a task" in NoteEdit: yes or no?
15. Truthful tips on EventAdd (Flight, Day off, Fast) until the habit rest, meal pause and packing list links exist, or build the links in P1 so the artboard copy stays?
16. "Their midnight, their city" (code) against "Her midnight, her city" (artboard). Gender neutral wording approved?
17. Kids: a switcher for more than one kid, and the move of kid data out of the account store. Approve?
18. Do kids appear as birthdays in Squad and Calendar?
19. Calendar: show tasks due and reminders on the month, or keep them on Today only?
20. Festival calendar (Diwali, Holi and others) is a suggested addition. In scope for this group or a separate list?

## Squad revamp (friend-group layer)

- **Who to ping** (orange hero on Squad): the friend most overdue on their call gap, a number breaking ties. WhatsApp, Call and Botim in one tap (`links.ts`), "Add their number" when there is none, and "Already talked? Log it" logs a call with Undo. Hidden when nobody is due. Tests SQUAD-People-30 to 34.
- **Rings**: each face sits in a ring that fills with the share of the call gap gone by and turns green to tomato (`vibe.ts`, `spokering.native.tsx`; web and tests draw a plain ring). Avatars are stickers whose color comes from the name. Rows show a "Birthday in N days" chip inside 30 days. Tests SQUAD-Vibe-01 to 10.
- **Motion**: rows rise in staggered, buttons spring under the thumb, "days late" counts up (`motion.tsx`). Reduced motion shows the end state.
- Copy: empty Squad reads "Add the people you would actually text back."

## Live map (11 Dec 2026)

The Map screen now has a real map. It works like a ride app: the map slides under a pin that stays in the middle, and the pin names the address it lands on.

Rules:

1. The map is MapLibre with OpenStreetMap vector tiles from OpenFreeMap. No key and no bill. Tiles load from the internet.
2. Opening the screen asks for nothing. The location permission is asked only when you tap Find me.
3. Your dot pulses and glides to each new fix. Find me flies the camera to you and follows you until you drag the map.
4. Dragging lifts the pin. Letting go drops it and looks up the address with the phone's own geocoder. Zoomed out past zoom 5 there is no address and nothing saves.
5. A spot saves as Home, Work or a plain spot. Home and Work hold one place each. Saved places stay on this phone (`places` store).
6. Send this spot opens the share sheet with the address and a maps link.
7. Live sharing with the squad still needs squad accounts (P2), so Start sharing stays disabled.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Map-40 | P1 | unit | Two spots | Distance asked | Great-circle metres |
| SQUAD-Map-41 | P1 | unit | A distance | Shown | Metres under 1 km, km above, "Right here" under 25 m |
| SQUAD-Map-42 | P1 | unit | Geocoder parts | Address line built | Street then area, no repeats, "Dropped pin" when empty |
| SQUAD-Map-43 | P1 | unit | A spot | Share text built | Label and a maps link |
| SQUAD-Map-44 | P1 | unit | Saved places | Pin within 60 m of one | That place names the pin |
| SQUAD-Map-45 | P1 | unit | A new fix | Dot steps toward it | Covers part of the gap, snaps when close |
| SQUAD-Map-46 | P1 | unit | Fix accuracy | Zoom picked | Street level when sharp, wider when rough |
| SQUAD-Map-50 | P1 | component | Fresh map | Opened | No permission prompt, save buttons disabled |
| SQUAD-Map-51 | P1 | component | Permission granted | Find me tapped | One prompt, camera flies to you, following on |
| SQUAD-Map-52 | P1 | component | Permission refused | Find me tapped | A line says so, no watching |
| SQUAD-Map-53 | P1 | component | Following | Map dragged and released | Pin lifts, address shows, following stops |
| SQUAD-Map-54 | P1 | component | Zoomed out to a country | Map released | No address, nothing saved |
| SQUAD-Map-55 | P1 | component | A dropped pin | Save as Home twice | One Home, listed, Remove offered on it |
| SQUAD-Map-56 | P1 | component | A saved place | Row tapped | Camera flies there |
| SQUAD-Map-57 | P1 | component | A dropped pin | Send this spot | Share sheet gets address and link |
| SQUAD-Map-58 | P1 | component | Search with no match | Submitted | A line says so, map stays |
| SQUAD-Map-60 | P1 | unit | Same city, two people | `geoKey` | Key is per person and city, ignores case and spacing |
| SQUAD-Map-61 | P1 | unit | People with and without city, cached, tried | `needsGeocode` | Only uncached live people with a city, once |
| SQUAD-Map-62 | P1 | unit | 1 to 8 bubbles | `fanOffsets` | Lone bubble at 0,0, a ring with at least 56 px between bubbles |
| SQUAD-Map-63 | P1 | unit | Pins in one city and elsewhere | `fanOut` | Shared pins fan out in a stable order, lone pins stay |
| SQUAD-Map-64 | P1 | unit | 0, 1, many spots | `fitTarget` | none, point, or west/south/east/north box |
| SQUAD-Map-65 | P1 | unit | Friend with 3, 0, 1 days or none | `friendLines` | Last spoke line and "Pinned in Dubai because you saved it. Not their live spot." |
| SQUAD-Map-66 | P1 | unit | Bubble 0, 3, 40 | `popDelay` | 0, 210, 560 ms (capped) |
| SQUAD-Map-70 | P1 | component | Person with city, no cache | Open Map | One `findPlace`, cached in places `geo`, one bubble at that spot |
| SQUAD-Map-71 | P1 | component | Cached city | Open Map | No lookup, bubble drawn |
| SQUAD-Map-72 | P1 | component | Two people, same city | Open Map | Two bubbles with different fan offsets |
| SQUAD-Map-73 | P1 | component | Friend with number | Tap bubble | Camera flies at zoom 11, card shows honest line, WhatsApp, Call and Open profile on, Close hides it |
| SQUAD-Map-74 | P1 | component | Friend without number | Tap bubble | WhatsApp and Call off, card says to add a number |
| SQUAD-Map-75 | P1 | component | Friend and a fix | Press Fit everyone | One `fit` with the box around both and padding, no `flyTo` |
| SQUAD-Map-76 | P1 | component | Render | Open sheet content | Start sharing off with its line, "On the map" and the not-live note |
| SQUAD-Map-77 | P1 | component | No friends, no fix | Render | No Fit everyone button |
| SQUAD-Map-78 | P1 | component | Lookup finds nothing | Render twice | No bubble, one lookup only |

## Squad filter tabs (11 Dec 2026)

Under the top cards, a sideways row of tabs: All, then Friends, Family, Relatives, Work, each with its count. Only kinds you have show. One tap filters "Don’t ghost them" and the list below, which takes the tab's name. The birthday and Who to ping cards stay as they are. With everyone of one kind there are no tabs.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Vibe-20 | P1 | unit | People of several kinds | Tabs built | All first, then each kind present with counts; none for one kind |
| SQUAD-People-40 | P1 | component | 2 friends, 1 family | Tap Family | Lists show only family, list titled Family |
| SQUAD-People-41 | P1 | component | Everyone a friend | Render | No tabs, list titled Everyone |

## Squad, faster to use (12 Dec 2026)

A row of faces sits at the top, like stories: people you owe a call first, then birthdays inside a week, then the rest. A tomato dot means a call is due, a butter dot a birthday. Tap opens the person. Hold a face or any row for quick actions: WhatsApp, Call, Botim, We spoke, Open profile. Rows under "Don’t ghost them" end in a tick button that logs a chat in one tap, with Undo. The header counts people and calls owed. The map row says how many friends are pinned.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Vibe-21 | P1 | unit | Late callers, a birthday in 3 days, others | Strip built | Most late first, then birthday, then by name, with badges |
| SQUAD-Vibe-22 | P1 | unit | People and calls | Line built | "2 people. 1 to call." or "All caught up." |
| SQUAD-People-50 | P1 | component | One late caller, one other | Render | Strip: Add, late caller with badge, other; header counts |
| SQUAD-People-51 | P1 | component | A person with a number | Hold their face, tap We spoke | Sheet with five actions; call logged; sheet closes |
| SQUAD-People-52 | P1 | component | A person with no number | Hold their face | "Add their number", no dead buttons |
| SQUAD-People-53 | P1 | component | A row under Don’t ghost them | Tap its tick | Call logged, no navigation |
| SQUAD-People-54 | P1 | component | One person with a city | Render | "1 friend on the map" |

## Birthday wishes with emoji (13 Dec 2026)

Person gets `callAs` ("What you call them", e.g. "Kuber bhaiya"). Default wishes are warm, carry emoji and differ by relationship, with "Another wish" cycling through the set.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Wish-60 | P1 | unit | Family, call name "Kuber bhaiya" | Default wish | "Wish you a very happy birthday Kuber bhaiya. May God bless you always ❤️🥳" |
| SQUAD-Wish-61 | P1 | unit | No call name | Default wish | Uses the first name |
| SQUAD-Wish-62 | P1 | unit | Relative | Another wish x3 | Three different wishes with the name and emoji, then back to the first |
| SQUAD-Wish-63 | P1 | unit | Own wish typed | Wish | The typed text |
| SQUAD-Wish-64 | P1 | component | Person with a birthday and a number | Tap Send a birthday wish on their page | Opens WhatsApp with the wish text; marked wished for the year |
| SQUAD-Wish-65 | P1 | component | Person without a birthday | Render | No wish row |

## Add from contacts, swipe deck (13 Dec 2026)

Screen `ContactSwipe`, from a row on Squad. Reads the phone book on the phone only (asks for Contacts), never saves it. One card at a time: swipe right or "Add to squad" adds them with the picked tab (Friend, Family, Relative, Work), number, birthday and Instagram; swipe left or "Skip" stores the contact id in `contactSkips` so it never comes back. Undo on both. People already in the squad (same contact, number or name) are not offered.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Swipe-01 | P1 | unit | Squad and skips | Deck | Hides same contact, same number (any prefix), same name, skipped |
| SQUAD-Swipe-02 | P1 | unit | Deleted person, contact saved twice | Deck | Deleted comes back; duplicate shows once |
| SQUAD-Swipe-10 | P1 | component | 3 contacts | Family, Add to squad | Saved with tab, number, birthday, contact id; toast; 2 to go |
| SQUAD-Swipe-11 | P1 | component | Deck | Skip, then Undo | Skip stored, then removed |
| SQUAD-Swipe-12 | P1 | component | Screen reader | Increment action | Adds the top card |
| SQUAD-Swipe-13 | P1 | component | Permission denied | Open | Says why, offers settings, reads nothing |
| SQUAD-Swipe-14 | P1 | component | Everyone skipped | Open | "That's everyone." |

| SQUAD-Swipe-15 | P1 | component | 40 contacts | Type a name in Find someone | Deck narrows to matches with a match count; no match says so and offers Clear search |
| SQUAD-Swipe-16 | P1 | component | One person just added | Look at screen | Open <name> link opens their page; Done in the header leaves the deck |
## Squad board, faces not rows (23 Dec 2026)

The Squad root shows people as faces and cards, not as lists of text. Top to bottom on a phone: the face strip, the birthday card, Who to ping, three shortcuts, the birthday rail, search, tabs, the Don’t ghost them rail, the Everyone wall.

- **Birthday card.** The wish sits in a speech bubble you edit in place. "When" is a pill beside the name.
- **Who to ping.** Face, name, one line why, then a bar of equal keys: WhatsApp, Call, Botim, We spoke. No number shows one "Add their number" button and We spoke. The late count is a pill in the corner.
- **Action keys.** Each key is a round mark with its name under it: WhatsApp in its green with its real mark, a blue phone for Call, Botim, and a ticked speech bubble on butter for We spoke. The quick sheet (hold a face) shows the same four keys, then Open profile. Marks of other companies are copied as is from the Simple Icons set into `src/features/squad/brand-marks.ts`, never drawn by hand. Botim is not in that set, so it shows its initial until its own logo file is added.
- **Shortcuts.** Round icon keys with one word under each: Map (with the count of friends on the map), Contacts, Log (only where the call log reads), Roulette (only while Roulette is on). The screen reader hears the full line the old row had, e.g. "Squad roulette, Let fate pick who to call".
- **Next birthday.** A sideways rail of calendar leaves: month, day, face, first name, days to go. Tap opens the person. Read out as "Zoya, 20 December, in 10 days".
- **Don’t ghost them.** One sideways rail of cards, most late first: ringed face, name, a due pill (tomato late, butter today or tomorrow) and a tick that logs a chat in one tap. One line tall however many people are late, so Everyone is always close. Past 12 cards the rail mounts only the ones near the screen. There is no "Show more".
- **Everyone.** A wall of faces, A to Z, as many across as fit and never fewer than three: on a narrow phone the faces get smaller instead. The wall's width is floored before the tiles are sized, since a phone's width is rarely whole (a Fold cover is 368.76) and a tile a hair too wide drops the third face to the next line. A gift badge marks a birthday chip. Tap opens the person, hold opens quick actions. Past 30 people the wall is drawn line by line in a virtualised list. There are no letter headings: search and tabs are how you find someone.
- **Search results** stay rows, since a result needs its details.
- Wide screens keep the bento on top, then the rail and the wall at full width.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-People-04 | P1 | component | A birthday 8 days away | Render | A calendar leaf under Next birthday, no hero |
| SQUAD-People-40 | P1 | component | Three coming birthdays | Render, tap one | Leaves in date order, each opens its person |
| SQUAD-People-17 | P1 | component | 40 people | Render | Face wall mounts whole lines only, not all 40, inside the paint budget |
| SQUAD-People-53 | P1 | component | A card on the Don’t ghost them rail | Tap its tick | Call logged, no navigation |
| SQUAD-People-54 | P1 | component | One person with a city | Render | Map key says "Where y’all at, 1 friend on the map" and shows 1 |
| FIND-Hide-04 | P1 | component | Roulette off | Squad | No Roulette key, Contacts stays |
| SQUAD-Board-01 | P1 | component | A wall 336.76 wide (Fold cover) | Layout | Three faces on a line |
| SQUAD-Board-02 | P1 | component | A wall 288, 264 or 248 wide | Layout | Still three faces on a line |
| SQUAD-Board-03 | P1 | component | A wall 700 wide | Layout | Six on a line, all tiles one width |
| SQUAD-Board-04 | P1 | unit | Widths with a fraction | colsFor | Width floored; least and most kept; a line never overflows |
| SQUAD-Board-05 | P1 | component | An action key | Tap | One button with the mark, its name and its spoken label |
| SQUAD-Board-06 | P1 | unit | The WhatsApp mark | Read | The Simple Icons path in #25D366 |

## Squad orbit (23 Dec 2026)

The top of Squad is an orbit: you in the middle, up to 14 people on three rings. Just spoke is close, Late is far out. Tap a face and the card below shows them, with the same four keys. Log a chat and their face glides to the inner ring while the next late friend steps up. "Top of Squad" in Settings brings back the row of faces (Orbit, Faces). With no call gap and no logged call for anyone, the row of faces shows.

- Order on a phone: search, orbit, the card, birthdays, shortcuts, next birthday, tabs, Don’t ghost them, Everyone. Past 30 people the tabs stay on top while you scroll.
- Only one birthday wish is open. The others are one line each and swap in with a tap.
- The ring round a face fills as the gap runs out, and the words under it say when you last spoke.
- Smooth scrolling: rings are plain SVG or a border, never a canvas per face. Entrances and presses are style animations with no per-frame code. The big list draws several screens ahead, and a photo already checked shows on its first frame.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Orbit-01 | P1 | unit | People with and without a gap | zoneOf | Late, soon or fresh; no gap is never late |
| SQUAD-Orbit-02 | P1 | unit | 9 late, 6 soon, 6 fresh | pickOrbit | 6, 4 and 4 people, most late first, 3 more counted |
| SQUAD-Orbit-03 | P1 | unit | 14 people, four widths | placeOrbit | All inside, no face on another |
| SQUAD-Orbit-04 | P1 | unit | One chat logged | placeOrbit again | One face moves, the rest stay |
| SQUAD-Orbit-05 | P3 | unit | Any size | rings | Late is the widest |
| SQUAD-Orbit-06 | P2 | unit | A gap a quarter gone | arcOf, agoShort | A quarter ring; the words match |
| SQUAD-Orbit-10 | P1 | component | One late, one fresh | Tap the fresh face, then Next | The card follows |
| SQUAD-Orbit-11 | P1 | component | One late friend | We spoke, then hold the face | Inner ring; quick actions open |
| SQUAD-People-55 | P1 | component | Two birthdays tonight | Tap the closed one | The open wish swaps |

### Light on the orbit

Three Skia effects, each on one canvas, each stops by itself, none with reduced motion: ripples behind the orbit for 7 seconds after the page opens, a ring of light and specks where someone lands after a logged chat, and lines of light with sparks on the globe from you to your people. The web draws the first two with plain views and the third as map lines.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Orbit-07 | P2 | unit | The ripples | 0, 2 and 7 seconds | Faint, full, faint again |
| SQUAD-Orbit-08 | P2 | unit | The specks | A landing plays | They fly out and are gone at the end |

## Everyone on the map (23 Dec 2026)

Every live person is on the map. A saved city is certain. Without one the spot is a guess, in this order: their time zone, the country of their phone number, your own time zone. A guess has a dashed ring, says it is a guess on its card, offers "Set their city", adds no glow and gets no line. This replaces the rule in SQUAD-Map-78 and SQUAD-Map-85 where people without a city were left out.

People too close to draw apart share a bunch: faces packed like honeycomb, up to 37, then a count. Up to 7 faces are big enough to tap one by one. A tap on a bigger bunch or on its name opens the list, and the camera goes close enough for the bunch to come apart.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Where-01 | P1 | unit | City, zone, phone, nothing | placeOf | Used in that order, never null |
| SQUAD-Where-02 | P1 | unit | Phone numbers | countryOfPhone | Longest code wins, no code is null |
| SQUAD-Where-03 | P1 | unit | 2 to 37 faces | honeycomb | No face on another |
| SQUAD-Where-04 | P1 | unit | 60 people, four zooms | bunches | Everyone once, no bunch on another |
| SQUAD-Where-05 | P2 | unit | Two cities | arcAt, projectAt | Ends on the ground, hidden behind the planet |
| SQUAD-Where-06 | P2 | unit | Tokyo to San Francisco | arcLines | No jump at the date line |
| SQUAD-Map-87 | P1 | component | Four people, one city | Open Map | All four on it, three are guesses |
| SQUAD-Map-88 | P1 | component | Dubai and Abu Dhabi | Tap the bunch, zoom in | Fits both, then two bubbles |
| SQUAD-Map-89 | P2 | component | A saved city and a guess | Open Map | One line of light |

## Several numbers, merge and delete

- A person keeps one main number (`phone`) and any others (`phones`). Read both with `numbersOf`. Wishes and the map use the main one.
- WhatsApp, Call and Botim on Squad and on their page ask which number when there is more than one.
- Calls and texts from any of their numbers count as theirs. A contact brings every number it has.
- The swipe deck folds contacts with the same full name or a shared number into one card.
- Their page ends with Manage: Merge with someone, and Delete. Holding a face offers both. Both have Undo.
- In a merge the open person wins. Blanks are filled from the double. Numbers, contact ids, calls, texts, talking points, memories, stories and reminders come over.
- Flick never sees any of the numbers.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SQUAD-Merge-01 | P1 | unit | A contact with three numbers | fromContact | Mobile first, no repeats |
| SQUAD-Merge-02 | P1 | unit | Two numbers | match | Either one finds them |
| SQUAD-Merge-03 | P1 | unit | One person saved twice | deckOf | One card, both numbers |
| SQUAD-Merge-04 | P1 | unit | Two people | mergeIn, undo | One person, then both as before |
| SQUAD-Merge-05 | P1 | unit | Same or missing person | mergeIn | Nothing changes |
| SQUAD-Merge-06 | P1 | unit | Similar names, shared number | twinsOf | Doubles found, others not |
| SQUAD-Merge-07 | P1 | unit | Texts, a delete | Undo | Texts are back |
| SQUAD-Merge-10 | P1 | component | PersonAdd | Second number, Make main, Save | Saved in that order |
| SQUAD-Merge-11 | P1 | component | Two numbers | Call | Asks which, dials it |
| SQUAD-Merge-12 | P1 | component | Memory, story, reminder of the double | Merge, Undo | Moved, then back |
| SQUAD-Merge-13 | P1 | component | Person page | Delete, Undo | Asks, deletes, restores |
| SQUAD-Merge-14 | P1 | component | Hold a face | Merge or Delete | Opens that step on their page |
