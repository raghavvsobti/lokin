# The grind, links, quiet zen, nudges, quick actions and widgets (14 Dec 2026)

A habit now has a start and an end (`end`, read with `endOf`), and may be linked to Zen mode or the gym (`link`, read with `linkOf`). Helpers live in `src/features/habits/span.ts`.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Span-01 | P1 | unit | A habit with or without an end | Read its end | The end it says, or 30 minutes after the start |
| GRIND-Span-02 | P1 | unit | A day of habits and a clock | Phases | done, missed, now, next, later |
| GRIND-Link-01 | P1 | unit | A habit named Meditation or Gym | Link | Guessed from the name until the person picks |

## The grind timeline

The grind is a day timeline. Each habit has a start and an end (the form asks for both, and the end follows the start so the length stays). The screen shows today in time order on a vertical line: ticked habits with a lit flame, habits that ended without a tick dimmed but still tickable, the one running now with a progress bar, the next one, and the rest. A "Now" marker sits between gone and coming. Habits off today sit under "Not today". "Reorder" opens the drag list and "Done" comes back.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Line-01 | P1 | unit | A habit with a start and end | Read its range | "7:00 to 8:00 am", or both sides when am and pm differ |
| GRIND-Line-02 | P2 | unit | A length in minutes | Read it | "25 min", "1 h", "2 h 10 min" |
| GRIND-Line-03 | P1 | unit | A day of habits and a clock | Read the day line | Now, Next, "Nothing more today", or "All done. Flame is lit." |
| GRIND-Line-04 | P2 | unit | A clock and rows in time order | Find the Now marker | It sits before the first row that has not ended |
| GRIND-Line-05 | P1 | screen | Habits with ends | Open the grind | Every row shows start, end and length |
| GRIND-Line-06 | P1 | screen | 10:20 am, Office 10 to 6, Gym 7 to 8 unticked | Open the grind | Office is Now with "ends in", Gym says "Missed. Still counts if you tick it.", Read is Next |
| GRIND-Line-07 | P1 | screen | An unticked row | Tap its circle | Its flame lights and the count goes up, a second tap takes it back |
| GRIND-Line-08 | P2 | screen | Every habit ticked | Open the grind | "3 of 3" and "All done. Flame is lit." |
| GRIND-Line-09 | P1 | screen | A habit not on today's weekday | Open the grind | It sits under "Not today" with the reason and has no tick |
| GRIND-Line-10 | P2 | screen | A row | Tap it | The habit opens |
| GRIND-Line-11 | P1 | screen | The timeline | Tap Reorder, move a habit, tap Done | The order changes and the timeline returns |
| GRIND-Line-12 | P2 | screen | An old habit with no end | Open the grind | It runs 30 minutes |
| GRIND-Edit-01 | P1 | screen | A new habit | Open the form and save | The end is 30 minutes after the start and is saved |
| GRIND-Edit-02 | P1 | screen | A start and end set | Move the start | The end moves with it and the length stays |
| GRIND-Edit-03 | P1 | screen | An end at or before the start | Save | It is refused and "End time must be after the start." shows |
| GRIND-Edit-04 | P1 | screen | A habit named Meditation | Edit it | Linked to shows Zen mode, and a pick of Nothing saves as no link |
| GRIND-Edit-05 | P2 | screen | A new habit | Pick a link and save | The link is saved |
| GRIND-Edit-06 | P2 | screen | An old habit with no end | Edit it | Ends shows 30 minutes after the start |

## The road, three ways

