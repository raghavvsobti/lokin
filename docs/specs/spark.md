# Spark (16 Dec 2026)

Spark turns streaks into a game. Points (Spark) come from what a person already does in the app, they build levels, and they can be spent in a small shop on streak freezes, a double day, road rides and done marks. Earning is derived from the person's own data over the last 365 days, never stored as events, so unticking a habit takes its Spark back and the numbers survive sync and reinstall. Days that leave the window roll into `before` once a day, so lifetime Spark never drops.

Code: `src/features/spark/` (`earn.ts` rules, `levels.ts`, `items.ts`, `store.ts` v2, `selectors.ts` stat `spark.summary`, `actions.ts` buy and roll). Screen `Spark`. Bought freezes live in the habits store (`boughtFreezes`) and reach the streak through `replay(snapshots, boughtFreezes)`.

Rules: tick 10, all steps of a stop +5, lit flame +20, water goal 5, full check-in 5, journal page 5, Zen day 10, gym day 10, logged call 5 (3 a day), memory or story 5 (2 a day each). Streak x1.1 from 7 days, x1.25 from 30, x1.5 from 100, rounded down. Comeback: the first tick after a missed day counts double. A double Spark day doubles that day. Level n needs 50 * n * (n + 1) lifetime Spark.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SPARK-01 | P1 | unit | A habit ticked | Earned | 10 each |
| SPARK-02 | P1 | unit | A stop with every step done | Earned | +5 for each such stop |
| SPARK-03 | P1 | unit | The flame lit | Earned | +20, nothing for open or rest days |
| SPARK-04 | P1 | unit | Water goal, check-in, journal page | Earned | 5 each |
| SPARK-05 | P1 | unit | A Zen day, a gym day | Earned | 10 each |
| SPARK-06 | P1 | unit | Calls logged | Earned | 5 each, 3 a day at most |
| SPARK-07 | P1 | unit | Memories and stories saved | Earned | 5 each, 2 a day at most for each kind |
| SPARK-08 | P1 | unit | Streaks of 6, 7, 29, 30, 99 and 100 days | Earned | x1 up to 6, x1.1 from 7, x1.25 from 30, x1.5 from 100, rounded down |
| SPARK-09 | P1 | unit | A day with a bonus | Earned by kind | The bonus is the Streak bonus kind and the kinds add up to the total |
| SPARK-10 | P1 | unit | Rest and frozen days, then a missed day | Streak for the bonus | Rest and frozen days keep it, a missed day ends it |
| SPARK-11 | P1 | unit | A tick the day after a missed day | Earned | The tick counts double, not after a frozen, rest or lit day |
| SPARK-12 | P1 | unit | A double Spark day | Earned | That day counts twice and no other day |
| SPARK-13 | P1 | unit | Data older than 365 days | Earned | Only the last 365 days count |
| SPARK-14 | P1 | unit | The same data | Earned twice | The same answer |
| SPARK-20 | P1 | unit | Lifetime Spark | Level | 100, 300 and 600 reach levels 1, 2 and 3 |
| SPARK-21 | P1 | unit | Every threshold to level 200 | Level | At the threshold the level, one below it the level before |
| SPARK-22 | P1 | unit | Levels | Name | Bands of 5: Spark, Ember, Flame, Blaze, Bonfire, Sun, Star, Star 2 |
| SPARK-23 | P1 | unit | Lifetime Spark | Progress | Level, name, into, need and percent |
| SPARK-30 | P1 | unit | Ticks, steps and the flame in the habits | Stats | Ticks and steps by day and the flame by day |
| SPARK-31 | P1 | unit | Drinks against the goal | Stat water.goalDays | Days at or over the goal |
| SPARK-32 | P1 | unit | Check-in answers | Stat checkin.fullDays | Days with all five answered |
| SPARK-33 | P1 | unit | Journal, Zen and gym data | Stats | Pages with words, 60 s of Zen, finished workouts |
| SPARK-34 | P1 | unit | Calls, memories and stories | Stats | Counts by the day they were saved |
| SPARK-40 | P1 | unit | A habit ticked, then unticked | Summary | Spark goes up by 30 and comes back |
| SPARK-41 | P1 | unit | Spent more than earned | Summary | The balance reads 0, lifetime is unchanged |
| SPARK-42 | P1 | unit | Two lit days | Summary week | Spark by kind |
| SPARK-43 | P1 | unit | 2,340 lifetime | Summary | Level 6, Ember |
| SPARK-50 | P1 | unit | 100 Spark | Buy a freeze | Refused with "You need 150 more Spark." and nothing taken |
| SPARK-51 | P1 | unit | A missed day and 1,000 Spark | Buy a freeze | 250 taken, the missed day is frozen, the streak holds |
| SPARK-52 | P1 | unit | Nothing to save | Buy a freeze | It waits in hand and does not expire |
| SPARK-53 | P1 | unit | 3 bought freezes in hand | Buy a fourth | Refused |
| SPARK-54 | P1 | unit | 2 earned and 3 bought | Replay | 5 in hand |
| SPARK-55 | P1 | unit | Enough Spark | Buy a double day twice | Tomorrow is set, the second is refused |
| SPARK-56 | P1 | unit | A double day today | Summary | Today counts twice |
| SPARK-57 | P1 | unit | Nothing bought | Traveler or mark | Runner, car, flame and check are open, the rest locked until bought |
| SPARK-58 | P1 | unit | The shop | Prices | Freeze 400, double day 150, bike 400, auto 600, rocket 800, star 200, heart 200 |
| SPARK-60 | P1 | unit | First open | Roll | Marks the window, moves nothing |
| SPARK-61 | P1 | unit | A day leaves the window | Roll | It moves into before and lifetime is the same |
| SPARK-62 | P1 | unit | Ten days away | Roll | Every day that left is rolled in one go |
| SPARK-63 | P1 | unit | A streak across the window edge | Roll | The rolled day keeps its streak bonus |
| SPARK-70 | P1 | unit | The store | Empty and seed | Empty has nothing, the seed has a sample purchase |
| SPARK-80 | P1 | unit | No bought freezes | Replay | The same as before, `bought` is 0 |
| SPARK-81 | P1 | unit | A freeze bought after a missed day | Replay | The day is frozen and the run holds |
| SPARK-82 | P1 | unit | A break that was followed by lit days | Replay with a freeze bought later | The break stays, only the latest missed day is saved |
| SPARK-83 | P1 | unit | A freeze bought on a given day | Replay | Counts from that day, not before |
| SPARK-84 | P1 | unit | An earned and a bought freeze | One missed day | The earned one is spent first |
| SPARK-85 | P1 | unit | Two missed days | One, then two freezes | One saves nothing, two save both |
| SPARK-86 | P1 | unit | A deleted bought freeze | Replay | It does not count |
| SPARK-87 | P1 | unit | The cap | Read | 3 bought freezes in hand |
| SPARK-90 | P1 | screen | 2,680 lifetime | Open Spark | Balance, Ember, Level 6, "120 to Ember 3" and "Lifetime 2,680" |
| SPARK-91 | P1 | screen | Two lit days | Open Spark | This week by kind and the How to earn list |
| SPARK-92 | P1 | screen | Nothing bought | Open SparkShop | Seven items with prices and Buy |
| SPARK-93 | P1 | screen | 1,000 Spark | Press Buy, then confirm | "Buy a streak freeze for 400 Spark?", then the toast "Streak freeze added." |
| SPARK-94 | P1 | screen | The confirm open | Cancel | Nothing taken |
| SPARK-95 | P1 | screen | 100 Spark | Press Buy | The toast says how much is missing, no sheet |
| SPARK-96 | P1 | screen | A bought bike and 3 freezes | Open Spark | Owned and "3 in hand" |
| SPARK-100 | P1 | screen | Nothing bought | Open Road style | Bike, Auto, Rocket, Star and Heart show a lock, pressing one says what it costs |
| SPARK-101 | P1 | screen | A bike and a heart bought | Pick them | They are chosen |
| SPARK-102 | P1 | screen | A ride that is not owned is saved | Open Road style | The runner and the flame show |
| SPARK-110 | P1 | screen | 340 Spark | Badge | "Lv 2" and 340, opens Spark |
| SPARK-111 | P1 | screen | The app open | A habit ticked | "+30" floats up and goes away |
| SPARK-112 | P1 | screen | The app open | A habit unticked | No pop |
| SPARK-113 | P1 | screen | A new level | Level up | The sheet shows once per level and names the next unlock |
| SPARK-114 | P1 | screen | Spark in hand, a phone with the app lock on | A level goes up behind the lock | No sheet and no note until the lock opens, then the sheet shows |
| SPARK-115 | P1 | screen | Login or onboarding showing | A level goes up | No sheet, and no note of the level until the person is in |
| SPARK-116 | P1 | screen | The account is syncing | A level arrives from the cloud | The level is noted, no sheet |
| SPARK-117 | P1 | screen | A "+30" floating | A second pop within 1.2 s | Both go away |
| SPARK-118 | P2 | screen | A locked ride | Read the pill | It is not disabled and its hint says "Locked. Costs 400 Spark." |
| SPARK-119 | P0 | unit | A 100 day streak | Read This week | The week is the last 7 days of the 365 day pass, streak bonus included |
| SPARK-120 | P0 | unit | A date that goes forward and then back | Read lifetime and balance | Days already rolled into before are not counted again |
| SPARK-121 | P1 | unit | The stores did not load in time | Open the app | Nothing is rolled, the next open does it |
| SPARK-122 | P0 | unit | Onboarded, nothing earned | First open | Nothing is written, the phone still reads as empty |
| SPARK-123 | P2 | unit | The badge, pop and level up | Read the summary twice | One shared result until a store or the day changes |
| SPARK-124 | P1 | unit | One store that throws | Read the summary | The rest still counts |
| SPARK-125 | P1 | unit | A bought freeze | Brief and Streak page | Both count the freeze in hand |
| SPARK-126 | P1 | unit | A drink logged 20 days after its day | Read water days | It does not earn, one made the next day does |
| SPARK-127 | P1 | unit | Calls, Zen and gym days made more than a day after their day | Read the stats | They do not earn |

