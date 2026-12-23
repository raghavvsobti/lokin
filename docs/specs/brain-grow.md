# Brain: Grow, Manifest, Vision board and Zen mode

Screens: Grow, Manifest, ManifestPing, ManifestSession, ManifestAdd, VisionBoard, Meditate, MeditatePlay, MeditateAdd.
Features: `src/features/grow`, `src/features/manifest`, `src/features/zen`.
Test ID prefix: `brain-grow`.

## Summary

This group is the self-growth corner of the Brain tab. Grow ("Level up") holds skills and a daily learn pick. Manifest it holds statements with several daily reminder times, a recording, a vision board and a flame. Zen mode plays the user's own meditation audio and keeps its own streak.

The core loops work. Sessions complete, the flame rule matches SCOPE, audio plays from a real file and the streak maths is pure. But a new user opens a stranger's life: three manifestations at day 64, 281 and 342, a 12 day flame, 9 days of zen, a promotion that "came true". Audio and photos are stored as cache URIs that Android can delete. Several controls do nothing or lie (wallpaper, Reminder, Daily goal, Say it). Edit and delete screens exist but no button reaches them.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Test prefix is `GROW` (D2).
- The media module in this spec is the shared F8 module with `media/<feature>/` paths and `MediaRef` records. This spec keeps its size guards, undo windows and missing-file states.
- Kinds `manifest`, `zen` and `learn` exist from P1 (D12). Zen mutes foreground ping sound through `muteForeground` (F6).
- Stat names map to F5.1 ids (`manifest.streak`, `zen.streak`, `grow.skillCount`). Events listed here mean store changes (D37).

## Absurd or funny today

1. **A stranger's goals are yours.** First run shows "I am strong, calm and ready for my 10 km run." at "Day 64", "Home with a balcony" at "Day 342", "See Japan in spring" at "Day 281" (`src/features/manifest/store.ts:155-157`, `Manifest.tsx:86`). Why bad: a new user has "manifested" for a year on day one. Fix: empty first run, seed only behind the demo switch. Phase P1.
2. **A flame you never earned.** `lit` is seeded with 12 days (`manifest/store.ts:186`) and today shows 4 sessions already done (`:179-185`). The hero opens on "12 days" (`Manifest.tsx:53`). Fix: empty `lit` and `marks` on first run. P1.
3. **Zen streak of 9 days from nothing.** `seedLog` fakes 9 days of 10 to 15 minutes (`zen/store.ts:35-37`). Fix: empty log. P1.
4. **Sample meditations that play silence.** Four sessions with `uri: null` ("morning-calm.mp3", "Downloads folder", 11 MB) run a silent timer with a breathing circle (`zen/store.ts:39-47`, `playback.ts:41-83`). The user hears nothing and still earns streak seconds (`MeditatePlay.tsx:60-70`). Fix: no sample sessions on a real account. In demo mode label them "Sample, no sound". P1.
5. **Seeded recordings count as "played".** `run-10k.m4a` has no file. A silent 72 s timer then sets `heard` (`playback.ts:76-79`, `ManifestSession.tsx:59`). Fix: demo only, and mark "Sample, no sound". P1.
6. **"Say it" is a button that counts nothing.** It writes `saidOn` in the grow store (`grow/store.ts:31`) which feeds no streak, no mark and no stats. Brain shows "Said 12 days" as fixed text (`src/app/brain.tsx:80`). Fix: "Say it" opens the next pending ManifestSession. Brain row reads the manifest streak. P1.
7. **Brain rows are fixed text.** "Zen mode 9 days", "Said 12 days", "3 skills" (`brain.tsx:79-81`) never move. Fix: read the stats layer. P1.
8. **Grow shows only the first manifestation.** `items[0]` (`Grow.tsx:22`). If the user deletes or reorders, the hero changes for no reason. Fix: show the next pending session's statement, else the first. P1.
9. **Skills cannot be logged.** Guitar "12 of 20 hours" is seeded (`grow/store.ts:19-21`) and no screen adds hours. The + button opens GoalAdd (`Grow.tsx:32`), a different feature that also seeds `kind: 'Skill'` rows (`goals/store.ts:9`). Two skill lists can disagree. SCOPE promises "log practice, keep a streak". Fix: one skill source, log practice, streak. P1 and P4.
10. **Division by zero.** `s.hours / s.target` with a zero target gives NaN and Infinity (`Grow.tsx:29,50`). The bar never caps at 100. Fix: guard, cap and show "Done" past target. P1.
11. **"Learn today" lies when the list is empty.** It says "You learned everything on your list." for a user with an empty list (`Grow.tsx:58`). Fix: separate empty copy. P1.
12. **Topics cannot be added.** Five seeded questions, no add, edit or delete, no note, no flash card link (`grow/store.ts:23-29`). SCOPE promises "your own list of topics and links" and "turn notes into flash cards". Fix: add and edit topic. P1, cards link P4.
13. **"Mark done" is a toggle with no date check.** Undo clears `doneOn` for any day (`grow/store.ts:32-33`). Tapping a past-done topic in "My list" re-dates it as unlearned. Fix: separate "learned on" from "today" and keep history. P1.
14. **Manifestations cannot be edited or deleted.** ManifestAdd supports an `id` (`ManifestAdd.tsx:43,48`) and no screen links to it. `remove` has no caller. Notifications of a deleted item would never cancel (`schedule.ts:24` is unused). Fix: edit and delete with confirm and undo. P1.
15. **Zen sessions cannot be edited or deleted.** Same: `MeditateAdd` takes an id (`MeditateAdd.tsx:33`) and `remove` has no caller (`zen/store.ts:58`). The audio file is never freed. Fix: edit, delete, free the file. P1.
16. **"Came true" has no way in.** The list renders (`Manifest.tsx:97-100`) but nothing writes `cameTrue`. Seeded entries "Promotion at work, 3 Aug" and "Bought my first car, Mar 2024" with a link to CarCheck are someone else's life. SCOPE lists it as a feature. Fix: "It came true" action, date picker, optional note, retire the manifestation. P1.
17. **Audio and photos live in the cache.** `copyToCacheDirectory: true` in both pickers (`ManifestAdd.tsx:91`, `MeditateAdd.tsx:49`), the recorder writes its own cache file, and the image picker returns cache copies (`VisionBoard.tsx:72-74`). Android clears cache under storage pressure and on "Clear cache". The user loses recordings and the vision board silently, and `PictureFill` shows a blank tile (`parts.tsx:11`). Fix: copy into the document directory at save time. P1.
18. **Deleting does not delete files.** Removing a picture or session drops only the record (`manifest/store.ts:208`, `zen/store.ts:58`). Even with the fix in 17 files would pile up. Fix: delete the file with the record, sweep orphans. P1.
19. **Absolute file URIs in the store.** The app id or storage root can change on restore, and sync (P2) cannot move them. Fix: store a relative file name, resolve at read time. P1.
20. **Pinned to a stale ping.** A notification carries `{ to, kind }` only (`notify.ts:47`) and the root listener calls `go(to)` with no params (`_layout.tsx:41-44`). Session opens "the next pending", not the one that rang. Two manifestations at 6:30 am ring twice and open the same one. Fix: send `id` and `time` in data and pass them on. P1.
21. **The ping fires after the work is done.** Daily triggers are static (`notify.ts:48`). The 10 pm ping fires at 10 pm even if the user finished at 9:55. Fix: cancel today's remaining ping on completion and re-arm tomorrow, or a one-day schedule rolled each launch. P1.
22. **Ping copy cannot match the screen.** The real notification says "Manifest time. 1 of 3 today" plus the statement (`schedule.ts:17`). The ManifestPing artboard also says "Finish this one and your flame lights up." (`ManifestPing.tsx:42`). A real notification cannot know that. Numbering "1 of 3" counts per manifestation while the Manifest hero counts per time slot (`store.ts:121-128`). Fix: one counting rule, copy that holds true when delivered. P1.
23. **ManifestPing is a fake lock screen inside the app.** It draws a clock and a notification card (`ManifestPing.tsx:46-64`) and any user can navigate to it. It is an artboard for the OS notification, not a screen. Fix: keep as a dev preview only, route real taps to the session, add full-screen intent only if the product owner wants it. P1.
24. **Time steppers instead of a clock.** "−1 h", "−15", "+15", "+1 h" (`ManifestAdd.tsx:183-186`). Fix: real time picker. P1.
25. **Default times are the sample's times.** A new manifestation gets 6:30 am, 1:00 pm, 10:00 pm (`ManifestAdd.tsx:53`). Placeholder text is "strong, calm and ready for my 10 km run." (`:139`). Fix: one default time, neutral placeholder. P1.
26. **"Add a time" suggests 4:00 pm first** (`ManifestAdd.tsx:20`). Fix: suggest the next free round hour. P1.
27. **Duplicate times vanish silently.** `new Set(times)` on save (`ManifestAdd.tsx:113`). Fix: block with a message. P1.
28. **Zero times saves.** Save does not check that `times` has one entry (`ManifestAdd.tsx:108-133`). The item can never light the flame and "Add a reminder time to start" shows (`Manifest.tsx:42`). Fix: require one time or save as "Paused". P1.
29. **Editing a time orphans today's marks.** Marks are keyed `id@time` (`store.ts:75`). Move 1:00 pm to 1:30 pm and a finished session reverts to pending. Fix: key marks by a stable `slotId`. P1.
30. **Cancel loses a recording.** Leaving ManifestAdd keeps the recorder's file in cache, the draft vanishes, and the vision board links (`for`) point to an id that was never saved (`ManifestAdd.tsx:143`). Fix: draft stays in memory, files are moved on save, links apply on save. P1.
31. **Save navigates away before scheduling.** `back('Manifest')` runs before permission and scheduling (`ManifestAdd.tsx:127-132`). Denied notifications show no message. The user thinks reminders exist. Fix: show "Reminders are off" banner and a button to Settings. P1.
32. **Seeded items schedule on first view of Manifest.** The effect at `Manifest.tsx:33-39` schedules pings on screen open, with no permission request. A user who never opens the screen gets no pings. Fix: schedule on save and on launch reconcile. P1.
33. **Permission on the wrong moment.** `askPermission` runs after Save (`ManifestAdd.tsx:129`). Fix: ask when the first time is added, explain why. P1.
34. **Microphone denial dead-ends.** Alert says "Allow the microphone for Betterish" with no button to settings (`ManifestAdd.tsx:79`). Fix: "Open settings" action. P1.
35. **Recording is capped by nothing.** No max length, no storage check, no level meter, no preview before keeping, no re-record warning (`ManifestAdd.tsx:68-88`). A tap on "Record" over an existing recording replaces it with no undo. Fix: preview, max 10 min, replace confirm. P1.
36. **Recording name is a date.** "my-voice-2026-12-10.m4a" is shown to the user (`ManifestAdd.tsx:73,150`). Two recordings on a day collide in name. Fix: show "Your voice, 1:12". P1.
37. **File name and length in a 92 pt tile.** `${rec.name}, ${clock(rec.secs)}` can wrap to three lines in a tile of fixed height 92 (`ManifestAdd.tsx:148-156`). Fix: min height, wrap. P1.
38. **Listen mode can be skipped by another route.** `heard` is set by `onEnd` (`ManifestSession.tsx:59`). `didJustFinish` can fire again after a seek or a reload, and seeded recordings have a timer. On first load of a file with unknown duration `secs` is 0 until measured. Fix: count heard only after at least 90% of the length played in real time. P1.
39. **Session screen shows "undefined" for a missing recording name.** `${rec?.name}. ${clock(...)}` runs only when `rec` is set, but a recording whose file was deleted still shows a play button that does nothing (`ManifestSession.tsx:82,112`). Fix: detect missing file and show "Recording missing. Record again". P1.
40. **Reading is a self-attested switch.** "I read it" toggles with no timer (`ManifestSession.tsx:102`). Product decision, but a two-second tap lights the flame. Fix: optional minimum dwell (open question). P4.
41. **Completed session cannot be undone.** `complete` is one way (`store.ts:191-197`). A mis-tap on "Mark 10 pm done" locks it. Fix: undo toast for 10 s. P1.
42. **Midnight rollover leaves a stale screen.** `today = dayKey()` is read once per render (`Manifest.tsx:25`, `ManifestSession.tsx:37`). A screen left open at 11:59 pm marks yesterday's session after midnight. Fix: `useToday()` hook that re-renders at local midnight and on app resume. P1 (helper in P4).
43. **A day that cannot be lit.** `dayComplete` needs every session (`store.ts:101-104`), and a manifestation added at 4 pm with a 6:30 am slot already past ends the day unlit. Fix: new items start counting tomorrow unless the user chooses "today too". P1.
44. **The streak never goes down for deleted work.** `lit` stores days and `complete` only adds (`store.ts:195`). Fine, but deleting the only manifestation leaves the streak number and a hero with no sessions. Fix: define behaviour (keep best streak, `lit` unchanged, hero empty state). P1.
45. **Zen "10 min a day keeps it lit" is false.** The hero text uses `goalMin` (`Meditate.tsx:40`) and the streak uses the constant `STREAK_SECS` of 5 min (`zen/store.ts:20,63`). MeditateAdd says "Counts for streak after 5 min" (`MeditateAdd.tsx:91`) and MeditatePlay says "after 5 minutes" (`MeditatePlay.tsx:91`). Three screens, two numbers. Fix: streak threshold is `goalMin`. P1.
46. **"Daily goal" is a tap-to-cycle row.** 5, 10, 15 ... 30 then back to 5 (`zen/store.ts:60`, `Meditate.tsx:75`). No picker, no accessibility value, one slip changes your streak rule. Fix: stepper sheet 5 to 60 and changes apply from tomorrow. P1.
47. **Zen "Reminder" row is fixed text.** Trail "6:30 am" is seeded, never writable, no setter in the store, and the row opens generic AlarmEdit (`zen/store.ts:42`, `Meditate.tsx:76`, `MeditateAdd.tsx:93`). Nothing is scheduled. Fix: a real daily zen ping with a time picker. P1.
48. **Streak counts time the audio was stalled.** The player counts one second per tick while `play.playing` (`MeditatePlay.tsx:62-70`). On a stalled buffer or a call interruption `playing` can stay true. Fix: count from player `currentTime` deltas. P1.
49. **Streak seconds leak on exit.** Up to 4 seconds in `pending` flush on unmount (`MeditatePlay.tsx:70`). If the OS kills the app, they are lost. Acceptable but session total is not saved. Fix: flush every 5 s plus on AppState change. P1.
50. **Week strip assumes Monday start and English.** `WEEK` is a fixed array (`Meditate.tsx:12,25`). Users in locales that start the week on Sunday or Saturday see a different week. Fix: locale first day of week, localised weekday names. P1.
51. **Breathing text drifts from the circle.** The label flips on a separate `setInterval` (`MeditatePlay.tsx:28`) while the circle runs on Reanimated, and "4 seconds" is static text (`:39`). With reduce motion the label still flips but the circle is still. SCOPE says an 8 s cycle. Fix: drive both from one clock. P1.
52. **"Plays with the screen off" is not verified.** The copy at `MeditatePlay.tsx:91` promises it. `shouldPlayInBackground` is set (`playback.ts:54`) but `app.json` declares no media playback foreground service or expo-audio background option (`app.json:11-48`). On Android 14 the player can be killed when the screen turns off. Fix: add the plugin option and test on device. P1.
53. **No audio focus handling.** `interruptionMode: 'doNotMix'` is set (`playback.ts:54`) but nothing reacts to a phone call, another app starting, a notification sound, headphone unplug or Bluetooth disconnect. The recorder (`ManifestAdd.tsx:82`) never releases the mode if the call fails. Fix: see "Media storage and audio focus" below. P1.
54. **Two players for one file.** `useAudioLength` makes a hidden `useAudioPlayer` just to read length (`playback.ts:115-119`, used at `ManifestAdd.tsx:60`, `MeditateAdd.tsx:45`). Each leaks a native player and holds audio focus on some devices. Fix: read length once from the picker or the recorder, release. P1.
55. **Picked file can be anything.** `audio/*` includes ringtones, 5 hour podcasts and DRM files. No size or length check, no error on an unplayable file (`MeditateAdd.tsx:49-56`). Fix: validate length 10 s to 3 h, show "Cannot play this file". P1.
56. **"Reading length" is shown as meta text** (`MeditateAdd.tsx:65`) while the length loads, and if loading fails it stays forever, saving as 60 s (`:61`). Fix: show "Could not read length" and block save. P1.
57. **Seeded kind pills mean nothing.** Morning, Sleep, Breathing, Focus are stored and never used to sort, suggest or remind (`zen/store.ts:4`). Fix: use kind for the Zen reminder text and sort, or remove. P4.
58. **Fade is on by default with a floor of 0.05.** `Math.max(0.05, v)` keeps a whisper at the start (`playback.ts:90`). Fade tail uses `duration - time` so a skipped 15 s makes the volume jump. Fix: eased ramps from a clock. P4.
59. **Vision board "Set as wallpaper" does not set a wallpaper.** On Android it opens an alert explaining it cannot (`VisionBoard.tsx:91-97`). On web it opens the slideshow. A button promising a thing it will not do. Fix: P1 rename to "Share picture" or remove. P3 real wallpaper through a native module (WallpaperManager) if the owner wants it.
60. **Header counts all dreams, not the filter.** "6 dreams. Look at it every morning" (`VisionBoard.tsx:100`). With one picture it says "1 dreams". Fix: ICU plural, filter count. P1.
61. **Vision board has no "Love" area.** SCOPE lists body, travel, home, work, love (`SCOPE.md:86`). `AREAS` lacks Love (`manifest/store.ts:33`). Fix: add Love. P1.
62. **Long press is the only way to remove.** Hint says "Long press to remove" (`VisionBoard.tsx:21`). No edit title, no change area, no link to a manifestation, no reorder, no full-screen view. Web removes with no confirm and no undo (`:87`). Fix: tap opens a detail sheet with edit, link, remove and undo. P1.
63. **Seeded art in demo shares tile logic with photos.** Tall tiles alternate by `index % 3` (`VisionBoard.tsx:81`), so adding or removing shifts every tile's height. Fix: store the image aspect ratio. P1.
64. **Slideshow cannot be paused or swiped.** Fixed 4 s timer (`VisionBoard.tsx:17,36`), tap anywhere closes, no screen keep-awake, no previous or next. Progress bars and title colours ignore dark mode. Fix: pause on hold, swipe, keep awake. P4.
65. **Large photos load at full size.** `quality: 0.8` with no resize (`VisionBoard.tsx:72`). Twenty 12 MP photos in a masonry list will stutter. Fix: downscale to 1600 px long edge on import and generate a 400 px thumb. P1.
66. **"6 pictures" is read from the wrong place.** Grow and Manifest print `${pictures} pictures` (`Grow.tsx:79`, `Manifest.tsx:95`) with no singular and ignoring that a ManifestAdd link count may differ. Fix: one selector with plurals. P1.
67. **Titles on tiles are a white chip even in dark mode.** `rgba(255,255,255,.85)` with dark text over a photo (`VisionBoard.tsx:24`). Acceptable on photos, weak on pale art. Fix: scrim gradient. P4.
68. **Manifest list rows show "Day 342" with no meaning.** The trail is days since `since` (`Manifest.tsx:86`). A day you missed still counts. Fix: show "Day 342" only as age and add a per-item streak or hit rate. P4.
69. **A Group row with both `to` and `onPress`.** Rows pass `to: 'ManifestSession'` and an `onPress` (`Manifest.tsx:87-88`). If `Group` resolves `to` first, params are lost. Fix: use one. P1.
70. **No empty state on first run beyond one line.** "Nothing yet. Write your first one" is fine copy but the hero button says "New manifestation" while a hero with "0 days" and "Add a reminder time to start" shows (`Manifest.tsx:42,74,92`). Fix: single empty state with one action. P1.
71. **Everything uses 12 hour English strings.** Times are `'6:30 am'` strings parsed by regex (`time.ts:25`, `notify.ts:28-36`). A 24 hour locale reads "13:00" nowhere and the parser would fall back to 9:00 for bad input. Fix: store minutes since midnight, format by locale. P1.
72. **Nothing is backed up.** Recordings and pictures are not in sync (SCOPE.md:60) and no export exists. Uninstall loses the user's voice. Fix: export. P3 and P4.
73. **Touch targets under 44.** `SmallBtn` height 36 (`ManifestAdd.tsx:26`, hitSlop 4 gives 44 only if the neighbour is not touching), `SkipBtn` is 56 wide with `borderRadius: 23` (a squircle, not a circle) (`MeditatePlay.tsx:49`). Fix: 44 minimum, check. P4.
74. **Tiny text.** 13 pt notes (`ManifestSession.tsx:130`, `MeditatePlay.tsx` 14 pt) and 13 pt week labels (`Meditate.tsx:46`). Fix: 14 pt floor for content that carries meaning. P4.
75. **Local data only.** No account yet, so a phone swap loses every manifestation, streak and the audio. Fix: P2 sync for text records, P3 export for files. P2, P3.