Phones and Classic draw the day as one of three roads, picked in Road style: Full road (the default, across the whole screen), Side road (the strip beside cards) and Sky bands (a band per stop in the colour of its hour). The car travels unless the person picks Flick, the runner or a bought ride. Road style shows the price of each locked thing and buys it in place.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Full-01 | P1 | unit | Words of any height, 320 to 760 wide | Lay out the full road | The road never runs through the words |
| GRIND-Full-02 | P2 | unit | A phone and a tablet | Lay out | Stops swing left and right inside the lane |
| GRIND-Full-03 | P1 | unit | The traveler anywhere on a bend | Lay out | It and its clock stay clear of the words |
| GRIND-Full-04 | P1 | unit | Every hour of the sky | Pick the text colour | Contrast is above 4.5 |
| GRIND-Full-05 | P1 | unit | An older save with no road | Read it | Full road |
| GRIND-Full-06 | P2 | unit | Four widths, the traveler on four bends | Plan the picture | No star or cloud touches the road |
| GRIND-Full-07 | P1 | unit | The traveler on a bend | Drive in | It starts at the stop before and ends where the clock is |
| GRIND-Full-08 | P3 | unit | The rain sky | One lap falls | The next lap looks the same |
| GRIND-Kind-01 | P1 | component | Each road | Tick, open, hold, tap the traveler | Each works the same |
| GRIND-Kind-02 | P1 | component | Each road | Every ride and every bought sky | It draws |
| GRIND-Kind-03 | P2 | unit | A done stop with unticked steps | Read its line | It never says "0 of 12 steps" |
| SPARK-103 | P1 | screen | Enough Spark, a locked ride in Road style | Tap it, then Buy | The Spark is taken and the ride is on |
| SPARK-104 | P1 | screen | A locked thing | Not now, or too little Spark | Nothing is taken and no Buy shows |

## Links and quiet zen

A habit linked to Zen mode or the gym is asked about once the thing happened: the app never ticks without a press. Zen is done today when a session was finished today or at least 1 minute was listened today. The gym is done today when a workout was finished today. The question comes right after a Zen session ends (`MeditatePlay`) or a gym day is finished (`GymDay`), and as `PendingCard` on Today when something is still waiting. "Not now" is remembered for the day in the `links` store, so each habit is asked once a day. Code: `src/features/links/`.