## Round 3: the flame character, the mood icon, tone pings

Code: `src/features/flame/` (mood, art, `Mascot`, stat `flame.mood`), `src/features/nudges/` (tone copy `tone.ts`, extra pings `planners.ts`, `answered.ts`, `icon.ts`, stat `nudges.answeredDays`), `modules/betterish-focus` (`setIconMood`, `iconMood`), `plugins/withMoodIcons.js`, `scripts/make-icons.mjs`. The mascot has four moods: night (23:00 to 5:00) sleeps; else lit blazes, some ticked is warm; with nothing ticked a missed yesterday sleeps and after 18:00 or after the first stop ends it shivers. A rest day is warm.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| FLAME-01 | P1 | unit | A lit flame | Mood | Blazing |
| FLAME-02 | P1 | unit | Some ticked, not lit | Mood | Warm |
| FLAME-03 | P1 | unit | Nothing ticked at 18:00 | Mood | Shivering, warm at 17:59 |
| FLAME-04 | P1 | unit | Nothing ticked after the first stop ended | Mood | Shivering |
| FLAME-05 | P1 | unit | 23:00 to 5:00 | Mood | Asleep, even when lit |
| FLAME-06 | P1 | unit | Yesterday missed, nothing today | Mood | Asleep, not once something is ticked |
| FLAME-07 | P2 | unit | A rest day | Mood | Warm |
| FLAME-10 | P1 | unit | Habits and ticks | Stat flame.mood | Reads lit, warm, shivering |
| FLAME-11 | P1 | unit | A missed yesterday, morning | Stat flame.mood | Asleep |
| FLAME-12 | P1 | unit | The clock passes 23:00 | Stat flame.mood | Asleep |
| FLAME-20 | P2 | unit | The four looks | Draw | Faces differ, asleep has a z |
| FLAME-21 | P1 | screen | Any mood | Draw Mascot | Labelled "Flame, <mood>" |
| FLAME-30 | P1 | screen | A habit | Open Streak | The flame character shows |
| ICON-01 | P0 | unit | A fresh store | Read | The mood icon is off and nothing changes |
| ICON-02 | P1 | unit | On, mood changed | Next icon | That icon, counted |
| ICON-03 | P1 | unit | On, same mood | Next icon | Nothing |
| ICON-04 | P0 | unit | 1 switch today | Next icon | A second is refused, a new day starts again |
| ICON-05 | P1 | unit | Switched off after a mood icon | Next icon | The plain icon returns once, not counted |
| ICON-10 | P0 | unit | Off | Background | The phone is never touched |
| ICON-11 | P1 | unit | On and lit | Background | Sets blazing, counts it, a repeat does nothing |
| ICON-12 | P2 | unit | A stale saved pick | Background | The phone's own icon decides |
| ICON-13 | P1 | unit | 1 switch today | Background | Refused |
| ICON-14 | P2 | unit | The native call fails | Background | The count is unchanged |
| ICON-15 | P0 | unit | iPhone or web | Background | No-op |
| ICON-20 | P1 | screen | Feature on, Android | Open Settings | "Mood app icon" with its sub ("Your home screen icon shows the flame's mood. Some phones close Betterish or move the icon when it changes."), off, the switch flips and the phone is not touched |
| ICON-21 | P1 | screen | iPhone | Open Settings | No row |
| ICON-30 | P0 | unit | The app goes to the background | 5 seconds pass | The icon changes only then, not a second earlier |
| ICON-31 | P0 | unit | A picker, share sheet or permission box | The app is back within 5 seconds | The icon is not touched |
| ICON-32 | P1 | unit | Two launcher entries on, or none | Apply | The right one is set at once, not counted |
| ICON-33 | P1 | unit | Switch off, two entries on | Apply | The plain icon is set |
| ICON-34 | P0 | unit | This build | Background | The feature is off: no call, no row |
| ICON-35 | P0 | unit | The crash log workflow | Read | It runs `scripts/launcher-count.sh`, which lists the launcher activities, prints `LAUNCHER COUNT 1` and fails unless there is exactly one |
| ICON-36 | P0 | unit | The config plugin | Read | It changes nothing and `app.json` does not list it |
| ICON-37 | P1 | screen | Android, this build | Open Settings | No row |
| TONE-01 | P1 | unit | A fresh store | Read | Cheeky, three tones |
| TONE-02 | P2 | unit | A snapshot with no tone | Read | Gentle for no nudges data, Cheeky for a save without the key |
| TONE-03 | P2 | unit | Each tone | Sample | A line under 60 and 90 characters |
| TONE-10 | P1 | unit | Every line, long names | Copy | Titles under 60, bodies under 90 |
| TONE-11 | P1 | unit | Real data | Copy | Stop name, streak, days since a call and person name appear |
| TONE-12 | P0 | unit | Savage | Copy | Only when allowed, never for health, medicine, water, journal or golden hour |
| TONE-20 | P1 | unit | Default tone | Habit heads-up | Cheeky with the stop and its window |
| TONE-21 | P1 | unit | Savage, nothing ticked | Heads-up | Savage is a one-off for today, the repeat stays Cheeky |
| TONE-22 | P0 | unit | Savage, something ticked | Heads-up | No Savage line |
| TONE-23 | P0 | unit | A medicine habit | Heads-up | Never teased |
| TONE-30 | P1 | unit | Nothing ticked | Evening | A 18:00 ping naming the first open stop, gone once ticked |
| TONE-31 | P2 | unit | After 18:00, or a rest day | Evening | None |
| TONE-32 | P1 | unit | A 6 day run, not lit | Streak at risk | 20:30 with the length, gone once lit |
| TONE-33 | P2 | unit | A 1 day run | Streak at risk | None |
| TONE-40 | P1 | unit | No golden hour | Plan | No ping and no error |
| TONE-41 | P1 | unit | A golden hour at 16:00 to 18:00 | Plan | Rings at its start, "Golden hour. Everything pays double till 6 pm." |
| TONE-42 | P0 | unit | Streak, golden and evening all due | Plan | 2 a day: streak, golden, the evening one drops |
| TONE-43 | P0 | unit | Quiet hours 17:00 to 19:00 | Plan | The 18:00 ping does not ring inside them |
| TONE-44 | P0 | unit | Savage, a streak | Plan | Savage only with nothing ticked |
| TONE-45 | P2 | unit | The Spark stat | Plan | Tomorrow's golden hour rings too |
| TONE-50 | P1 | unit | A call due | Plan | Names the person and the days since |
| TONE-51 | P0 | unit | Savage | Call ping | Never: a person is not teased, it reads as Cheeky |
| TONE-52 | P1 | unit | Water | Plan | Cheeky and Savage reword from the litres, Gentle is the plain line |
| TONE-53 | P1 | unit | The journal | Plan | One line per tone |
| TONE-60 | P0 | unit | Any copy | Read | Nothing about the private log |
| TONE-70 | P1 | screen | Pings | Open | Tone with a sample line for each tone, Cheeky first |
| TONE-80 | P1 | unit | A name of any length | Copy | A shorter template is used, nothing is cut and no line ends in an ellipsis |
| TONE-81 | P0 | unit | Savage, any person, any day | Call ping | The Cheeky line |
| ANS-01 | P1 | unit | Pings opened | Answered | Within 30 minutes counts |
| ANS-02 | P2 | unit | Medicine, wishes, removed items | Answered | Do not count |
| ANS-04 | P2 | unit | One ping twice in a day | Answered | Counts once |
| ANS-05 | P1 | unit | The Inbox | Stat nudges.answeredDays | `{ day, n }` for each day |
| ANS-06 | P2 | unit | 450 answers | Keep | The latest 400 |