## Screens

### Grow (`src/app/Grow.tsx`)

- Purpose: "Level up". Skills with hours, a daily "learn today" pick, a say-it shortcut, links to Manifest and Vision board.
- Works today:
  - Daily pick is the topic learned today, else the first not learned (`grow/store.ts:37-40`).
  - Mark done toggles `doneOn` (`grow/store.ts:32-33`, `Grow.tsx:60`).
  - List rows are checkboxes with state and 48 pt height (`Grow.tsx:66-67`).
  - Top skill is highlighted in tint (`Grow.tsx:29,50`).
  - Long skill names wrap (`Grow.tsx:47`).
- Fake or broken today:
  - Seeded skills "Guitar, Cooking, Spanish" with 12, 7 and 4 hours (`grow/store.ts:19-21`).
  - No way to log hours. The + opens GoalAdd (`Grow.tsx:32`) and does not write to `useGrow`.
  - Skills duplicate `useGoals` skills (`goals/store.ts:9`).
  - "Say it" writes `saidOn` and nothing reads it but this screen (`Grow.tsx:37`, `grow/store.ts:31`).
  - Hero shows `items[0]` (`Grow.tsx:22`).
  - Fixed-height hero with a 26 pt line on a long statement is fine, but "Manifestation" label does not say which.
  - Divide by zero, no cap (`Grow.tsx:29,50`).
  - `${pictures} pictures` has no singular (`Grow.tsx:79`).
  - Header back goes to `Cards` (`Grow.tsx:32`), correct.
  - No empty state for skills (a map over `[]` renders an empty card titled "Skills") (`Grow.tsx:41-54`).
  - "My list" is a toggle that expands inline and has no add, edit, reorder or delete (`Grow.tsx:61-74`).
- Spec for real behaviour:
  1. First run shows empty states. Skills card: "No skills yet" and a button "Add a skill". Learn card: "Nothing on your list" and a button "Add a topic". Hero hidden until a manifestation exists.
  2. Skills are the single source of truth in `useGrow` (decided here, `useGoals` keeps only `kind: 'Goal'`, open question 1). The + opens a new `SkillAdd` sheet (new route not in artboards, so it needs a design) or reuses `GoalAdd` with kind fixed to Skill and writes to `useGrow`.
  3. Tapping a skill row opens a sheet: "Log practice" with minutes (quick chips 15, 30, 60, plus a number field), date defaulting to today, a note. Save writes a `PracticeLog`. Undo toast for 10 s. Hours shown are the sum of logs, rounded to one decimal.
  4. Progress text: `${hours} of ${target} hours`. Hours under 10 show one decimal, above show none. At or over target show "Done" with a check and cap the bar at 100.
  5. Target hours must be at least 1. Block save otherwise. Guard the division.
  6. Skill streak: consecutive days with a log. Flame on the row after 2 days. Best streak kept. Follows the same rule as habits: a missed day returns it to 0.
  7. Hero: statement of the next pending manifestation session, else the first manifestation, else hidden. Label "Next up, 6:30 am" or "Manifestation".
  8. Hero button "Say it" opens `ManifestSession` for that item and time. It does not toggle anything. Label becomes "All done today" and disabled when the day is lit. Remove `saidOn` and `toggleSaid` (migration drops the field).
  9. Learn today: pick is the first topic with no `doneOn`, or the topic learned today. "Mark done" writes `learnedOn` date and time. Undo is allowed only for today's pick. A done topic from another day cannot be reopened by tapping in "My list", it shows "Learned 3 Dec". A "Learn it again" action creates a copy.
  10. "My list" opens a full-width list in place with: add row at the top (field plus minutes chips 5, 10, 15), swipe or button to edit and delete with confirm, a link field, a note field.
  11. Empty list copy: "Nothing to learn yet. Add a question you are curious about." All learned copy: "You cleared your list. Add more." These are two different states.
  12. "Turn this into a flash card" on a learned topic creates a card in `useCards` (cross-feature, P4).
  13. Stats exposed: `skillsCount`, `skillHours(skillId, range)`, `learnedCount(range)`. Brain row "Level up" reads `skillsCount` with singular and zero forms: "No skills", "1 skill", "3 skills".
  14. Data in: `useGrow`, `useManifest` (next pending). Data out: practice logs, topic done dates.
  15. Offline: all local. Error: a failed write shows a toast "Could not save. Try again".
  16. Accessibility: each skill row is one accessible element "Guitar, 12 of 20 hours, 60 percent, double tap to log practice". Progress bars carry `accessibilityRole="progressbar"` and values. The pick card reads title, minutes, state. Targets 44 pt or more.
  17. Edge cases: 200 skills (virtualise), names 60 characters wrap, hours to 10,000, day rollover at midnight (use the shared `useToday`), leap day 29 Feb in logs, time zone change moves a log's day only if it was created that day (store `day` as a string, not derived from `createdAt`).
- Data model:

```ts
type Skill = {
  id: string
  name: string
  targetHours: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
type PracticeLog = {
  id: string
  skillId: string
  day: string          // 'YYYY-MM-DD' in the device zone at log time
  minutes: number
  note: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
type Topic = {
  id: string
  title: string
  mins: number
  link: string | null
  note: string
  learnedOn: string | null  // 'YYYY-MM-DD'
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
```

- Dependencies: `useManifest` (next pending), `useGoals` (migrate skills), stats layer (P1), `useCards` (P4), toast helper (P4 shared). No new native modules.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-Grow-01 | P1 | component | Fresh install, demo off | Open Grow | Skills card shows "No skills yet" and "Add a skill". No seeded names appear |
| GROW-Grow-02 | P1 | component | Fresh install | Open Grow | Learn card shows "Nothing on your list" and "Add a topic". Hero is absent |
| GROW-Grow-03 | P1 | unit | Skill target 0 | Compute progress | Save is rejected. Progress helper returns 0, never NaN |
| GROW-Grow-04 | P1 | unit | Skill hours 25, target 20 | Compute progress | Percent is 100 and label is "Done" |
| GROW-Grow-05 | P1 | component | Skill "Guitar" with no logs | Log 45 min for today | Row reads "0.8 of 20 hours" and the stat `skillHours` is 0.75 |
| GROW-Grow-06 | P1 | component | One log just added | Tap Undo within 10 s | Log is soft deleted and hours revert |
| GROW-Grow-07 | P1 | unit | Logs on days D, D-1, D-3 | Compute skill streak on D | Streak is 2. Best is 2 |
| GROW-Grow-08 | P1 | component | Manifestation with a pending 1:00 pm session | Open Grow | Hero shows its statement and "Next up, 1 pm" |
| GROW-Grow-09 | P1 | component | Hero showing | Tap "Say it" | Router pushes `ManifestSession` with `id` and `time`. No store field named `saidOn` changes |
| GROW-Grow-10 | P1 | component | All sessions done today | Open Grow | Hero button reads "All done today" and is disabled |
| GROW-Grow-11 | P1 | component | Two topics | Tap "Mark done" on the pick | `learnedOn` is today. Pick moves to topic two after reload |
| GROW-Grow-12 | P1 | component | Topic learned on another day | Tap its row in "My list" | Nothing reopens. Row reads "Learned" with the date |
| GROW-Grow-13 | P1 | component | Empty topic list vs all learned | Open Grow each time | Two different copies from requirement 11 |
| GROW-Grow-14 | P1 | component | Add topic with a 120 character title | Save | Title wraps in full in the list. No truncation |
| GROW-Grow-15 | P1 | component | A topic and a skill | Delete each | Confirm sheet shows. After confirm they are soft deleted and the stats drop |
| GROW-Grow-16 | P1 | unit | `skillsCount` selector | Add and delete a skill | Selector returns 1 then 0. Brain row reads "1 skill" then "No skills" |
| GROW-Grow-17 | P1 | component | Screen reader on | Focus a skill row | Announces name, hours, percent and the log hint |
| GROW-Grow-18 | P1 | unit | Clock set to 23:59 then 00:01 | `useToday` ticks | Pick and "learned today" recompute for the new day |
| GROW-Grow-19 | P1 | unit | Old store version with `saidOn` and seeded skills | Migrate | `saidOn` dropped. User-entered skills kept. Seed rows dropped only if `demo` was never on |
| GROW-Grow-20 | P1 | e2e (Playwright) | Empty app | Add skill, log 60 min, add topic, mark done | Skills and learn cards update and survive reload |
| GROW-Grow-21 | P4 | component | Learned topic | Tap "Make a flash card" | A card exists in `useCards` with the topic as front |