Quiet Zen: before the audio starts on Android, the "Go quiet first?" sheet offers Do Not Disturb (needs "Do Not Disturb access", granted by the person in system settings) and a shortcut to the airplane mode panel. Android does not let an app switch airplane mode, and iPhone and web allow neither, so there the sheet is skipped and nothing is promised. At the end, or when the person leaves the session, Betterish offers to turn Do Not Disturb back off, only if Betterish turned it on. If airplane mode was switched on for the session, the same ask offers to open its panel. That ask comes before the "Tick" question. Code: `modules/betterish-focus` (Kotlin, not compiled here), `src/features/zen/{focus,quiet,QuietSheets}`.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Link-10 | P1 | unit | Habits linked to Zen and gym, scheduled, not ticked | The linked thing happened today | Only the habits linked to it are pending |
| GRIND-Link-11 | P1 | unit | A habit answered "Not now" today | Pending | It is not asked again today |
| GRIND-Link-12 | P1 | unit | A habit ticked, skipped, not scheduled or paused by a mode | Pending | It is not asked |
| GRIND-Link-13 | P1 | unit | A habit with `link: null` and one the person linked by hand | Pending | The first is never asked, the second is |
| GRIND-Link-14 | P1 | unit | Zen log and last finished session | Zen done today | True for a finished session today or 60 seconds listened today |
| GRIND-Link-15 | P1 | unit | Gym sessions | Gym done today | True only for a workout finished today |
| GRIND-Link-16 | P1 | unit | A habit name | The question and toast copy | "You finished a Zen session. Tick Meditation?", "Meditation ticked. Flame is lit." |
| GRIND-Link-17 | P2 | unit | Answers over many days | Store | Seed differs from empty, only the last 3 days stay |
| GRIND-Link-18 | P1 | unit | A linked habit and a day of Zen | The pending stat | Listed, hidden after "Not now", back the next day |
| GRIND-Link-19 | P1 | unit | A session under a minute that finished | The pending stat | Listed once the end is recorded |
| GRIND-Link-20 | P1 | unit | A Gym habit and a workout done today | Tick it | Ticked for today's date and not asked again |
| GRIND-Link-21 | P1 | unit | A Zen session ended | Nobody presses | Nothing is ticked |
| GRIND-Link-30 | P1 | component | A Meditation habit and a Zen session that ends | The end screen shows | The question with Tick it and Not now, nothing ticked yet |
| GRIND-Link-31 | P1 | component | The question is open | Tick it | The habit is ticked today and the toast says so |
| GRIND-Link-32 | P1 | component | The question is open | Not now | The answer is kept for the day |
| GRIND-Link-33 | P1 | component | Habits with `link: null` or not about Zen | A session ends | No question |
| GRIND-Link-34 | P1 | component | A Gym habit and an open workout | Finish | "You finished your gym day. Tick Gym?" and Tick it ticks it |
| GRIND-Link-35 | P2 | component | No linked habit | Finish | The screen goes back at once |
| GRIND-Link-36 | P1 | component | A Zen day and an unticked Meditation habit | `PendingCard` | It asks, and disappears after Tick it |
| ZEN-Quiet-01 | P1 | unit | Android with access | Plan | Offer Do Not Disturb and the airplane shortcut |
| ZEN-Quiet-02 | P1 | unit | Android without access | Plan | Ask for access first |
| ZEN-Quiet-03 | P1 | unit | iPhone or web | Plan | Nothing is offered |
| ZEN-Quiet-04 | P2 | unit | Do Not Disturb or airplane already on | Plan | That part is not offered, both on means no sheet |
| ZEN-Quiet-05 | P1 | unit | What Betterish turned on | Restore plan | Only that is given back |
| ZEN-Quiet-06 | P2 | unit | The person already turned it off, or flipped airplane | Restore plan | No ask, or the airplane shortcut only when it was flipped for the session |
| ZEN-Quiet-07 | P2 | unit | Two starts in a row | Memory | What was turned on is kept until answered |
| ZEN-Quiet-10 | P1 | component | Android, a session opened | Before the audio | The "Go quiet first?" sheet with its exact words, no audio yet |
| ZEN-Quiet-11 | P1 | component | Access granted | Go quiet | Do Not Disturb on, then the audio starts |
| ZEN-Quiet-12 | P1 | component | No access | Go quiet | One line of why, the access screen opens, the audio starts after they return with access |
| ZEN-Quiet-13 | P2 | component | No access | They return without it | The sheet stays and nothing changes |
| ZEN-Quiet-14 | P1 | component | The sheet is open | Start without | The audio starts and nothing changes |
| ZEN-Quiet-15 | P2 | component | The sheet is open | Open airplane mode | The system panel opens, the sheet stays |
| ZEN-Quiet-16 | P1 | component | The sheet is open | Do not ask again | The audio starts, the sheet never shows again |
| ZEN-Quiet-17 | P1 | component | iPhone or web | A session opens | No sheet, the audio starts |
| ZEN-Quiet-18 | P2 | component | Both already on | A session opens | No sheet |
| ZEN-Quiet-20 | P1 | component | Betterish turned Do Not Disturb on | The session ends | "Turn notifications back on?" and Turn back on sets it off |
| ZEN-Quiet-21 | P1 | component | The ask is open | Keep quiet | Do Not Disturb stays on, no more asks |
| ZEN-Quiet-22 | P1 | component | Betterish turned nothing on | The session ends | No ask |
| ZEN-Quiet-23 | P2 | component | Airplane mode was switched on for the session | The session ends | The ask also has Open airplane mode |
| ZEN-Quiet-24 | P1 | component | A Meditation habit and a quiet session | The session ends | The quiet ask first, the tick question after, never both |
| ZEN-Quiet-25 | P2 | component | The person left the session early | The Zen list shows | The same ask gives Do Not Disturb back |

## Nudges