The icon switch is OFF in this build (`moodIcon.enabled` in `src/features/nudges/icon.ts`). `.MainActivity` stays the one launcher entry, exactly as `expo prebuild` writes it: the plugin `plugins/withMoodIcons.js` is a no-op and is not listed in `app.json`. Why: moving MAIN and LAUNCHER onto aliases drops the home screen icon on upgrade for launchers that pinned `app.lokin/.MainActivity`, and static shortcuts, widget taps and notification taps name `MainActivity`, so they would break whenever a mood alias is the switched one. The rules are kept and tested for the day it can be done safely: the icon changes at most once a day, only when the mood changed, only after Betterish stayed in the background for 5 seconds or at the next cold start, never on web or iPhone, and a state with more than one launcher entry (or none) is repaired. The flame's mood shows in the app (the Today chip and Streak). The crash log workflow checks that exactly one launcher activity is installed.

## Round 2 and 4: earning, road, shop and hooks

| ID | Pri | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SPARK-130 | P1 | unit | A tick within 10 min of the habit time, same day | Earned | +15 on time, with a confetti burst |
| SPARK-140 | P1 | unit | Three on-time ticks in a row | Earned | Blue flame, +10 once a day |
| SPARK-150 | P1 | unit | People added, first birthday or phone, talking points | Earned | +20, +10, +5, each capped at 5 a day, sample data pays nothing |
| SPARK-160 | P1 | unit | The road, golden hour, jar, shop and hooks | Computed | Towns, postcards, 2% jar (max 50), golden double pay, weekly hooks |
| SPARK-170 | P1 | unit | Seasons table 2026 to 2028 | Day lookup | Live seasons open 7 days early |
| SPARK-174 | P2 | unit | First run | Seeded | Level 7 to 9, a running bet, a New Year quest underway |
| SPARK-190 | P1 | unit | The five paid themes | Contrast check | Readable text on each |
| SPARK-191 | P1 | unit | A paid theme id | themeOf | Resolves after the free themes |