### Manifest (`src/app/Manifest.tsx`)

- Purpose: "Manifest it". Today's flame and session tiles, the list of manifestations, a link to the vision board, the "came true" log.
- Works today:
  - Slot tiles per time with done state and accessible labels (`Manifest.tsx:57-70`).
  - Status text for no times, lit, and "N to go" (`Manifest.tsx:41-45`).
  - "Start 6:30 am session now" goes to the next pending session (`Manifest.tsx:71-72`).
  - Streak counts consecutive lit days with today counted when lit (`store.ts:107-116`).
  - Singular "1 day" (`Manifest.tsx:53`).
  - Pure helpers `sessionsOf`, `slotsOf`, `nextPending`, `modeMet`, `dayComplete` match SCOPE.md:307 (`store.ts:80-132`).
- Fake or broken today:
  - Three seeded manifestations, 12 lit days, pre-done marks, two came-true entries (`store.ts:155-186,174-177`).
  - No edit or delete, no entry to `ManifestAdd` with an id (grep: no caller). `remove` unused (`store.ts:204`).
  - Pings scheduled on first screen open, not on creation or launch (`Manifest.tsx:33-39`).
  - `today` computed per render, not at midnight (`Manifest.tsx:25`).
  - "Came true" cannot be added.
  - "Day 342" trail (`Manifest.tsx:86`).
  - Row has both `to` and `onPress` (`Manifest.tsx:87-88`).
  - "Vision board, 6 pictures" with no plural (`Manifest.tsx:95`).
  - Hero tile `minWidth: 92` and six times a day overflows to wrap lines, fine, but 3 tiles at 360 dp wide is tight at font scale 1.3 (`Manifest.tsx:61`).
- Spec for real behaviour:
  1. First run (demo off): hero shows a grey flame, "0 days", the line "Write the first one" and a single button "New manifestation". The list section and the came-true section are hidden. No second "New manifestation" row (remove `Manifest.tsx:92`).
  2. Flame rule is as SCOPE.md:307. The day lights only when every session of every active manifestation is done. A paused manifestation (no times or paused) does not count. A manifestation created after the first session of today started counts from tomorrow unless the user ticks "Count today" on save.
  3. Row tap opens `ManifestSession` with the next pending time. Row overflow ("..." button, 44 pt) offers Edit, Pause, It came true, Delete. Delete confirms "Delete this manifestation? Its recording stays until you remove it" with "Delete" and "Keep", then shows a 10 s undo toast. Delete cancels its notifications and soft deletes the record.
  4. Pause stops pings and removes the item from the day's sessions without touching history.
  5. "It came true" opens a small sheet: date picker (default today), optional note, optional link to a goal. It writes a `CameTrue` record, stops pings and moves the item to the "Came true" list with "Manifested for N days" computed from `since` to the chosen date.
  6. Came-true rows show title, computed duration and the date in the device locale. Tapping opens a read-only detail with an "Undo, still manifesting" action.
  7. Notifications. On save, launch and resume, reconcile: for each active manifestation and time, one notification exists, others are cancelled (see Media section "Reconcile"). Pings carry `{ to: 'ManifestSession', id, time }`. Two manifestations at the same time collapse into one notification "Manifest time. 2 sessions" that opens the first pending one. Today's ping is cancelled once that session is done and re-armed for tomorrow.
  8. If notifications are denied, show a one-line banner at the top: "Reminders are off. Turn them on in Settings" with a button.
  9. Counting rule: tile "N to go" counts pending time slots, notification numbering counts the same slots. One helper `slotsOf`.
  10. Streak text: "12 days" in locale plural. Best streak is shown on tap or under the number as "Best 20".
  11. Midnight rollover: `useToday()` ticks at local midnight and on resume. Marks for yesterday remain and the day closes as lit or unlit.
  12. Streak freeze is not part of this feature (SCOPE says freezes are for habits). The flame resets at 0 after a missed day. Open question 2.
  13. Stats exposed: `manifestStreak`, `manifestBest`, `manifestDoneToday`, `manifestLeftToday`, `manifestCount`. Brain row reads `manifestStreak` as "N days" or "Not started".
  14. Vision board row: "Vision board" with `pictureCount` via the same selector and a plural form.
  15. Accessibility: slot tiles read "6:30 am, morning, done". The hero reads "Flame lit, 12 days, 1 session to go". Overflow button labelled "Options for Run 10 km". Headings use role header. Targets 44 pt or more.
  16. Edge cases: 30 manifestations (virtualise the list), six sessions a day (tiles wrap), a title of 80 characters wraps in full, DST day (a 2:30 am ping that does not exist fires at 3:00, mark by slot id not by clock), time zone travel (daily triggers are local, `since` is a day key), leap day, device clock set back (never un-light a lit day), huge `lit` array (store as a sorted set of day keys, compact when over 800).
  17. Loading and error: store hydration shows the hero skeleton (no flash of "0 days"). A scheduling failure shows a banner "Some reminders could not be set. Retry".
- Data model:

```ts
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
type Slot = {
  id: string            // stable, marks key on this
  minutes: number       // minutes since midnight, 0 to 1439
}
type Manifestation = {
  id: string
  title: string
  text: string
  mode: 'Read' | 'Listen' | 'Both'
  slots: Slot[]
  recordingId: string | null
  goalId: string | null
  since: string           // 'YYYY-MM-DD'
  countsFrom: string      // first day that counts for the flame
  pausedAt: string | null
  cameTrueAt: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
type SessionMark = {
  id: string              // `${day}:${slotId}`
  manifestationId: string
  slotId: string
  day: string
  read: boolean
  heard: boolean
  done: boolean
  doneAt: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
type CameTrue = {
  id: string
  manifestationId: string | null
  title: string
  note: string
  day: string
  goalId: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
type DayLit = { id: string, day: string, createdAt: string, updatedAt: string, deletedAt: string | null }
```

- Dependencies: `expo-notifications` (existing), `@react-native-community/datetimepicker` (P1), `src/lib/notify` reconcile helper, `useGoals` (link, P4), stats layer, toast helper.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-Manifest-01 | P1 | component | Fresh install, demo off | Open Manifest | Hero shows "0 days" with grey flame and one button "New manifestation". No list, no came-true section |
| GROW-Manifest-02 | P1 | unit | No manifestations | `dayComplete` for today | Returns false. Streak is 0 |
| GROW-Manifest-03 | P1 | unit | Two manifestations, 3 and 1 sessions, 3 done | `dayComplete` | False. After the fourth, true. One missed leaves the day unlit |
| GROW-Manifest-04 | P1 | unit | Lit days D-1 and D-2, today unlit | `streakOf` | 2. After today lit, 3 |
| GROW-Manifest-05 | P1 | unit | Lit D-1, D-3 | `streakOf` | 1 |
| GROW-Manifest-06 | P1 | unit | New manifestation at 4 pm with a 6:30 am slot | Save without "Count today" | `countsFrom` is tomorrow and today can still light |
| GROW-Manifest-07 | P1 | component | A manifestation | Tap overflow then Delete then confirm | Item gone, notifications cancelled, undo toast for 10 s |
| GROW-Manifest-08 | P1 | component | Toast showing | Tap Undo | Item and notifications return |
| GROW-Manifest-09 | P1 | component | A manifestation | Choose Pause | Item leaves today's sessions. History unchanged. Pings cancelled |
| GROW-Manifest-10 | P1 | component | A manifestation | Choose "It came true", pick a date, save | CameTrue row exists with "Manifested for N days". Item no longer in the list |
| GROW-Manifest-11 | P1 | component | A came-true row | Tap "Undo, still manifesting" | Item returns to the list and pings return |
| GROW-Manifest-12 | P1 | unit | Two manifestations both at 6:30 am | Reconcile | One notification titled "Manifest time. 2 sessions" with first pending id in data |
| GROW-Manifest-13 | P1 | unit | Session done at 9:55 pm | Reconcile | Today's 10 pm trigger is cancelled and tomorrow's exists |
| GROW-Manifest-14 | P1 | component | Notification permission denied | Open Manifest | Banner "Reminders are off" with a Settings button |
| GROW-Manifest-15 | P1 | unit | Clock moves 23:59 to 00:00 | `useToday` | Hook returns the new day and the screen recomputes slots |
| GROW-Manifest-16 | P1 | unit | Marks keyed by slot id | Move a slot from 1:00 pm to 1:30 pm | Today's mark for it stays done |
| GROW-Manifest-17 | P1 | unit | Daylight saving gap at 02:30 | Compute next trigger | Fires at the first valid time after the gap. Slot id unchanged |
| GROW-Manifest-18 | P1 | component | Font scale 1.3, 4 slots | Render hero | Tiles wrap. No clipped text |
| GROW-Manifest-19 | P1 | component | Row with 80 character title | Render | Full title visible |
| GROW-Manifest-20 | P1 | component | Screen reader | Focus hero and a tile | Reads flame state, count to go, tile time, part of day and state |
| GROW-Manifest-21 | P1 | unit | Stat selectors | Complete a session | `manifestLeftToday` drops by one. Brain row text changes |
| GROW-Manifest-22 | P1 | e2e (Playwright) | Empty app | Create a manifestation with Read mode, finish its session | Manifest shows "1 day" and a lit flame after reload |
| GROW-Manifest-23 | P1 | e2e (Maestro) | Android emulator, notifications granted | Create a manifestation 2 minutes ahead, wait, tap the notification | Opens that session |
| GROW-Manifest-24 | P1 | unit | Device clock moved back one day | Open app | Lit days are never removed |
| GROW-Manifest-25 | P1 | unit | Persist migration from v1 | Rehydrate old store | `times` become `slots`, `marks` re-key, seeded items kept only if the user ever edited them |
| GROW-Manifest-26 | P1 | component | Hydration pending | Open Manifest | Skeleton shows, not "0 days" |

### ManifestPing (`src/app/ManifestPing.tsx`)

- Purpose: the lock screen notification artboard. Entry point from a notification.
- Works today:
  - Renders date, a 96 pt clock and a notification card (`ManifestPing.tsx:46-64`).
  - Title "Manifest time. N of M today" and tail line depend on `left` (`ManifestPing.tsx:40-43`).
  - Card opens `ManifestSession` with id and time (`ManifestPing.tsx:52`).
  - Uses real clock with a 15 s interval (`ManifestPing.tsx:16-23`).
- Fake or broken today:
  - It is a replica of an OS screen inside the app. Android draws the real notification. Users cannot see this unless navigated to by deep link.
  - English day and month names, 12 hour clock without am or pm (`ManifestPing.tsx:13-14,36-38`).
  - 15 s timer keeps running with no pause on blur.
  - If there is nothing pending it falls back to the last session (`:33`) and says "Finish this one and your flame lights up" for a day already lit.
  - Fixed top padding 96 and no scroll at large font scale.
  - Card text colours are fixed for dark only.
  - The "now" text and "Betterish" label are tiny 15 pt grey on dark (contrast 4.3 or less is possible).
- Spec for real behaviour:
  1. Decide the role (open question 3). Default here: ManifestPing is a full-screen "now" card opened by the notification's full-screen intent on Android only when the user turns on "Wake the screen for manifest time" in Pings (default off). Otherwise the notification opens `ManifestSession` directly.
  2. The route reads `id` and `time` params, falls back to the next pending, and shows a closed state if none: "All done today" with a link to Manifest.
  3. Clock uses the device locale and 12 or 24 hour setting. Date uses locale day and month names. The timer pauses when the route is not focused.
  4. The tail line is computed from the same `slotsOf` and says "Finish this one and your flame lights up" only if exactly one session remains. If lit already, show "Flame is lit. Say it again if you like".
  5. The real notification (title, body) is built by one function `manifestPingText(session, remaining)` used for both the OS notification and this card, so the preview never lies. The OS body cannot be dynamic, so it uses only static facts: "Manifest time" and the statement.
  6. Tapping the card opens the session with the params. Swipe or a "Not now" action closes and keeps the session pending. "Snooze 10 min" (notification action) schedules one one-off.
  7. Accessibility: card is a button labelled "Open session, Run 10 km, 1 of 3". Contrast at least 4.5 on dark. Honour font scale with a scroll view.
  8. Edge cases: app killed (cold start from notification reads `getLastNotificationResponse` and routes, see `_layout.tsx:41`), notification for a deleted item (opens Manifest with toast "That one is gone"), two pings at once, time zone change, 24 hour device.
- Data model: no records. Params `{ id?: string, time?: string }`. Notification data:

```ts
type ManifestPingData = { to: 'ManifestSession', kind: 'manifest', id: string, slotId: string, day: string }
```