Pings that arrive on their own, with a timing screen under Pings. A heads-up rings 10 minutes (or 5, or never) before each habit starts, on the days it is planned: it names the habit and its window, and opens it. A habit ticked or skipped today, paused by the day mode or archived stays quiet that day, and the habit's own alarm at the same minute replaces it. The Journal ping rings at 9 pm on days with no page. Word drop rings at 1 pm with that day's words until they are played. Water rings every 2 hours from 9 am to 9 pm until the goal is met, and Manifest rings at 7:30 am for anyone with no session times of their own. All four are on for a new account. Settings live in the `nudges` store: `habitLead` (0, 5 or 10), `journalAt` and `manifestAt` (minutes, or null for off). Someone who already chose a water schedule, a drop time or turned a switch off keeps it.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| NUDGE-01 | P1 | unit | A habit at 7:00 and the clock at 6:00 | Plan | One ping at 6:50 titled "Gym in 10 min" |
| NUDGE-02 | P1 | unit | The same habit | Read the request | Body "7:00 to 8:00 am. Tap to open.", opens Habit with its id |
| NUDGE-03 | P1 | unit | The habit is ticked today | Plan | Today is left out, tomorrow rings |
| NUDGE-04 | P1 | unit | The habit is skipped today, or paused by the day mode | Plan | Today is left out, tomorrow rings |
| NUDGE-05 | P1 | unit | The lead time has passed | Plan | Tomorrow's ping is planned |
| NUDGE-06 | P1 | unit | Lead 5, then Off | Plan | 6:55, then nothing |
| NUDGE-07 | P2 | unit | A Sunday only habit, an archived habit | Plan | The next Sunday, nothing |
| NUDGE-08 | P2 | unit | The habit's alarm rings at the lead minute, or at the start | Plan | No heads-up, a heads-up |
| NUDGE-09 | P2 | unit | A habit that starts inside the lead | Plan | Nothing |
| NUDGE-10 | P1 | unit | No journal page today | Plan | A ping at 9 pm, "Write today's page" |
| NUDGE-11 | P1 | unit | The same | Read the request | Body "Two lines is enough.", opens Journal |
| NUDGE-12 | P1 | unit | A page today | Plan | Tomorrow at 9 pm |
| NUDGE-13 | P2 | unit | A removed page today, a page yesterday | Plan | Today still rings |
| NUDGE-14 | P1 | unit | Journal time off, then 8:30 pm | Plan | Nothing, then 8:30 pm |
| NUDGE-15 | P1 | unit | A fresh install | Plan | Word drop at 1 pm, "Today's word is waiting" |
| NUDGE-16 | P1 | unit | Today's words are played | Plan | Today is quiet, tomorrow rings |
| NUDGE-17 | P2 | unit | A saved drop time of 8 am | Plan | 8 am, not 1 pm |
| NUDGE-18 | P1 | unit | A fresh water store | Plan | Seven pings, 9 am to 9 pm every 2 hours |
| NUDGE-19 | P1 | unit | Today's goal is met | Plan | No water pings today |
| NUDGE-20 | P1 | unit | Water reminders switched off | Plan | None |
| NUDGE-21 | P1 | unit | A fresh account with no manifestations | Plan | One daily ping at 7:30 am, "Time to manifest" |
| NUDGE-22 | P2 | unit | Manifest time off, or session times set | Plan | None, or the sessions' own pings only |
| NUDGE-23 | P1 | unit | A fresh nudges store | Read | 10 minutes, 9 pm, 7:30 am |
| NUDGE-24 | P1 | screen | Pings | Tap Off, 5 min, 10 min | `habitLead` follows and the pings update |
| NUDGE-25 | P1 | screen | Pings | Switch the journal reminder off and on | `journalAt` is null, then 9 pm |

## Quick actions and widgets