Tests in `src/features/spark/__tests__/round2.test.ts`, `round4.test.ts` and `hooks.test.ts` carry the ids SPARK-130 to SPARK-174.

## Review fixes

| ID | Pri | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SPARK-200 | P0 | screen | A theme bought in the shop | Wear it there | The whole app wears it. One id form, `theme:chai`, in the shop, the picker and the look store |
| SPARK-201 | P0 | screen | A paid theme worn but not owned, or owned and worn | Render | Only an owned theme shows, else the free one. The bare name of older saves reads too |
| SPARK-202 | P1 | screen | A paid theme on | Open Settings | The Theme row names it |
| SPARK-203 | P0 | unit | Two phones give the same reward | Merge | One record: a reward's id is its ref. Older random ids count once per ref |
| SPARK-204 | P0 | unit | Two phones buy different looks | Merge | Both are owned: owned is worked out from purchases, mystery box looks and spin looks, plus what older saves stored |
| SPARK-205 | P0 | unit | 5 shards turned into a freeze, on two phones | Merge | Freeze records of kind `shard` add up, and `shardsUsed` is no longer written |
| SPARK-206 | P0 | unit | A tick on time, then the habit time changed | Earned | The bonus stays. A late tick cannot be made on time by changing the time |
| SPARK-207 | P0 | unit | A tick on time, then the zone changes | Earned | The stored minute and flag do not move |
| SPARK-208 | P0 | unit | A tick from before the flag, or boss day after habits changed | Earned | No on-time bonus for old ticks. A closed boss day reads its snapshot |
| SPARK-209 | P0 | unit | Yesterday missed, a freeze bought today | Replay | Yesterday stays missed. A freeze guards days from its purchase day on |
| SPARK-210 | P0 | unit | Yesterday missed, a repair bought today or on the day | Replay | Yesterday is saved |
| SPARK-211 | P0 | unit | A break three days old | Buy anything today | Nothing brings it back. A repair saves one day only |
| SPARK-213 | P0 | screen | Clean days earned | Open Spark | A row "Clean days". The word Private is not on the screen |
| SPARK-214 | P1 | unit | A birthday or phone filled in, then edited | Earned | Paid once on the day first filled (`filledAt`). People from older saves are not owed it |
| SPARK-215 | P2 | screen | Three habits ticked within a second | Rewards check | Once at once, once more after 2 seconds, and not on other changes |
| SPARK-216 | P1 | unit | Zen under Do Not Disturb | Earned | Only a session of 5 minutes or more under it pays |
| SPARK-217 | P1 | unit | A bet placed on two phones in a week | Merge | One bet and one stake |
| SPARK-218 | P1 | unit | A spin, boss or jar ref for a day that has not come | Claim | Refused |
| SPARK-219 | P2 | unit | `madeNear` | Import | It lives in `@/lib/time` |

Tests in `src/features/spark/__tests__/review.test.ts` and `test/screens/SparkReview.test.tsx`. A bought freeze reads "Saves a day you miss from the day you buy it. It never expires."; the repair line is unchanged.