- Dependencies: `expo-notifications` (response listener, last response, categories for snooze), `expo-localization` or `Intl` for clock format, `src/lib/notify`, `_layout.tsx` listener change (owned by P4 shared lib since feature code must not edit it, so this is a request to the shell owner).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-ManifestPing-01 | P1 | component | Pending session with params | Open the route | Card shows its title and "Open session". Tap routes with the same id and time |
| GROW-ManifestPing-02 | P1 | component | No pending session | Open the route | Shows "All done today" and a link to Manifest. No "Finish this one" line |
| GROW-ManifestPing-03 | P1 | unit | `manifestPingText` with 1 left, 3 left and 0 left (lit) | Call | Tails "Finish this one and your flame lights up", the 3 left tail from requirement 4, and "Flame is lit. Say it again if you like" |
| GROW-ManifestPing-04 | P1 | unit | Locale en-GB (24 h) and en-US | Format the clock | "13:05" and "1:05 PM" |
| GROW-ManifestPing-05 | P1 | component | Item deleted after the ping fired | Tap the notification | Opens Manifest with "That one is gone" |
| GROW-ManifestPing-06 | P1 | e2e (Maestro) | App killed, ping delivered | Tap notification | Cold start lands on the right session |
| GROW-ManifestPing-07 | P1 | component | Route blurred | Wait 30 s | Timer is cleared (no state updates) |
| GROW-ManifestPing-08 | P4 | component | Font scale 2.0 | Render | Content scrolls. Nothing clipped |
| GROW-ManifestPing-09 | P4 | unit | Contrast of text pairs | Compute | At least 4.5 |
| GROW-ManifestPing-10 | P4 | e2e (Maestro) | "Snooze 10 min" tapped | Wait 10 min (fake clock) | A one-off notification arrives |

### ManifestSession (`src/app/ManifestSession.tsx`)

- Purpose: do one session: read the statement, play the recording, mark done, light the flame.
- Works today:
  - Mode rule: Read needs the switch, Listen needs the recording to end, Both needs both (`store.ts:94-98`, `ManifestSession.tsx:70`).
  - Opens the next pending when there are no params (`ManifestSession.tsx:39-44`).
  - Vision strip prefers pictures linked to this item (`ManifestSession.tsx:48-52`).
  - Done button label tells what is missing (`ManifestSession.tsx:21,75-77`).
  - Haptics on tap and win (`ManifestSession.tsx:23-26`).
  - `complete` returns whether the day lit (`store.ts:191-197`).
  - Playback uses a real file through `expo-audio` (`playback.ts:37`).
- Fake or broken today:
  - Seeded recordings are timers with no sound (`playback.ts:75-83`).
  - `heard` set by `didJustFinish` with no guard (`ManifestSession.tsx:59`, `playback.ts:69-71`).
  - Done cannot be undone (`ManifestSession.tsx:125-126`).
  - Marks keyed by `id@time`, so editing a time loses the mark.
  - Screen uses `today` at render (`ManifestSession.tsx:37`).
  - Stale param: a `time` that no longer exists falls to the next pending silently (`:44`).
  - Missing file: play button does nothing, no message (`:109-123`).
  - No audio focus handling, no pause when the screen blurs or the user leaves. Audio keeps playing after Back because `usePlayback` releases on unmount but not on blur when the screen stays in the stack.
  - "Played" label on the play button when heard (`:112`) hides that tapping replays.
  - Not a seek-able bar. Track is not interactive, no skip, no speed.
  - No "Close" confirm if half done. State is saved per tap so fine.
  - A 13 pt explanatory note (`:130`).
  - Items with `mode: 'Listen'` and `rec: null` can exist only through bad data, but then Done never enables. No message.
- Spec for real behaviour:
  1. Session identity is `(manifestationId, slotId, day)`. Params carry `id` and `time`. If params are stale, show a one-line notice "That time was changed. Showing the next one" and continue.
  2. Day identity is the day the screen opened. If midnight passes while open, the screen keeps marking the opened day until closed (so a 11:58 pm session finished at 12:03 am still counts for the day it started), then `useToday` refreshes lists on leave. Documented rule.
  3. Read: switch "I read it" toggles `read`. Optional minimum dwell of 3 seconds is open question 4. When done, the switch is locked and says "Read it".
  4. Listen: the recording plays through `usePlayback` in a "foreground only" profile with audio focus `duckOthers` is not used, we use `doNotMix` so another app pauses (see Media section). `heard` is set only when played time reaches 90% of length with no seek jumps over more than 10% of the file. Seeking is allowed backward only. Pausing never loses progress within the session screen.
  5. Done button: disabled until `modeMet`. Label rules as today. Tap writes `done` and `doneAt`, runs the flame check, fires haptic, shows a toast "Done. 1 more today for the flame" with Undo for 10 s. Undo clears `done` and un-lights the day if this session lit it (remove the `DayLit` record, restore the streak).
  6. After done and lit: show one celebratory line and a "Back to Manifest" button. If the flame count hits a milestone (7, 14, 30, 50, 100, 365), route to `Celebrate` with `kind: 'manifest'` (cross-feature, P4).
  7. Missing file: the card shows "Recording missing" with "Record again" (opens ManifestAdd for this item). Mode `Listen` with no usable recording shows a persistent note and enables "Mark done" only after the user changes the mode or re-records. Never let the flame rely on audio that cannot play.
  8. Playback ends cleanly on blur, on Back and when the app goes to background (this screen does not need background audio). Resume does not autoplay.
  9. Audio focus events: loss transient (call, assistant, other app) pauses and does not mark. Focus return does not auto resume. Headphones unplug pauses. Recorder and player never overlap. See Media section M-A.
  10. Vision strip: up to 3 pictures with this item first. Tap opens VisionBoard filtered to this item. Missing picture files render an icon tile with the title, not a blank.
  11. Statement text scales to fit. A 300 character statement scrolls inside the hero. Copy: "Say it slowly. Feel it." stays. A slow particle glow (`fx/Glow`, Skia on native, still halo on web) drifts behind the statement and brightens once the session is done.
  12. Accessibility: the read switch has `accessibilityRole="switch"` and a label "I read it". The play button label is "Play recording", "Pause recording" and the heard state is a separate "Heard" label on the card, not the button name. The done button announces its disabled reason via `accessibilityHint`. Progress bar has a progress role and the time text. Order: title, statement, read switch, recording, done.
  13. Edge cases: both mode with no recording yet, a 3 hour recording, a user who force closes mid-play (progress is not saved, they replay), two quick taps on Done (idempotent), Done tapped at the exact midnight rollover, DST, airplane mode (all local), dark mode, locale with 24 h time on the title ("13:00 session").
  14. Stats: `completeSession` raises `manifestDoneToday` and may raise `manifestStreak`.
- Data model: reads `Manifestation`, `Recording`, `SessionMark`, `DayLit`. Owns `Recording`:

```ts
type Recording = {
  id: string
  manifestationId: string | null
  file: string              // relative to the Betterish recordings dir, e.g. 'rec_k3j2.m4a'
  secs: number
  bytes: number
  source: 'recorded' | 'imported'
  label: string             // shown to the user, e.g. 'Your voice'
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
```

- Dependencies: `expo-audio`, `src/lib/media` (resolve file, exists), `expo-haptics`, toast, `Celebrate` (P4), stats layer.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-ManifestSession-01 | P1 | unit | Mode Read, read false | `modeMet` | False. True after read |
| GROW-ManifestSession-02 | P1 | unit | Mode Listen, heard false | `modeMet` | False. True after heard |
| GROW-ManifestSession-03 | P1 | unit | Mode Both | read only, heard only, both | False, false, true |
| GROW-ManifestSession-04 | P1 | component | Mode Read | Tap "I read it" then Done | Mark done. Toast with Undo shows |
| GROW-ManifestSession-05 | P1 | component | Done just tapped | Tap Undo | `done` false. If the day was lit by it, the `DayLit` record is removed |
| GROW-ManifestSession-06 | P1 | unit | Played 40% then user drags to end | `heard` evaluator | False. Seeking forward does not count |
| GROW-ManifestSession-07 | P1 | unit | Played 91% in real time | `heard` evaluator | True |
| GROW-ManifestSession-08 | P1 | component | Recording file deleted | Open the session | "Recording missing" and "Record again" appear. Play is absent. Done stays disabled in Listen and Both |
| GROW-ManifestSession-09 | P1 | component | Stale `time` param | Open | Notice "That time was changed" and the next pending is shown |
| GROW-ManifestSession-10 | P1 | component | Opened at 23:58 | Press Done at 00:03 | Mark is written to the opened day |
| GROW-ManifestSession-11 | P1 | component | Two quick taps on Done | Tap twice | One mark, one toast, one haptic |
| GROW-ManifestSession-12 | P1 | component | Playing | Navigate Back | Playback stops and the player is released |
| GROW-ManifestSession-13 | P1 | component | Playing | Simulated focus loss (call) | Pauses. No `heard`. Focus gain does not resume |
| GROW-ManifestSession-14 | P1 | component | Playing with headphones | Simulate becoming-noisy | Pauses |
| GROW-ManifestSession-15 | P1 | component | Last pending session | Press Done | Flame lights, haptic is win, hero line shows the new streak |
| GROW-ManifestSession-16 | P1 | component | Statement of 300 characters | Render | Scrolls, button remains visible |
| GROW-ManifestSession-17 | P1 | component | Screen reader | Traverse | Order title, statement, switch, recording, done. Disabled reason is announced |
| GROW-ManifestSession-18 | P1 | component | Picture file missing | Render strip | Icon tile with the title shows |
| GROW-ManifestSession-19 | P1 | e2e (Maestro) | Real recording on device | Play to end, Done | Day lit after reload |
| GROW-ManifestSession-20 | P1 | e2e (Playwright) | Read mode | Read, Done, reload | Mark persisted |
| GROW-ManifestSession-21 | P4 | unit | Streak reaches 7 | Complete | Routes to Celebrate once per milestone |
| GROW-ManifestSession-22 | P4 | component | Read dwell set to 3 s | Tap read at 1 s | Done stays disabled until 3 s (if owner approves) |

### ManifestAdd (`src/app/ManifestAdd.tsx`)

- Purpose: create or edit a manifestation: statement, mode, reminder times, recording and vision board link.
- Works today:
  - "I am" prefix handling, in and out (`ManifestAdd.tsx:51,114`).
  - Title derived from the statement (`store.ts:143-146`, `ManifestAdd.tsx:117`).
  - Recording with `expo-audio` and permission request (`ManifestAdd.tsx:68-88`).
  - File picker for audio (`ManifestAdd.tsx:90-95`).
  - Mode needs a recording check (`ManifestAdd.tsx:111`).
  - Remove time button labelled for screen readers (`ManifestAdd.tsx:176`).
  - Edit mode loads an existing item (`ManifestAdd.tsx:48-55`) but is unreachable.
- Fake or broken today:
  - Stepper times (`ManifestAdd.tsx:183-186`).
  - Default times are the seed's (`:53`).
  - Cache copies (`:91`) and recorder cache.
  - No preview, no max, no replace confirm, no cancel cleanup.
  - Cancel and Back lose work silently, no discard confirm.
  - Save navigates before permission and scheduling (`:127-132`).
  - Duplicates silently merged (`:113`). Zero times allowed.
  - Vision board link counts "0 pictures" for an unsaved id (`:143-147`).
  - `SmallBtn` 36 pt (`:26`).
  - `cover` defaults to the shoe drawing (`:66`) for a user with no pictures.
  - `scheduled: false` and `notifs: existing?.notifs` (`:123-124`) are leaky bookkeeping.
  - Error message for needs recording says "Listen needs a recording" for mode Listen only.
  - Mode "Both" default means a new user must record before saving.
- Spec for real behaviour:
  1. Defaults: mode `Read`, one time at the next round hour (or 7:00 am if after 9 pm), empty statement, placeholder "strong, calm and ready for my first 10 km" (neutral: "calm and ready for what I want"). The sample shoe cover is replaced by a neutral outline when no picture is linked.
  2. Time editing uses the native time picker (`@react-native-community/datetimepicker`, Android dialog). Rows show times in the device 12 or 24 hour format. Max 8 times, min 1. A duplicate shows "You already have 6:30 am". Rows sort on save, not while editing.
  3. Save is allowed with: a statement, at least one time, and, if mode is Listen or Both, a usable recording. Errors use the exact copy today plus: "Add at least one time." Error text sits under the field it concerns and is announced.
  4. Recording: first tap requests the microphone. On denial: "Microphone is off. Turn it on in Settings" with an "Open settings" button. Record shows a level meter, elapsed time and a stop button. Maximum 10 minutes then stops with a note. After stop, a preview player (play, pause, replace). "Keep" is implicit on Save. Replacing an existing recording asks "Replace your recording?" and keeps the old one until Save.
  5. Import: "File" opens the document picker with `copyToCacheDirectory: true` only as a transit step. On pick, copy into the document directory `lokin/recordings/` (see Media section M-B), read its duration, reject files over 60 minutes or 100 MB with "That file is too long for a manifestation. Pick one under 60 minutes".
  6. Drafts: all new files stay in a temp area until Save. Cancel or Back with changes asks "Discard this manifestation?" with "Discard" and "Keep editing". Discard deletes temp files. Replacing the recording on edit deletes the old file only after Save succeeds.
  7. Save order: validate, write files, write store, route back, then ask notification permission (first time only, with a pre-prompt "Betterish pings you at these times"), then schedule via reconcile. If denied show the banner on Manifest. Failures to schedule do not block save.
  8. Vision board link: tapping "Vision board" saves a draft in memory and opens VisionBoard with `for=draftId`. Pictures added there are staged and applied when the manifestation is saved. Count shows staged plus existing. The tile uses the first linked photo as a cover.
  9. Edit mode entry points: Manifest row overflow "Edit" and session screen "Edit". Edit keeps `since`, slot ids and marks. Removing a slot removes only today's pending mark for it, history stays. Changing the statement keeps the title if the user set one manually (add a `titleLocked`) and regenerates it otherwise.
  10. Title: editable "Short name" field, hidden under "More" (default derived). Name max 60.
  11. "Count today" toggle appears when creating after some of today's times have passed.
  12. Accessibility: field has label "I am", mic buttons have labels "Start recording" and "Stop recording, 0:12 so far" (live region off, updated each 5 s). Buttons 44 pt minimum. Time rows read "6:30 am, morning, double tap to change". Remove reads "Remove 6:30 am".
  13. Edge cases: 500 character statement (no limit, no counter), emoji, RTL, pasted text with line breaks (collapse to spaces), recording while a call comes in (stops and keeps the partial), recording with low storage (check free space before record, minimum 50 MB), app killed while recording (partial file is orphaned and swept at next launch), permission revoked in settings mid-session, edit of an item that was deleted on another device (P2) shows "This was deleted".
  14. Offline: fully local.