One list of quick actions (`src/features/quick/catalog.ts` and `actions.ts`) feeds three places: a grid on More and Spill it, four launcher shortcuts under the app icon, and two Android home screen widgets. Each action either opens a screen or logs a record first (water, coffee, haircut, beard trim). The widgets and the shortcuts open `betterish://Do?a=<id>`. The `Do` screen waits for a signed in, onboarded person and a lifted app lock, runs the action once, then replaces itself with where it lands. Alcohol is not tracked, so its action opens Sips.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| QUICK-01 | P1 | unit | The quick action list | Read ids | Unique, and every requested action is present |
| QUICK-02 | P1 | unit | Every action | Run it | It lands on a real route and its widget label is 10 characters or fewer |
| QUICK-03 | P1 | unit | 1.25 L drunk, glass 250 ml, goal 2.5 L | Run water | One glass is logged and the toast reads "Glass logged. 1.5 of 2.5 L today." |
| QUICK-04 | P1 | unit | Water just logged | Undo | The glass is gone |
| QUICK-05 | P1 | unit | Any day | Run coffee | One cup dated today is written and it lands on Sips |
| QUICK-06 | P1 | unit | Any day | Run haircut then beard | Two visits dated today, services Haircut and Beard trim |
| QUICK-07 | P1 | unit | The open actions | Run them | Nothing is written, and each new note gets a new id |
| QUICK-08 | P2 | unit | No manifest session left | Run manifest | Manifest opens, or the next session |
| QUICK-09 | P1 | unit | An unknown or odd id | Find action | None, never a crash |
| QUICK-10 | P1 | unit | The four launcher shortcuts | Read them | Log water, Add a task, Write a note, Start Zen, each with an icon in app.json |
| QUICK-20 | P1 | component | `Do` with a=water | Mount | One glass is logged, the screen replaces itself with Water and a toast shows |
| QUICK-21 | P1 | component | `Do` already ran | Re-render, params change | It does not run again |
| QUICK-22 | P1 | component | `Do` with an unknown a | Mount | Replaces with Today and writes nothing |
| QUICK-23 | P1 | component | `Do` with no a | Mount | Replaces with Today |
| QUICK-24 | P1 | component | App lock covers the app | Mount, then unlock | Nothing runs while locked, then it runs once |
| QUICK-25 | P1 | component | Onboarding not finished | Mount | Nothing runs and "Opening" stays |
| QUICK-26 | P1 | component | `Do` with a=note | Mount | Replaces with the new note editor |
| QUICK-30 | P1 | component | QuickGrid | Render and press Add a task | Every action is a button and TodoEdit opens |
| QUICK-31 | P1 | component | QuickGrid | Press Log water, then Undo | A glass is logged, Water opens, Undo removes it |
| QUICK-32 | P1 | component | More and Spill it | Render | Both have a Quick actions section |
| QUICK-40 | P1 | component | Android launcher | Mount, press a shortcut | Four shortcuts are set and the press opens /Do?a=id |
| QUICK-41 | P1 | component | Unknown shortcut id, or web | Press, mount | Ignored, and the web sets nothing |
| WIDGET-01 | P1 | unit | Both widgets | Read cells | Each cell links to betterish://Do?a= with a known action |
| WIDGET-02 | P1 | unit | Both widgets | Read cells | Shortcuts has 8 cells and quick log has 5, in order |
| WIDGET-03 | P1 | unit | Shortcuts | Group rows | Two rows of four |
| WIDGET-04 | P1 | unit | app.json | Read plugins | Both widget names, labels and preview images match the code |
| WIDGET-05 | P2 | unit | Every cell icon | Build svg | A valid 24 by 24 svg from the app icon paths |
| WIDGET-06 | P2 | unit | An unknown widget name | Look up | None, so nothing is drawn |
| WIDGET-10 | P1 | component | Widgets screen on Android | Render, press Log water | Both widgets, three steps, and the cell runs the action |
| WIDGET-11 | P1 | component | Widgets screen on iOS | Render | Says widgets are Android only for now, no steps |
| WIDGET-12 | P2 | component | Widgets screen on web | Render | Says widgets are Android only for now |
| WIDGET-13 | P1 | component | Widgets screen | Render | Every cell is a button at least 44 high |
| WIDGET-14 | P3 | device | A build with both widgets | Add one, tap Water | The app opens, one glass is logged and Water shows |

