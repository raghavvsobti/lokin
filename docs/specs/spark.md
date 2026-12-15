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
| SPARK-58 | P1 | unit | The shop | Prices | Freeze 250, double day 150, bike 400, auto 600, rocket 800, star 200, heart 200 |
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
| SPARK-92 | P1 | screen | Nothing bought | Open Spark | Seven items with prices and Buy |
| SPARK-93 | P1 | screen | 1,000 Spark | Press Buy, then confirm | "Buy a streak freeze for 250 Spark?", then the toast "Streak freeze added." |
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