- Data model: writes `Manifestation`, `Slot`, `Recording` (see above). Staged picture links:

```ts
type DraftManifestation = Omit<Manifestation, 'createdAt' | 'updatedAt' | 'deletedAt'> & {
  stagedPictureIds: string[]
  tempRecordingFile: string | null
}
```

- Dependencies: `expo-audio` (recorder, permission), `expo-document-picker`, `expo-file-system`, `@react-native-community/datetimepicker`, `expo-notifications`, `expo-linking` (open settings), `src/lib/media`, VisionBoard draft link.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-ManifestAdd-01 | P1 | component | New manifestation | Open | Mode is Read, one time, empty statement, neutral placeholder |
| GROW-ManifestAdd-02 | P1 | component | Empty statement | Tap Save | "Write what you are manifesting." shown and announced |
| GROW-ManifestAdd-03 | P1 | component | Mode Listen, no recording | Tap Save | Shows "Listen needs a recording. Record one or pick a file." |
| GROW-ManifestAdd-04 | P1 | component | Remove all times | Tap Save | "Add at least one time." |
| GROW-ManifestAdd-05 | P1 | component | Times 6:30 am and 6:30 am | Add a duplicate | "You already have 6:30 am" and no row added |
| GROW-ManifestAdd-06 | P1 | component | A time row | Tap it | Native time picker opens. Picking 1:15 pm updates the row. No stepper buttons exist |
| GROW-ManifestAdd-07 | P1 | unit | Statement "I am calm" and "calm" | Normalise | Both give "I am calm" |
| GROW-ManifestAdd-08 | P1 | unit | Title from "strong, calm." | `titleFrom` | "Strong, calm" |
| GROW-ManifestAdd-09 | P1 | component | Statement of 300 characters | Type | Kept whole, no counter, no limit |
| GROW-ManifestAdd-10 | P1 | component | Microphone denied | Tap Record | "Microphone is off" and an "Open settings" button |
| GROW-ManifestAdd-11 | P1 | component | Recording | Reach 10 min | Stops, note shows, file kept |
| GROW-ManifestAdd-12 | P1 | component | Existing recording | Tap Record | Confirm "Replace your recording?". Old file kept until Save |
| GROW-ManifestAdd-13 | P1 | unit | Picked 90 minute file | Import | Rejected with the length message. No file copied |
| GROW-ManifestAdd-14 | P1 | unit | Picked valid file | Import | File exists in `lokin/recordings/`, not in cache. Stored path is relative |
| GROW-ManifestAdd-15 | P1 | component | Edits made | Tap Cancel | Discard confirm. Discard deletes temp files |
| GROW-ManifestAdd-16 | P1 | component | Edit mode, recording replaced | Save | Old file deleted after save. New file kept |
| GROW-ManifestAdd-17 | P1 | component | Valid form | Save with notifications denied | Item saved, back on Manifest, banner "Reminders are off" |
| GROW-ManifestAdd-18 | P1 | unit | Save | Reconcile called | One schedule per slot and the old ids replaced |
| GROW-ManifestAdd-19 | P1 | component | Existing item with a done session today | Move its time | Mark stays done (slot id stable) |
| GROW-ManifestAdd-20 | P1 | component | Vision board tile | Tap, add pictures there, return | Count includes staged pictures. Cancel removes them |
| GROW-ManifestAdd-21 | P1 | component | Low storage under 50 MB (mock) | Tap Record | "Not enough space to record" |
| GROW-ManifestAdd-22 | P1 | component | Created after 6:30 am slot passed | Save | "Count today" toggle visible, default off |
| GROW-ManifestAdd-23 | P1 | component | Screen reader | Traverse | Labels from requirement 12 |
| GROW-ManifestAdd-24 | P1 | e2e (Maestro) | Device | Record 5 s, Save, reload app | Recording plays from the document dir |
| GROW-ManifestAdd-25 | P1 | e2e (Playwright) | Empty app | Create a Read manifestation | Appears in Manifest after reload |
| GROW-ManifestAdd-26 | P1 | unit | Phone call interrupts recording | Interruption event | Recording stops and the partial is kept |
| GROW-ManifestAdd-27 | P1 | unit | App killed mid-recording | Next launch sweep | Orphan temp file is deleted |
| GROW-ManifestAdd-28 | P4 | component | Button sizes | Measure | All at least 44 pt |
| GROW-ManifestAdd-29 | P1 | component | No text | Save | Buzz once, nothing saved, red "Write what you are manifesting." under the text, clears when typed |

### VisionBoard (`src/app/VisionBoard.tsx`)

- Purpose: a picture collage of dreams by area, with a slideshow.
- Works today:
  - Area filter pills, masonry two columns (`VisionBoard.tsx:15,67-69,116-120`).
  - Multi-select picker with title and area draft (`VisionBoard.tsx:71-84,103-114`).
  - Long press remove with confirm on Android (`:86-89`).
  - Slideshow with fade and reduce motion (`:31-56`).
  - Empty copy per filter (`:122`).
  - `for` param links to a manifestation (`:81`).
- Fake or broken today:
  - Cache URIs (`:72-74`), no copy, no resize, no thumb.
  - Seeded drawings (`store.ts:160-167`).
  - Wallpaper button (`:91-97,127`).
  - "N dreams" count (`:100`), no Love area (`store.ts:33`).
  - Web removes with no confirm (`:87`).
  - No edit, link, reorder, undo. Hint is not discoverable.
  - Tall tiles by index parity (`:81`).
  - Slideshow cannot pause or swipe and does not keep the screen awake.
  - A `draft` Card renders above the list on a long page, no scroll to it.
  - Picker permission handling is silent: if the photo permission is denied nothing happens.
  - Slideshow uses `shown` in the current filter, but the Play button is disabled only on `shown.length`.
- Spec for real behaviour:
  1. Empty first run: "No pictures yet. Tap + to add from your photos." per filter "No travel pictures yet." Keep the copy. A single primary button "Add pictures".
  2. Add: Android photo picker (no permission needed on Android 13 or newer, `expo-image-picker` handles it). On denial show "Photos are off. Turn them on in Settings" with a button. Multi-select up to 20 per batch.
  3. Import pipeline (Media section M-C): copy to `lokin/pictures/`, downscale to 1600 px long edge (JPEG 0.82), make a 480 px thumb, record `width`, `height`, `bytes`. A failed picture is skipped with a summary toast "2 of 5 could not be added".
  4. Areas: Body, Travel, Home, Work, Love (add Love). The draft card keeps "What is this dream?" and area pills. Title is optional with the existing default "My dream".
  5. Tap a tile opens a detail sheet: title edit, area change, linked manifestations (multi-select), "Remove". Long press stays as a shortcut but is not the only path (hint also says "Double tap to open").
  6. Remove: confirm on all platforms "Remove this picture? The photo file will be deleted from Betterish", then a 10 s undo toast. The file is deleted after the toast expires.
  7. Layout is masonry by stored aspect ratio, thumb in the grid and the full file in detail and slideshow. Tiles do not change height when the list changes.
  8. Missing file: tile shows a neutral icon, the title and the label "Photo missing". Detail offers "Remove". Never a blank tile.
  9. Header sub: "N pictures. Look at it every morning" with plural: "1 picture", "No pictures". It shows the filtered count only when filtered ("3 of 12 pictures").
  10. Slideshow: auto advance 4 s, hold to pause, swipe left or right, tap closes. It keeps the screen awake (`expo-keep-awake`), honours reduce motion by not fading, shows a counter "3 of 12" and announces each title through a live region once per slide. Dark mode colours.
  11. Wallpaper: rename the button to "Share picture" (opens the system share sheet via `expo-sharing`, P3) until a real wallpaper module exists. In P1 remove the button. P3 option: Android WallpaperManager through an Expo module, set lock screen and home. Requires `SET_WALLPAPER` permission. Open question 5.
  12. Linking: a picture can belong to zero or more manifestations. Removing a manifestation unlinks, never deletes pictures.
  13. Storage: show "12 pictures, 18 MB" in the screen's footer. Over 200 pictures or 300 MB shows a notice "Your board is big. Remove some to keep Betterish quick".
  14. Accessibility: tiles are buttons labelled "Title, Travel, picture 3 of 12" with actions Open, Remove. Filter pills are a tab list. Slideshow close is a labelled button of 44 pt (today the whole surface is the button).
  15. Edge cases: HEIC and PNG with alpha (convert to JPEG), 100 MP photo (guard with decode failure), EXIF rotation (bake in), animated GIF (first frame), a title of 100 characters wraps in the sheet and truncates never on the tile (the chip grows), low storage, app killed during import (temp swept), picking the same photo twice (allowed, separate files), dark mode chip colours.
  16. Offline: local. P2 sync does not carry files, only metadata (SCOPE.md:60).
- Data model:

```ts
type Area = 'Body' | 'Travel' | 'Home' | 'Work' | 'Love'
type Picture = {
  id: string
  title: string
  area: Area
  file: string          // relative, e.g. 'pic_x9a1.jpg'
  thumb: string         // relative
  width: number
  height: number
  bytes: number
  manifestationIds: string[]
  sort: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
```

- Dependencies: `expo-image-picker`, `expo-image-manipulator` (new), `expo-file-system` (new), `expo-image`, `expo-keep-awake` (new), `expo-sharing` (P3), `react-native-gesture-handler` (swipe), `src/lib/media`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-VisionBoard-01 | P1 | component | Fresh install | Open | Empty copy and "Add pictures". No seeded tiles |
| GROW-VisionBoard-02 | P1 | component | Filter Travel with none | Select | "No travel pictures yet." |
| GROW-VisionBoard-03 | P1 | unit | Import a 4000 px photo | Run pipeline | Main file at most 1600 px, thumb at most 480 px, both in `lokin/pictures/` |
| GROW-VisionBoard-04 | P1 | unit | Import result | Inspect store | Paths are relative. No `cache` string present |
| GROW-VisionBoard-05 | P1 | unit | Cache directory is wiped | Read pictures | Files still resolve |
| GROW-VisionBoard-06 | P1 | component | 5 picked, 2 fail | Add | Toast "2 of 5 could not be added". 3 tiles appear |
| GROW-VisionBoard-07 | P1 | component | Photos denied (mock) | Tap + | "Photos are off" and a Settings button |
| GROW-VisionBoard-08 | P1 | component | Areas | Open the draft | Pills show Body, Travel, Home, Work, Love |
| GROW-VisionBoard-09 | P1 | component | A tile | Tap | Detail sheet opens. Edit title, change area, save. Tile updates |
| GROW-VisionBoard-10 | P1 | component | A tile | Remove, confirm | Tile disappears, undo toast. Undo restores. File exists until the toast expires |
| GROW-VisionBoard-11 | P1 | component | Remove on web | Tap Remove | Confirm shows (not removed at once) |
| GROW-VisionBoard-12 | P1 | unit | Toast expired | Run cleanup | File and thumb deleted from disk |
| GROW-VisionBoard-13 | P1 | component | Picture file deleted from disk | Render | "Photo missing" tile, not blank |
| GROW-VisionBoard-14 | P1 | component | 1 picture and 12 pictures | Read header | "1 picture" and "12 pictures" |
| GROW-VisionBoard-15 | P1 | component | A manifestation removed | Open board | Its pictures remain, links cleared |
| GROW-VisionBoard-16 | P1 | unit | Aspect ratios 1:1, 3:4, 16:9 | Layout | Heights follow ratio and stay the same after adding another picture |
| GROW-VisionBoard-17 | P1 | component | Wallpaper button | Render | Absent in P1 (or "Share picture" if P3) |
| GROW-VisionBoard-18 | P1 | component | Slideshow | Hold | Pauses. Release resumes |
| GROW-VisionBoard-19 | P1 | component | Slideshow | Swipe left | Next picture. Counter updates |
| GROW-VisionBoard-20 | P1 | component | Reduce motion on | Open slideshow | No fade, no auto zoom |
| GROW-VisionBoard-21 | P1 | component | Slideshow open | Check | Keep awake is active and released on close |
| GROW-VisionBoard-22 | P1 | component | Screen reader | Focus tile | Reads "Title, Travel, picture 3 of 12" and the actions list |
| GROW-VisionBoard-23 | P1 | unit | Picture with EXIF rotation 90 | Import | Stored image is upright |
| GROW-VisionBoard-24 | P1 | unit | Launch sweep | Orphan files with no record | Deleted. Files with records kept |
| GROW-VisionBoard-25 | P1 | e2e (Maestro) | Device | Add two photos, kill app, reopen | Both visible |
| GROW-VisionBoard-26 | P1 | e2e (Playwright) | Web export | Add a picture through file input, reload | Persisted (web uses IndexedDB through the media module) |
| GROW-VisionBoard-27 | P3 | e2e (Maestro) | Device | Tap Share picture | System share sheet opens |
| GROW-VisionBoard-28 | P3 | e2e (Maestro) | Wallpaper module on | Set as wallpaper | Wallpaper changes (if the owner approves) |
| GROW-VisionBoard-29 | P4 | component | 300 pictures (perf fixture) | Scroll | No dropped frames over 5 percent, memory under budget |

### Meditate (`src/app/Meditate.tsx`)