## Add a widget from the app (15 Dec 2026)

The Widgets screen asks the launcher to place a widget (`requestPinAppWidget`), so nobody has to hunt for Betterish in the widget list.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| WIDGET-20 | P1 | component | Android with pin support | Tap Add to home screen | The launcher is asked for that widget |
| WIDGET-21 | P1 | component | A launcher that cannot pin | Tap Add to home screen | A line points to the manual steps |
| WIDGET-22 | P2 | component | One widget already placed | Open Widgets | It says so and the button reads Add another |
| WIDGET-23 | P2 | component | No pin support | Open Widgets | No button |

## Pings and alarms that arrive (15 Dec 2026)

Android 14 and later switch exact alarms off for new installs, so pings fell back to "roughly then" and battery saver held them for hours. Betterish now declares `USE_EXACT_ALARM` (granted with the install), asks the phone to leave it out of battery saver, and shows every cause with its fix on Today, Alarms and Pings. Sample data pauses all pings, and now says so.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| PING-Health-01 | P1 | component | Everything allowed | Open | Nothing shows |
| PING-Health-02 | P1 | component | Sample data on | Open | Says alarms and pings are paused |
| PING-Health-03 | P1 | component | Battery saver on | Tap Allow it | The phone asks to let Betterish run in the background |
| PING-Health-04 | P2 | component | Several problems | Today | Only the worst one shows |

## The road and the launcher tiles (15 Dec 2026)

The grind is a routine, so the day is drawn as a road: start gate, one stop per habit in time order, finish flag. The part already travelled is coloured. A runner or a car sits where the clock is, with a glow, and says where the day stands when tapped. A finished stop shows a flame or a check. Both choices live in Road style (store `grind` v2). Quick actions are launcher tiles: a coloured sticker each, one-tap logs first with a bolt.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Road-01 | P1 | unit | Points down the page | Build the road | One bend per gap, through every point |
| GRIND-Road-02 | P2 | unit | A bend | Heading | Straight down at a stop, leaning in the bend |
| GRIND-Road-03 | P1 | unit | A day of stops and a clock | Place the traveler | It leaves a stop as it starts and never covers a stop |
| GRIND-Road-04 | P1 | unit | The same | Where line | Names the stop and the time left, or the next stop |
| GRIND-Road-10 | P1 | component | The grind at 10:20 | Tap the traveler | A toast says where the day stands |
| GRIND-Road-11 | P1 | component | Road style | Pick Car and Check | Both are saved |

## Steps, notes and past days (15 Dec 2026)

A stop can carry a checklist and a note, both optional (store `stops` v2). Tapping its card opens the stop for today: tick it, tick steps, add or remove steps, write the note. Ticking the last step ticks the stop. Steps reset every day and their ticks are kept 90 days. Past days (`GrindPast`) shows each earlier day as a small road of dots, and opens to its stops.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Steps-01 | P1 | unit | A stop | Add and tick steps | Counted per day |
| GRIND-Steps-02 | P1 | unit | All but one step ticked | Tick the last | Reports all done |
| GRIND-Steps-03 | P2 | unit | A ticked step | Remove it | It stops counting. Notes are kept |
| GRIND-Steps-10 | P1 | component | The grind | Open a card, add a step, tick it | The stop is ticked and the card reads 1 of 1 steps |
| GRIND-Steps-11 | P2 | component | The stop sheet | Type a note | Saved, and the card says Note |
| GRIND-Past-01 | P1 | unit | Ticks on earlier days | Past days | Newest first, each with its stops and what was done |
| GRIND-Past-10 | P1 | component | The grind | Past days, then Show | The day lists Done and Missed stops |