- Purpose: "Zen mode" home. Streak and week strip, the list of audio sessions, daily goal and reminder.
- Works today:
  - Streak rule: consecutive days at or over the threshold (`zen/store.ts:63-74`).
  - Week strip with lit state and accessible labels (`Meditate.tsx:44-52`).
  - Session list with play glyph and minutes (`Meditate.tsx:58-69`).
  - Empty row "No sessions yet. Add audio from your phone." (`Meditate.tsx:71`).
  - Singular "1 day" (`Meditate.tsx:39`).
- Fake or broken today:
  - Seeded sessions and 9 day log (`zen/store.ts:35-47`).
  - Threshold constant 5 min vs goal text (`zen/store.ts:20`, `Meditate.tsx:40`).
  - Goal cycles on tap (`zen/store.ts:60`, `Meditate.tsx:75`).
  - Reminder is fixed "6:30 am" and not scheduled (`zen/store.ts:42`, `Meditate.tsx:76`).
  - Week starts Monday, English labels (`Meditate.tsx:12,25`).
  - No delete or edit path and no row overflow.
  - Rows give `sub` `${minutes}. ${file.name}`, which shows the technical file name "body-scan.m4a" (`Meditate.tsx:66`).
  - "Daily goal" row has no description of what happens if changed mid-streak.
  - Streak does not read today's partial progress, so no "3 of 10 min today".
  - Day flames in the week strip have no tooltip for minutes.
- Spec for real behaviour:
  1. First run (demo off): the hero shows a grey flame, "0 days" and "Zen streak. 10 min a day keeps it lit". The list shows "No sessions yet. Add audio from your phone." with a primary "Add a session". If the user has no audio on the phone, a second line "No audio? Record your own on the Manifest screen" is open question 6.
  2. Goal: `goalMin` default 10, range 5 to 60, step 5, edited in a sheet with a stepper and a slider. Change applies from tomorrow (store `goalHistory` with `from` day) so past lit days stay lit. The same threshold is used for the streak, the hero line, MeditateAdd's row and MeditatePlay's line.
  3. Today's progress: under the streak "4 of 10 min today". It appears after the first listened second.
  4. Week strip: starts on the locale's first weekday, localised short names (Intl), today highlighted. Each day announces minutes: "Mon 7, 12 minutes, lit".
  5. Session rows: title, then `${minutes}. ${kindLabel}` (no file name). Row tap plays. A "..." button (44 pt) offers Edit, Delete. Delete confirms "Delete this session? The audio file Betterish copied will be deleted. Your original stays where it is." Then 10 s undo and the file is freed after expiry.
  6. Reminder: "Reminder" row opens a time picker. A daily notification "Time to breathe" with the session kind, opens `MeditatePlay` for the last played session (or Meditate if none). Row shows "Off" when disabled and "Daily, 6:30 am" when on. Skip if today's goal is already met (cancel today's, re-arm tomorrow, like Manifest). Ping kind `zen` is added in P4 (today it must reuse `streak`, flagged in Cross-feature).
  7. Stats exposed: `zenStreak`, `zenBest`, `zenMinutesToday`, `zenSessionCount`. Brain row reads `zenStreak`: "N days" or "Not started".
  8. Reading the log: day totals come from `ZenLog` records per day. A 12 month grid (P4) could follow.
  9. Accessibility: row buttons 44 pt, hero reads "Zen streak 3 days, 4 of 10 minutes today". Goal row is a spin button with value. Reminder row reads its state.
  10. Edge cases: 100 sessions (virtualise), session names that wrap in full, audio total over 24 hours of listening in a day (cap the day at 24 h), DST and zone changes (the day key is the device day when listened), leap day in the week strip, midnight rollover mid-session (seconds credited to the day they were played, split at midnight), goal changed at 11:59 pm, a locale where weekdays start Saturday.
  11. Loading and errors: hydrate skeleton, a file that cannot be read shows an inline "Cannot play, file is missing" row state with "Remove".
- Data model:

```ts
type ZenLog = {
  id: string            // `${day}`
  day: string           // 'YYYY-MM-DD'
  secs: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
type ZenSettings = {
  id: 'zen'
  goalMin: number
  goalHistory: { from: string, goalMin: number }[]
  reminderMinutes: number | null
  reminderNotifId: string | null
  updatedAt: string
  deletedAt: string | null
}
```

- Dependencies: `@react-native-community/datetimepicker`, `expo-notifications`, `expo-localization` or `Intl`, stats layer, `src/lib/media`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-Meditate-01 | P1 | component | Fresh install | Open | "0 days", grey flame, "No sessions yet" and "Add a session". No sample rows |
| GROW-Meditate-02 | P1 | unit | Goal 10, log 600 s | `counts` | True. 599 s is false |
| GROW-Meditate-03 | P1 | unit | Goal changed from 10 to 20 today | Compute past days | Past lit days stay lit with the old goal. Today uses 20 from tomorrow |
| GROW-Meditate-04 | P1 | unit | Lit D-1, D-2, today partial | `zenStreak` | 2. Not 3 until today passes the goal |
| GROW-Meditate-05 | P1 | unit | Day at 599 s then +1 s | `listen` | Day becomes lit |
| GROW-Meditate-06 | P1 | component | Goal row | Tap | Sheet opens with 5 to 60 and step 5. No tap-to-cycle |
| GROW-Meditate-07 | P1 | component | Same goal | Read hero, Add row, Play line | All three show the same minutes |
| GROW-Meditate-08 | P1 | component | Locale week start Sunday | Render strip | Starts on Sunday with localised names |
| GROW-Meditate-09 | P1 | component | 4 min listened of 10 | Render | "4 of 10 min today" |
| GROW-Meditate-10 | P1 | component | Session row | Open overflow, Delete, confirm | Row removed, undo toast. After expiry the copied file is gone, the original is untouched |
| GROW-Meditate-11 | P1 | component | Row sub | Render | No file extension appears |
| GROW-Meditate-12 | P1 | component | Reminder row | Pick 7:15 am | Row reads "Daily, 7:15 am". A daily notification is scheduled |
| GROW-Meditate-13 | P1 | unit | Goal met today | Reconcile | Today's reminder is cancelled. Tomorrow's exists |
| GROW-Meditate-14 | P1 | component | Reminder turned off | Render | Row reads "Off". No notification exists |
| GROW-Meditate-15 | P1 | unit | Listening crosses midnight | Credit seconds | Split between the two days |
| GROW-Meditate-16 | P1 | component | Session file missing | Render | Row shows "Cannot play, file is missing" and Remove |
| GROW-Meditate-17 | P1 | component | Screen reader | Focus a day | Reads "Mon 7, 12 minutes, lit" |
| GROW-Meditate-18 | P1 | unit | `zenStreak` selector | Listen to goal | Brain row text changes from "Not started" to "1 day" |
| GROW-Meditate-19 | P1 | component | 60 character name | Render | Name wraps in full |
| GROW-Meditate-20 | P1 | e2e (Playwright) | Empty app | Add a session (test fixture mp3), play 10 s (fake clock to goal), reload | Streak and list persist |
| GROW-Meditate-21 | P1 | e2e (Maestro) | Device | Set reminder 2 min ahead, wait | Notification arrives and opens Zen mode |
| GROW-Meditate-22 | P4 | unit | Ping kind `zen` off | Reconcile | Zen reminders are cancelled and manifest pings stay |

### MeditatePlay (`src/app/MeditatePlay.tsx`)

- Purpose: play one session with a breathing circle, skip 15 s and background playback. Counts toward the zen streak.
- Works today:
  - Real playback with `expo-audio` (`playback.ts:37`), auto play when loaded (`:62-66`).
  - Lock screen controls when background is on (`playback.ts:55-56`).
  - Skip -15 and +15 with clamping (`playback.ts:105-109`, `MeditatePlay.tsx:84,89`).
  - Fade in and out (`playback.ts:86-91`).
  - Breathing circle with reduce motion (`MeditatePlay.tsx:19-43`).
  - Listening seconds flush every 5 s and on leave (`MeditatePlay.tsx:60-70`).
  - Replays from start if at the end (`playback.ts:96`).
- Fake or broken today:
  - Sample sessions play a silent timer (`playback.ts:75-83`).
  - No focus handling (see Absurd 53), no pause on call, headphone unplug or audio focus loss.
  - `shouldPlayInBackground` without a declared foreground service or plugin option (`app.json`).
  - Seconds counted per tick while `playing` (Absurd 48).
  - Breath label on its own timer, "4 seconds" static (`:28,39`).
  - `SkipBtn` is a 56 by 56 rounded square with radius 23 (`:49`).
  - No elapsed total per session, no end screen, no "Done" summary and no streak feedback when the goal passes.
  - No sleep timer for "Sleep" kind sessions and no loop.
  - If `s` is missing (deleted) falls to `sessions[0]` (`:99`) and plays a different session silently.
  - The copy "Counts toward your zen streak after 5 minutes" is fixed (`:91`).
  - Screen can sleep during a session if background audio is off.
  - Close does not stop the notification on the lock screen if the player was released late.
- Spec for real behaviour:
  1. Route takes `id`. If it does not exist, show "That session is gone" with a button to Zen mode. Never fall back to another session.
  2. Playback starts when the file is loaded and the audio focus is granted. If focus is denied (call active), stay paused with "Another app is using audio. Tap play when ready".
  3. Background: play with the screen off through a media playback foreground service with a notification (title, play and pause, close). Config through the expo-audio plugin option for background playback and the `FOREGROUND_SERVICE_MEDIA_PLAYBACK` permission (verify the exact option against docs v58). The player stops when the user closes the notification or finishes.
  4. Audio focus: see Media section M-A. Summary: transient loss pauses (calls, assistants), "can duck" does not apply because we use `doNotMix`, permanent loss stops and shows "Paused. Another app took over", unplug or Bluetooth disconnect pauses, focus regain does not auto resume for meditation (a surprise voice at night is worse than a missed second).
  5. Seconds credited: use player `currentTime` forward deltas in real time while `playing`. Seeks do not credit. Pause, buffering and focus loss do not credit. Flush on every 5 s, on pause, on blur, on AppState change and on end. The day is the day the seconds were played.
  6. When the goal is crossed, a quiet haptic and a line "Goal done. Streak 4 days" (live region). No full-screen interruption.
  7. Breathing: one clock drives circle and label. Inhale 4 s and exhale 4 s (SCOPE.md:302). The text is "Breathe in" and "Breathe out" with no number. Reduce motion shows a static circle and the label text only, no flipping every 4 s: a single "Breathe slowly" line.
  8. Controls: skip buttons are 56 pt circles (radius 28), labelled "Back 15 seconds". A seek bar (slider role) lets the user scrub with 15 s steps for screen reader adjust. Keep a repeat toggle for "Sleep" and "Breathing" kinds (loop once) and a sleep timer (15, 30, 45 min fade out) for Sleep kind.
  9. End: at the end show "Done. 12:04 listened" and two buttons "Again" and "Close". The seconds credit stays.
  10. Missing file: "Cannot play, the file is missing" with "Pick the file again" (opens MeditateAdd with the id) and "Remove".
  11. Keep the screen on only when "Show the breathing circle" matters: use `expo-keep-awake` while foreground and playing, release on pause.
  12. Sample sessions (demo mode only) show the badge "Sample, no sound" and do not credit seconds (open question 7).
  13. Accessibility: the circle is decorative (`importantForAccessibility="no-hide-descendants"`) but the label announces politely once per 8 s only when screen reader is off, because TalkBack users hear the audio and the loop is noisy. Play, pause and skip labels stay. Time labels have `accessibilityLabel` "4 minutes 12 seconds of 12 minutes".
  14. Edge cases: 3 hour file, file with unknown duration (stream), Bluetooth latency, switching to another session while playing (stop first), call while paused, volume zero (note "Volume is off" once), Do Not Disturb (audio still plays on media stream), device power saver, notification permission denied (foreground service notification still shows for media on Android 13 but the user can hide it: playback still continues), file moved by the user (not possible once copied), low battery.
  15. Loading: spinner on the play button until `isLoaded`, error state after 8 s with Retry.
- Data model: reads `ZenSession`, writes `ZenLog`. Owns:

```ts
type ZenSession = {
  id: string
  name: string
  kind: 'Morning' | 'Sleep' | 'Breathing' | 'Focus'
  secs: number
  fade: boolean
  loop: boolean
  file: string           // relative to lokin/zen dir
  bytes: number
  origin: string         // original display name, e.g. 'body-scan.m4a'
  lastPlayedAt: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
```

- Dependencies: `expo-audio` (player, `setAudioModeAsync`, lock screen, status), `expo-keep-awake`, `expo-haptics`, `expo-notifications` (foreground service channel via plugin), Android `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_MEDIA_PLAYBACK` permissions in `app.json`, `src/lib/media`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-MeditatePlay-01 | P1 | component | Session id that does not exist | Open | "That session is gone" and a button back. No other session plays |
| GROW-MeditatePlay-02 | P1 | unit | Playing 10 s, seek +15 s | Credit | 10 s credited, not 25 |
| GROW-MeditatePlay-03 | P1 | unit | Buffering for 5 s while `playing` true | Credit | 0 s for the stalled seconds |
| GROW-MeditatePlay-04 | P1 | unit | Focus loss (call) | Event | Pauses and flushes pending seconds. Focus gain does not resume |
| GROW-MeditatePlay-05 | P1 | unit | Permanent focus loss | Event | Stops. Banner "Paused. Another app took over" |
| GROW-MeditatePlay-06 | P1 | unit | Headphones unplugged | Event | Pauses |
| GROW-MeditatePlay-07 | P1 | component | Focus denied at start | Open | Stays paused with the message. Play retries focus |
| GROW-MeditatePlay-08 | P1 | unit | App goes to background | AppState change | Pending seconds flushed. Playback continues (background on) |
| GROW-MeditatePlay-09 | P1 | component | Goal crossed | Listen | Haptic fires once. "Goal done" line announced. Streak increments |
| GROW-MeditatePlay-10 | P1 | component | Reduce motion on | Render | Static circle, label "Breathe slowly". No timer flips |
| GROW-MeditatePlay-11 | P1 | unit | Breath clock | Sample at 0, 4, 8 s | Scale 0.78, 1, 0.78 and label in, out, in, in sync |
| GROW-MeditatePlay-12 | P1 | component | File ended | Observe | "Done" summary with Again and Close |
| GROW-MeditatePlay-13 | P1 | component | File missing | Open | "Cannot play, the file is missing" with "Pick the file again" and "Remove" |
| GROW-MeditatePlay-14 | P1 | component | Load takes over 8 s | Wait | Error state with Retry |
| GROW-MeditatePlay-15 | P1 | component | Screen reader | Focus controls | Labels "Back 15 seconds", "Pause", "Forward 15 seconds" and spoken time |
| GROW-MeditatePlay-16 | P1 | component | Measure | Skip buttons | 56 pt circles |
| GROW-MeditatePlay-17 | P1 | component | Playing | Leave the screen | Playback stops, lock screen control cleared, keep-awake released |
| GROW-MeditatePlay-18 | P1 | unit | Listening crosses midnight | Credit | Split by day |
| GROW-MeditatePlay-19 | P1 | e2e (Maestro) | Device, real mp3 | Play, lock the screen for 60 s | Audio continues. Notification shows controls |
| GROW-MeditatePlay-20 | P1 | e2e (Maestro) | Device | Start a call (adb) during play | Pauses. After the call it stays paused |
| GROW-MeditatePlay-21 | P1 | e2e (Maestro) | Device | Play another media app over it | Zen audio pauses (doNotMix) |
| GROW-MeditatePlay-22 | P1 | e2e (Playwright) | Web export, fixture file | Play 3 s with fake clock | Time moves, seconds credited |
| GROW-MeditatePlay-23 | P1 | unit | Demo sample session | Play | Badge shown, no seconds credited (if approved) |
| GROW-MeditatePlay-24 | P4 | component | Sleep kind, timer 15 min | Wait (fake clock) | Fades out and stops |
| GROW-MeditatePlay-25 | P4 | component | Seek bar | Screen reader adjust up | Moves 15 s |

### MeditateAdd (`src/app/MeditateAdd.tsx`)

- Purpose: add or edit a Zen session from an audio file: name, type, fade and reminder.
- Works today:
  - Picker for `audio/*` and name suggestion from the file name (`MeditateAdd.tsx:26-31,48-56`).
  - Length read after load (`:45-46`).
  - Edit mode loads an existing session (`:34-42`) but nothing links to it.
  - Errors "Pick an audio file from your phone first." and "Give the session a name." (`:59-60`).
  - Fade toggle (`:92`).
  - Privacy note "The audio stays on your phone..." (`:97`).
- Fake or broken today:
  - Cache copy (`:49`). The "stays on your phone" claim is true only until the cache clears.
  - Length failure leaves "Reading length" and saves 60 s (`:61,65`).
  - "Counts for streak after 5 min" static and no `onPress` (`:91`).
  - Reminder row shows the seeded "Daily, 6:30 am" and opens generic AlarmEdit (`:93`).
  - Fade row is a text toggle with "On/Off", not a switch role (`:92`).
  - `place: 'On your phone'` is a hard-coded string stored as metadata (`:52`).
  - No file type, size or length validation, no duplicates check.
  - Duplicate sessions with the same name allowed silently.
  - No discard confirm on Cancel.
  - `Note` function shadows the `Note` UI export name (`:16`), harmless but confusing.
  - Header save label "Save" has no disabled state.
- Spec for real behaviour:
  1. Pick: document picker with `audio/*`. On pick, copy into `lokin/zen/` with a generated name, keep `origin` (the display name) and `bytes`. Reject files under 10 s with "That file is too short" and over 3 hours or 500 MB with "That file is too big for Betterish". Unreadable: "Cannot play this file. Try an mp3, m4a or wav". Show a spinner "Reading length" for up to 8 s, then an error with Retry. Save is disabled until length is known.
  2. Name: default from the file name (existing logic), editable, max 60, required. A duplicate name shows a soft warning, not a block.
  3. Type pills: Morning, Sleep, Breathing, Focus. Type drives the reminder text and the optional sleep timer default (Sleep 30 min).
  4. Rows: "Counts for streak after" shows the live goal (for example "10 min") and opens the goal sheet from Meditate. "Fade in and out" is a switch with role. "Remind me" is the single zen reminder (a global setting), tapping it opens the time picker and says "Daily, 6:30 am" or "Off".
  5. Edit mode: changing the file replaces it. The old file is deleted after Save succeeds. If the file is missing, the card shows "File missing. Pick it again".
  6. Cancel with changes asks "Discard this session?". Discard deletes a freshly copied temp file.
  7. Privacy copy stays but is exact: "The audio is copied into Betterish and stays on this phone. It is never uploaded. Back it up with Export" (the last sentence once Export exists in P3).
  8. Storage: show "Betterish audio: 84 MB" under the list in Meditate (P4 settings storage page).
  9. Accessibility: the pick card is a button "Pick audio file". Meta is read as one string. Pills have selected state. Error text is announced. Targets 44 pt.
  10. Edge cases: files named with emoji or 200 characters (name truncation never on display, wrap), files from cloud providers that need download (document picker returns a URI that may fail, show a retry), a file picked twice, low storage (check free space against file size plus 50 MB), a file protected by DRM, permission model on Android 13 (document picker needs none), app killed during copy (temp swept on launch).
  11. Offline: local.
- Data model: `ZenSession` (see MeditatePlay) plus the draft:

```ts
type ZenDraft = {
  id: string
  tempFile: string | null
  origin: string
  bytes: number
  secs: number | null
  name: string
  kind: 'Morning' | 'Sleep' | 'Breathing' | 'Focus'
  fade: boolean
}
```

- Dependencies: `expo-document-picker`, `expo-file-system`, `expo-audio` (length), `src/lib/media`, `@react-native-community/datetimepicker`, `useZen` settings.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-MeditateAdd-01 | P1 | component | New session | Tap Save with no file | "Pick an audio file from your phone first." |
| GROW-MeditateAdd-02 | P1 | component | File picked, empty name | Save | "Give the session a name." |
| GROW-MeditateAdd-03 | P1 | unit | File name "morning-calm.mp3" | `nameFromFile` | "Morning calm" |
| GROW-MeditateAdd-04 | P1 | unit | Picked file | Import | Copy exists in `lokin/zen/`, path is relative, origin and bytes stored |
| GROW-MeditateAdd-05 | P1 | unit | 5 s file | Import | Rejected "That file is too short" |
| GROW-MeditateAdd-06 | P1 | unit | 4 hour file | Import | Rejected "That file is too big for Betterish" |
| GROW-MeditateAdd-07 | P1 | component | Length cannot be read | Wait 8 s | Error with Retry. Save is refused with a red line |
| GROW-MeditateAdd-08 | P1 | component | Unplayable file | Pick | "Cannot play this file. Try an mp3, m4a or wav" |
| GROW-MeditateAdd-09 | P1 | component | Goal is 20 min | Open | Streak row reads "20 min" and opens the goal sheet |
| GROW-MeditateAdd-10 | P1 | component | Fade row | Tap | Switch toggles. Role is switch |
| GROW-MeditateAdd-11 | P1 | component | Reminder row | Tap | Time picker opens. Setting "Off" cancels the notification |
| GROW-MeditateAdd-12 | P1 | component | Edit mode, file changed | Save | Old file deleted after save |
| GROW-MeditateAdd-13 | P1 | component | Edit mode, file missing | Open | "File missing. Pick it again" |
| GROW-MeditateAdd-14 | P1 | component | Edits made | Cancel | Discard confirm. Discard deletes the temp copy |
| GROW-MeditateAdd-15 | P1 | component | Duplicate name | Save | Soft warning, save still works |
| GROW-MeditateAdd-16 | P1 | unit | Low storage (mock) | Pick a 100 MB file | "Not enough space" |
| GROW-MeditateAdd-17 | P1 | component | Name 200 characters | Render | Kept whole, no limit. Long names wrap |
| GROW-MeditateAdd-18 | P1 | component | Screen reader | Traverse | Labels as in requirement 9 |
| GROW-MeditateAdd-19 | P1 | e2e (Maestro) | Device | Pick a file, Save, reboot app | Session plays from the document dir |
| GROW-MeditateAdd-20 | P1 | e2e (Playwright) | Web | Choose a fixture mp3 through the file input, Save | Row in Meditate after reload |
| GROW-MeditateAdd-21 | P1 | unit | App killed during copy | Next launch sweep | Temp copy removed |
| GROW-MeditateAdd-22 | P3 | e2e (Maestro) | Export feature on | Tap Export | File shares through the system sheet |
| GROW-MeditateAdd-40 | P1 | component | No audio file picked | Press Save | Buzzes once, nothing saved, red "Pick an audio file from your phone first." under the file card |

### Shared: media storage and audio focus (`src/lib/media.ts`, new)

Every recording, picture and zen file in this group goes through one module. The module is a P1 foundation shared by every group. Its exact API is P1-FOUNDATIONS F8, which wins where this section differs. This section keeps the group's own rules (size guards, undo windows, missing files).

#### M-B File storage (expo-file-system, document directory)

Current state. No `expo-file-system` in `package.json`. The pickers copy to cache (`ManifestAdd.tsx:91`, `MeditateAdd.tsx:49`, `VisionBoard.tsx:72`) and the recorder writes to cache. Stores keep raw URIs (`manifest/store.ts:11`, `zen/store.ts:9`). Nothing deletes a file.

Requirements.
1. Add `expo-file-system` with `npx expo install expo-file-system`. Read the SDK 58 docs first (AGENTS.md). Use the object API (`File`, `Directory`, `Paths`) if v58 exposes it, else the documented equivalent.
2. Layout under the document directory: `media/<feature>/` (`media/manifest/`, `media/zen/`, `media/vision/`, thumbnails in `media/<feature>/thumbs/`) and `media/tmp/`. Never the cache directory. The module creates them on first use.
3. Stores keep a `MediaRef` whose `path` is relative (`media/manifest/<id>.m4a`). `uriOf(ref)` builds the full URI at read time, so a changed app root or a restore does not break links. A one-time migration moves any old absolute URI that still exists into the new layout and drops the field if the file is gone.
4. API (F8): `importUri(uri, { feature, kind, draftId })` returns a `MediaRef` in `media/tmp/`. `commitDraft(draftId)` moves temp files into place. `discardDraft(draftId)` deletes them. `removeMedia(ref)` deletes a file and ignores "not found". `mediaExists(ref)`. `usage(kind)` returns bytes and count. `sweep()` deletes files with no record and anything in `tmp/` older than 24 hours.
5. Sweep runs at launch after hydration and never touches a file whose record has `deletedAt` set for less than 10 minutes (undo window) and keeps soft-deleted records' files for 30 days so a P2 sync restore can find them (open question 8).
6. Deleting a record deletes its file after the undo toast expires. Removing a manifestation does not delete its recording until the user confirms "Delete recording too" (default yes).
7. Write order is file first, record second. A crash between them leaves an orphan the sweep removes. Never the other way, which leaves a dangling record.
8. Size guards: recording max 10 min (about 10 MB at HIGH_QUALITY), imported manifestation audio max 60 min or 100 MB, zen max 3 hours or 500 MB, picture 1600 px long edge. Free-space check before any write (`Paths.availableDiskSpace` or equivalent) with a 50 MB margin.
9. Web: the same API writes to IndexedDB blobs and returns `blob:` URLs, so Playwright can run the flows. The store still keeps relative names.
10. Privacy: files never leave the phone (SCOPE.md:60). P3 export bundles them with `expo-sharing`. P4 backup and restore includes `betterish/` as a zip.
11. Dark corner: Android Auto Backup may restore records without files. On launch, mark records with missing files `fileMissing` in memory and show the "missing" states.

Acceptance tests.

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-Media-01 | P1 | unit | Fake file system | `importUri(cacheUri, { feature: 'zen', kind: 'audio' })` then `commitDraft` | File lands in `media/zen/`. `ref.path` is relative |
| GROW-Media-02 | P1 | unit | Imported file | Clear the fake cache dir | `exists` still true |
| GROW-Media-03 | P1 | unit | Draft with two temp files | `discard` | Both removed. `commit` not called |
| GROW-Media-04 | P1 | unit | Record removed | After undo window | File deleted. Before the window the file exists |
| GROW-Media-05 | P1 | unit | Orphan file and tmp file older than 24 h | `sweep` | Both deleted. Referenced files kept |
| GROW-Media-06 | P1 | unit | Old store with absolute URIs, file present | Migrate | Moved to the new layout. Relative name stored |
| GROW-Media-07 | P1 | unit | Old store, file gone | Migrate | URI dropped. Record flagged missing |
| GROW-Media-08 | P1 | unit | Free space under file size plus 50 MB | Import | Throws `NoSpace` and writes nothing |
| GROW-Media-09 | P1 | unit | Crash after file write, before record | Next launch | Sweep removes the orphan |
| GROW-Media-10 | P1 | unit | Web adapter | Import and resolve | Returns a usable `blob:` URL after reload |
| GROW-Media-11 | P1 | unit | Delete a manifestation, choose to keep recording | Confirm | Recording file stays and is listed as unattached |
| GROW-Media-12 | P4 | e2e (Maestro) | Backup then restore on a clean emulator | Restore | Recordings, pictures and zen files all play |

#### M-A Audio focus handling

Current state. `usePlayback` sets `playsInSilentMode`, `shouldPlayInBackground` and `interruptionMode` (`playback.ts:54`) and nothing more. `ManifestAdd` flips `allowsRecording` on and off around recording (`ManifestAdd.tsx:74,82`) and on failure leaves it on. `useAudioLength` creates a second player per screen (`playback.ts:115-119`). `app.json` has the `expo-audio` plugin with no options and no media playback permissions (`app.json:45`).