The road also replaces the list under Next up on Today (15 Dec). Tap a stop to tick it, the card to open it, hold the card for Skip and Edit. Skipped stops sit under the road with their old row.

## The sky strip (15 Dec 2026)

The road runs down a strip of sky that follows the clock: dawn at a 6 am start, blue through the working day, sunset, then night with stars and a moon. On the phone Skia draws it and moves it: stars breathe, clouds drift, lane marks march, the travelled road glows and a light runs along it. The web draws the same scene still. A ticked stop throws a ring, and cards slide in one after another.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Sky-01 | P1 | unit | Stops with times | A height on the road | Maps to a minute of the day |
| GRIND-Sky-02 | P1 | unit | A minute of the day | Sky colour | Dark at night, blue at noon, warm at sunset |
| GRIND-Sky-03 | P2 | unit | A 6 am to 10 pm day | Scene | Sun, clouds, stars and a moon in their hours |

## The look of the stops and the sky hero (15 Dec 2026)

Each stop card carries a picture guessed from its name, on a tile in the sky colour of its own hour. Done stops draw small so the road is short and what is on now sits high. The card on now is the big one: it fills from the left as its time runs and has its own Tick it button. The grind opens with the sky as it is right now, with a sun or a moon, and the day as one segment per stop.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Look-01 | P2 | unit | A stop name | Picture | Guessed from the name, a tick when nothing fits |
| GRIND-Look-02 | P1 | unit | A sky colour | Text on it | Ink by day, cream by night |
| GRIND-Look-10 | P1 | component | A stop on now | Tap Tick it | The stop is ticked |

## Wait a minute before locking (15 Dec 2026)

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| LOCK-Wait-01 | P1 | component | App lock on | Toggle Wait a minute before locking | Locks after 1 minute away, or at once when off |

## Vocabulary reminders (15 Dec 2026)

Vocabulary reminders ring 3 times a day by default, or 1 or 4 (set in Pings, Timing). The first slot is the word itself and keeps the usual rule of only ringing while the day's words are open. The later slots (recall, use it, quick check) ring even after the words are handled, for today and the next 2 days, and are skipped inside quiet hours. With 1 a day the single drop works as before.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| VOCAB-01 | P1 | unit | Default setting, 8 am | Plan | Pings at 10:00, 2:30 pm, 7:00 pm with word and meaning |
| VOCAB-02 | P1 | unit | 4 a day | Plan | Four pings, the fourth opens the check |
| VOCAB-03 | P1 | unit | 1 a day | Plan | The old single drop and copy |
| VOCAB-04 | P1 | unit | Words handled | Plan | First slot gone, repeats stay |
| VOCAB-05 | P1 | unit | A slot in quiet hours | Plan | That slot is dropped, not moved |
| VOCAB-06 | P2 | unit | 3 a day | Plan | Repeats for 3 days, first slot for 7 |
| VOCAB-07 | P1 | unit | 3 pm | Plan | Only the 7:00 pm ping remains today |
| VOCAB-08 | P2 | unit | Two words in a day | Plan | Words rotate across the slots |
| VOCAB-09 | P2 | unit | No words | Plan | No pings |
| VOCAB-10 | P1 | component | Pings screen | Press 4 then 1 | Setting written, row line follows |
| VOCAB-11 | P3 | unit | A long meaning | Plan | Cut near 90 characters at a word end |
| VOCAB-12 | P1 | unit | A drop with no words | Plan | No error, the next day is still planned |
| VOCAB-13 | P1 | unit | 4 a day | Plan | The check opens WordCheck only for a due bank word |
| VOCAB-14 | P1 | unit | Quiet hours push the first slot late | Plan | Later slots at or before that time are dropped |
| VOCAB-15 | P2 | unit | First word handled | Plan | The first slot names the first open word |
| VOCAB-16 | P2 | component | Setting is 3 | Open Dictionary | A note replaces Drop time |