Requirements.
1. One audio controller (`src/features/zen/audio.ts`) owns the audio mode, the active player and the recorder. Only one of {playback, recording} is active. Starting one stops the other.
2. Mode profiles. Playback: `doNotMix`, `playsInSilentMode: true`, `allowsRecording: false`. Zen: same plus `shouldPlayInBackground: true`. Recording: `allowsRecording: true`. Restore the playback profile in a `finally` block after every recording attempt, including failure.
3. Focus loss (Android `AUDIOFOCUS_LOSS_TRANSIENT`, a call or assistant): pause, flush listening seconds, show a quiet "Paused" state. Do not auto resume. Full loss (`AUDIOFOCUS_LOSS`): stop, release the player, remove lock screen controls. "Can duck" is not used because the profile is `doNotMix`.
4. Becoming noisy (headphones unplugged or Bluetooth disconnected): pause. Never resume on reconnect.
5. Recording interrupted by a call or by focus loss: stop, keep the partial file as a recording that the user can keep or discard.
6. Background: a media playback foreground service with an ongoing notification, started when Zen playback starts and stopped on pause, end or close. Add `FOREGROUND_SERVICE` and `FOREGROUND_SERVICE_MEDIA_PLAYBACK` to `android.permissions` and enable the background option of the `expo-audio` plugin (confirm the name in the v58 docs). Android 14 needs the service type declared.
7. ManifestSession does not use background playback. It stops on blur and on app background.
8. Remove `useAudioLength`'s hidden player. Read duration from the recorder's final status, from a short-lived player created and released inside `getDuration(file)`, or from the picker's metadata. Release every player in cleanup.
9. Release on unmount and on route blur. `setActiveForLockScreen(false)` in cleanup (already at `playback.ts:57`). Guard against double release.
10. Notifications arriving during Zen play must not make sound over the meditation: Zen calls `muteForeground('zen', true)` from the notify engine (F6) while playing and `false` on stop. The engine handler then presents banners silently, except `medicine`, `wish` and `alarm`. Open question 9 on quiet during sessions.
11. Volume: if the system media volume is 0 show "Volume is off" once per session.
12. Web: skip focus logic. Playback works with the HTML audio element. Tests use a fake controller.
13. Observability: log focus events in dev only, no user data.

Acceptance tests.

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GROW-Audio-01 | P1 | unit | Controller with fake native events | Start playback then start recording | Playback stops before recording starts |
| GROW-Audio-02 | P1 | unit | Recording fails to start | Catch | Mode is restored to the playback profile |
| GROW-Audio-03 | P1 | unit | Transient loss | Event | Paused. Seconds flushed. No auto resume on gain |
| GROW-Audio-04 | P1 | unit | Permanent loss | Event | Stopped. Player released. Lock screen cleared |
| GROW-Audio-05 | P1 | unit | Becoming noisy | Event | Paused |
| GROW-Audio-06 | P1 | unit | Call during recording | Event | Recording stopped. Partial file kept as a draft |
| GROW-Audio-07 | P1 | unit | `getDuration(file)` | Call twice | No player remains allocated after each call |
| GROW-Audio-08 | P1 | unit | Unmount twice | Cleanup | Second release is a no-op with no throw |
| GROW-Audio-09 | P1 | unit | Zen playing | Notification arrives | Handler suppresses sound |
| GROW-Audio-10 | P1 | unit | App config | Read `app.json` | Has both foreground service permissions and the plugin background option |
| GROW-Audio-11 | P1 | e2e (Maestro) | Android 14 emulator | Play Zen, lock the screen | Service notification appears. Audio continues |
| GROW-Audio-12 | P1 | e2e (Maestro) | Emulator | Start Zen, then YouTube | Zen pauses |

## Cross-feature contracts

Reads from other groups.
- `useGoals` (Goals) for the "link to a goal" on a manifestation and for the skills split. Today `useGoals` also holds `kind: 'Skill'` (`goals/store.ts:9`) and GoalAdd is the Grow + target (`Grow.tsx:32`). Flag: two skill sources.
- `useCards` (Cards) to turn a learned topic into a flash card. Selector `addCardFromTopic(topic)`.
- `usePings` (`lib/notify.ts:10-13`) for the `manifest` kind. Zen has no kind today and borrows `streak`. Kinds `zen` and `learn` exist from P1 (D12).
- `useSettings` for `demo`, name, appearance, locale and time format.
- `useInbox` (`lib/inbox.ts`). SCOPE says each notification lands in Inbox. Manifest and Zen pings push nothing. The seed inbox item "Manifest time. 3 of 3 today" is fixed text (`inbox.ts:28`). Flag.
- Celebrate screen for milestones 7, 14, 30, 50, 100, 365 (`Celebrate`, P4).
- `_layout.tsx` notification listener (`_layout.tsx:41-44`) drops params and does not read the last response on cold start. Request to the shell owner.

Writes to other groups (stats layer, P1, `src/lib/stats.ts`).
- `manifestStreak`, `manifestBest`, `manifestDoneToday`, `manifestLeftToday`, `manifestCount`, `pictureCount`.
- `zenStreak`, `zenBest`, `zenMinutesToday`, `zenSessionCount`.
- `skillsCount`, `skillHours(skillId, range)`, `learnedCount(range)`, `skillStreak(skillId)`.
- Events for the recap (P1 S4): `manifest.sessionDone`, `manifest.dayLit`, `zen.listened`, `skill.logged`, `topic.learned`.

Numbers shown by this group that another feature owns, or that this group shows from fixed text.
- `src/app/brain.tsx:79-81` prints "9 days", "Said 12 days", "3 skills" as text. This group owns the values, the Brain screen must read the stats layer.
- "6 pictures" in Grow (`Grow.tsx:79`) and Manifest (`Manifest.tsx:95`) and "N dreams" in VisionBoard (`VisionBoard.tsx:100`) are three formats of one number.
- Streak on Manifest (`Manifest.tsx:53`), on the session (`ManifestSession.tsx:73`), on Grow's "Said" and on Brain are four sources. After P1 all read `manifestStreak`.
- Zen threshold in three screens (Absurd 45).
- Inbox seed "Your week: 5 of 7 days on fire" (`inbox.ts:32`) is recap text. Not owned here.
- CameTrue `to: 'CarCheck'` (`store.ts:176`) links a manifestation to the Car feature by hard-coded screen name. Replace with a typed link `{ kind: 'goal' | 'car' | 'trip', id }` in P4.

## Phase plan

### P1 Make it real

Each task is under a day.
1. Add `settings.demo` hooks to the three stores: `empty()` for first run, `seed()` behind the switch. Seeds labelled "Sample". Tests: Manifest-01, Manifest-02, Meditate-01, Grow-01, Grow-02, VisionBoard-01.
2. Persist migration v2 for the three stores (slots, marks re-key, field renames, drop `saidOn`, drop cache URIs). Tests: Manifest-25, Grow-19, Media-06, Media-07.
3. Add `useToday()` hook and use it in all nine screens. Tests: Manifest-15, Grow-18, ManifestSession-10.
4. Build `src/lib/media.ts` with import, commit, discard, remove, sweep, usage and the web adapter. Tests: Media-01 to Media-11, VisionBoard-24.
5. Add `expo-file-system`, `expo-image-manipulator` and `expo-keep-awake`. Update `app.json` permissions and the `expo-audio` plugin option. Test: Audio-10.
6. Audio controller with mode profiles, focus events, becoming-noisy and recording interruption. Tests: Audio-01 to Audio-09, MeditatePlay-04 to MeditatePlay-08.
7. Replace `useAudioLength` with `getDuration`. Tests: Audio-07, MeditateAdd-07.
8. Real time picker in ManifestAdd and Zen reminder. Remove steppers. Tests: ManifestAdd-06, Meditate-12, MeditateAdd-11.
9. ManifestAdd validation, drafts, discard, defaults, "Count today", save order and permission banner. Tests: ManifestAdd-01 to ManifestAdd-05, ManifestAdd-15, ManifestAdd-17, ManifestAdd-22, Manifest-14.
10. Recording UX: microphone denial, max length, preview, replace confirm, free space, interruption, sweep. Tests: ManifestAdd-10 to ManifestAdd-14, ManifestAdd-21, ManifestAdd-26, ManifestAdd-27.
11. Stable slot ids and `reconcile()` for notifications with `{ id, slotId, day }` data and today-cancel logic. Tests: Manifest-12, Manifest-13, Manifest-16, Manifest-17, ManifestAdd-18, ManifestAdd-19.
12. Manifest list actions: edit, pause, delete with confirm and undo, "It came true" sheet and detail. Tests: Manifest-07 to Manifest-11.
13. ManifestSession: stable keys, stale params, missing file, undo done, `heard` rule, day-of-open rule. Tests: ManifestSession-01 to ManifestSession-14.
14. ManifestPing role decision and cold-start routing request. Tests: ManifestPing-01 to ManifestPing-07, ManifestSession-19.
15. VisionBoard import pipeline, thumbs, aspect layout, Love area, detail sheet, remove with undo. Tests: VisionBoard-03 to VisionBoard-16, VisionBoard-23.
16. VisionBoard slideshow upgrade (hold, swipe, keep awake, counter) and wallpaper button removal. Tests: VisionBoard-17 to VisionBoard-21.
17. Zen goal sheet and threshold unification, week start, today progress. Tests: Meditate-02 to Meditate-09.
18. Zen session actions: edit, delete, missing file, reminder reconcile. Tests: Meditate-10 to Meditate-16, MeditateAdd-12 to MeditateAdd-14.
19. MeditatePlay credit rules, breath clock, summary, goal haptic, loading and error. Tests: MeditatePlay-01 to MeditatePlay-03, MeditatePlay-09 to MeditatePlay-18.
20. MeditateAdd validation and file limits. Tests: MeditateAdd-01 to MeditateAdd-11, MeditateAdd-15 to MeditateAdd-18.
21. Grow: skill logging sheet, single skill source, caps, empty states, topic add and edit, learned dates. Tests: Grow-03 to Grow-16.
22. Grow hero and "Say it" rewire. Tests: Grow-08 to Grow-10.
23. Stats layer entries for this group and Brain rows reading them. Tests: Manifest-21, Meditate-18, Grow-16.
24. Accessibility and plural pass on all nine screens. Tests: Grow-17, Manifest-18 to Manifest-20, ManifestSession-17, VisionBoard-22, Meditate-17, MeditatePlay-15, MeditatePlay-16, ManifestAdd-23, MeditateAdd-18.
25. e2e flows. Playwright: Grow-20, Manifest-22, ManifestSession-20, ManifestAdd-25, VisionBoard-26, Meditate-20, MeditatePlay-22, MeditateAdd-20. Maestro: Manifest-23, ManifestAdd-24, VisionBoard-25, Meditate-21, MeditatePlay-19 to MeditatePlay-21, MeditateAdd-19, Audio-11, Audio-12.

### P2 Accounts and squad

1. Sync adapters for `Manifestation`, `SessionMark`, `DayLit`, `CameTrue`, `Picture` metadata, `ZenSession` metadata, `ZenLog`, `ZenSettings`, `Skill`, `PracticeLog`, `Topic`. Records carry `id`, `updatedAt`, `deletedAt`. Files do not sync. Tests to write then: conflict (two phones mark the same session, last write per record wins and `done` wins over `not done` for the same slot and day), tombstones, file-missing state on the second phone.
2. Encrypt record `data` with the passphrase key. Test: ciphertext has no statement text.
3. On the second phone, a record whose file is not local shows "Recording is on your other phone" and "Record again". Same for pictures and Zen audio.
4. Notification reconcile runs after every pull.
5. Shared manifestation with a partner is out of scope (open question 10).

### P3 Phone data

1. Export: `expo-sharing` and `expo-file-system` zip of recordings, pictures and zen audio. Tests: VisionBoard-27, MeditateAdd-22.
2. Vision board "Share picture" and, if approved, a wallpaper module. Tests: VisionBoard-27, VisionBoard-28.
3. `expo-speech` read aloud of the statement in Read mode for users who cannot read (accessible alternative, optional setting). Test to write then.
4. Health Connect mindful minutes written from Zen sessions (optional). Test to write then.
5. Home widget: "Next manifest session" and the flame. Test to write then.

### P4 Quality

1. Move `dayKey`, `addDays`, `daysBetween`, `clock`, `partOfDay` and `useToday` into `src/lib/time.ts`. Remove the Zen and Grow imports from `features/manifest/time`. Tests: unit tests for each (leap day, DST, month end).
2. Zen and learn planners on their own kinds (the kinds exist from P1, D12). Test: Meditate-22.
3. Unit tests for streak, `modeMet`, `slotsOf`, `zenStreak`, skill streak. Many already listed.
4. Touch target and text size pass. Tests: ManifestAdd-28, ManifestPing-08, ManifestPing-09.
5. Celebrate milestones. Tests: ManifestSession-21.
6. Read dwell for "I read it" if approved. Test: ManifestSession-22.
7. Sleep timer, loop and seek bar in Zen. Tests: MeditatePlay-24, MeditatePlay-25.
8. Flash card from topic. Test: Grow-21.
9. Perf pass on the vision board. Test: VisionBoard-29.
10. Backup and restore includes `betterish/`. Test: Media-12.
11. Error boundary and toasts shared helper. Test: Grow-15 and Manifest-07 reuse it.
12. Manifest ping snooze action. Test: ManifestPing-10.
13. Typed link for CameTrue.

## Open questions

1. Skills live in `useGrow` or in `useGoals` (`kind: 'Skill'`)? This spec picks `useGrow`. Goals keep `Goal` only.
2. Does a missed Manifest day get a streak freeze like habits, or does the flame reset (SCOPE.md:128 covers habits only)?
3. Is ManifestPing a real full-screen intent that wakes the screen, or only an artboard for the OS notification?
4. Should "I read it" need a minimum time on screen, such as 3 seconds?
5. Is a real wallpaper setter wanted (needs a native module and `SET_WALLPAPER`), or is "Share picture" enough?
6. Where does a user with no audio files get a first Zen session? A built-in short breathing track (licensing, size) or a "record your own" link?
7. In demo mode, may sample Zen sessions earn streak seconds with no sound?
8. How long do files of soft-deleted records stay (30 days is assumed) for P2 restore?
9. Should manifest and other pings be silent while Zen audio is playing?
10. Will two people ever share one manifestation (couples, family)? It changes the sync model.