## Stop sheet, shake and swipe (15 Dec 2026)

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| GRIND-Sheet-01 | P1 | component | A stop with steps | Open its sheet | The name, the time range, a "0 of 2" pill, a Mark as done row and one card of steps show |
| GRIND-Sheet-02 | P1 | component | A stop that is not done | Tap Mark as done | The stop is ticked and the row reads "Done. Tap to undo" on mint |
| GRIND-Sheet-03 | P2 | component | A ticked step | Look at the list | Done steps sit after open ones, keep their text and have a solid mint row with no Done label |
| GRIND-Sheet-04 | P1 | component | One open step | Tick it | The stop is ticked and the toast says all steps are done |
| GRIND-Sheet-05 | P2 | component | Edit steps is on | Look at each row | Each row has a 44 point remove button |
| SHAKE-01 | P1 | component | Today with habits | Shake | The suggestion sheet opens once |
| SHAKE-02 | P1 | component | The sheet is open | Shake | Shake is off, the suggestion does not change |
| SHAKE-03 | P2 | component | The sheet is open | Tap Another | The next suggestion shows. Only Another moves on |
| SHAKE-04 | P1 | component | The sheet was just closed | Shake within 3 seconds, then after | Nothing opens within 3 seconds, it opens after |
| SHAKE-05 | P1 | component | Another screen on top of Today | Shake | Today's shake is off, and on again when Today is back |
| SHEET-Swipe-01 | P1 | component | Any sheet scrolled to the top | Drag down on the body | The sheet closes |
| SHEET-Swipe-02 | P1 | component | A sheet scrolled down, or a sideways drag | Drag | The sheet stays open and the content scrolls |

## Sip check fixes (15 Dec 2026)

The Sips screen now leads with the day's cups and caffeine against the limit, one tap tiles for the common drinks, and a Remove button on every cup in today's list. The bugs below were fixed first.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SIP-01 | P1 | unit | A large and a small latte logged often | Build the quick set | The tiles have different names, like Latte, large, so none shares a key |
| SIP-02 | P1 | unit | Only today has cups in the last 7 days | Read the week | The week has cups and the average stays empty |
| SIP-03 | P1 | component | A drink tile | Tap it twice in 0.8 s | One cup is logged, a different drink still logs |
| SIP-04 | P1 | component | The last cup cost 290 | Open Log a cup | The Paid field is empty |
| SIP-05 | P1 | unit | Quick coffee run twice | Read the second toast | It says 260 mg of caffeine today |
| SIP-06 | P1 | component | One cup today, none before | Open Sips | The week bars show, not the empty note |
| SIP-07 | P2 | unit | Cups today, one deleted | Read the last cup line | Minutes, then hours, deleted and old cups skipped |
| SIP-08 | P1 | component | A cup in today's list | Tap Remove | It is deleted and Undo brings it back |
| SIP-09 | P1 | component | A drink tile | Long press, pick Large | A large cup is logged with its mg and the toast names the size |
| SIP-10 | P2 | component | The tiles | Open Sips | Each tile shows size and mg, with a hint to hold for a size |
| SIP-11 | P1 | component | A cup 2 h ago | Open Sips | The top reads 130 of 400 mg and Last cup 2 h ago. |
| SIP-12 | P2 | component | A cup in the list | Tap the row | The cup opens to edit its time |
| SIP-13 | P0 | component | One cup exists | Save a new cup from the form | The new cup has its own id and deleting one keeps the other |
| SIP-14 | P0 | unit | A whole cup passed to add | Add | Only the spec is kept, id and mg are new |
| SIP-15 | P1 | unit | A medium Americano and black tea logged | Build the quick set | The tiles stay named Coffee and Tea |
| SIP-20 | P0 | unit | Two saved cups share an id | Open the app after the update (sips v3) | The first keeps the id, the later one gets a new id, nothing else changes |
| SIP-21 | P2 | component | Cups logged on another screen | Come back to Sips | The tiles are worked out again, and stay put while Sips is open |
