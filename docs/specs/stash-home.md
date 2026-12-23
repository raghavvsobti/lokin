# Stash: gadgets, refills, adulting and car

## Summary

This group covers what you own and what you keep topping up: Tech flex (gadgets), Refill radar (supplies), Adulting (home chores, warranties) and Car check. Eleven screens, four stores (`gadgets`, `supplies`, `home`, `car`), all built to match the artboards and all local only.

The logic is better than most of the app. Refill pace, car due-by-km-or-date and chore due dates are real code (`src/features/supplies/store.ts:36-49`, `src/features/car/store.ts:108-141`). The shell around it is a demo. Every store ships a stranger's stuff (Swift at 42,180 km, a 84,990 laptop), money is hard-coded to rupees with Indian digit grouping, distance is km only, the "link to the shopping list" is copy with no code behind it, and three screens open the wrong thing.

Each section below lists what a first-time user would find silly, then each screen with requirements and tests, then the contracts with other groups and a phase plan.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Test prefix is `STASH` (D2).
- M1 money and U1 units are implemented once in `src/lib/format.ts` by the lead (F4). `Money` is `{ minor, currency }` (D9). Currency and distance defaults come from `localePrefs()` (F2).
- F1 files is the shared `src/lib/media.ts` (F8).
- Kinds `refill`, `gadget`, `car` and `home` ship in P1 (D12). Requests carry `to` and `params` and the engine routes taps.
- Selector names map to F5.1 ids (`supplies.low`, `car.partsDue`, `gadgets.warrantiesEnding`).

## Absurd or funny today

Format: what the user sees. Problem. Fix. Phase.

1. **A stranger's gadgets, groceries and car on day one.** A new user opens Tech flex and sees a laptop from "Croma, Bandra" at 84,990, a phone from "Apple store, BKC", and Refill radar with Kesar and Sindoor "bought at Pooja store, Karama". Car check says "Swift. 42,180 km" with a Maruti service history. Sources: `src/features/gadgets/store.ts:35-54`, `src/features/supplies/store.ts:79-96`, `src/features/car/store.ts:47-60,65-67`, `src/features/home/store.ts:46-58`. Problem: the data is the artboard sample and every store seeds it into real state. Fix: each store starts empty, seed moves to `seed()` behind the demo switch (REVIEW S1). Phase P1.
2. **Backdated history that never happened.** Seed dates are shifted to today by `seedDay` (`src/features/home/dates.ts:51-57`), so a fresh install claims you bought the laptop "Mar 2025" and last changed oil "12 Jun". The odometer does not shift, so the story drifts (km stays 42,180 while dates move a year). Fix: demo data only, and demo seed sets its own odometer relative to its dates. Phase P1.
3. **Rupees for everyone.** `rupees()` hard-codes the symbol and Indian grouping (`src/features/home/dates.ts:108-118`). Inputs hard-code `₹` in `GadgetAdd.tsx:67` and `SupplyAdd.tsx:66`. A user in Texas sees "₹69,900". `group()` also formats kilometres (`car/store.ts:122,138,149`, `CarCheck.tsx:47`), so a car with 123,456 km shows "1,23,456 km". 34 call sites in `src` use `rupees(` or `group(`. Fix: one money type with a currency code per record and `Intl.NumberFormat` (see Shared decisions M1). Phase P1.
4. **Kilometres only.** Intervals in `SPEC` (`car/store.ts:11-19`) are km, every label says "km", the odometer sheet suffix is "km" (`CarCheck.tsx:66`). A UK or US driver has no way to enter miles. Fix: per-vehicle unit, intervals per unit (Shared decisions U1). Phase P1.
5. **You cannot type a price with decimals.** Typing "12.50" into Paid reformats on every key stroke through `₹${group(price)}` and `num()` (`GadgetAdd.tsx:67`, `SupplyAdd.tsx:66`, `home/dates.ts:113-121`). The dot is dropped and the value rounds. In a comma-decimal locale "1.299,50" parses as 1.2995. Fix: parse by locale, keep minor units, format on blur. Phase P1.
6. **A price you did not know shows as zero.** `price: 0` is the default (`GadgetAdd.tsx:26`) and displays "₹0" (`GadgetItem.tsx:67`) or "Bought 3 Dec. ₹0" (`supplies/store.ts:60`). A gift looks like a scam. Fix: price is optional, absent shows nothing or "Not set". Phase P1.
7. **A reminder opens the wrong item.** Notification and inbox targets are `'SupplyItem'` with no id (`supplies/store.ts:126,137`, `GadgetItem.tsx:44`), and the tap handler calls `go(to)` with no params (`src/app/_layout.tsx:42-43`). `useSupply(undefined)` then returns the lowest-level item (`supplies/store.ts:140-142`). "Kesar is low" opens Toor dal. `useGadget` falls back to the first gadget (`gadgets/store.ts:67-69`), so a deleted or unknown id shows an unrelated gadget and the "This gadget is gone" branch (`GadgetItem.tsx:23`) is unreachable unless the list is empty. Fix: carry `id` in notification data, show "gone" state when the id is missing. Phase P1.
8. **"It lands in Reminders and your shopping list" is false.** The Note on Refill radar promises both (`Supplies.tsx:60`, SCOPE.md line 79). `remind()` writes an Inbox row and a daily notification and nothing else (`supplies/store.ts:114-129`). No file in `src/features/supplies` imports `src/features/lists`. "Add to list" on SupplyItem only navigates to Lists and adds nothing (`SupplyItem.tsx:43`). Fix: real link (Shared decisions S1). Phase P1.
9. **A daily nag that says the same thing forever.** Remind schedules a repeating 6 pm daily notification until the next buy (`supplies/store.ts:127`) with a body frozen at tap time ("About 4 days left") that is wrong on day two. When the item has run out the body reads "Ran out left." (`supplies/store.ts:53,124`). Fix: one ping with a snooze cap, body computed when it fires or kept generic. Phase P1.
10. **"Reminder set" with no reminder.** `reminder: true` is written before scheduling (`supplies/store.ts:125`). `scheduleDaily` returns null on web or when the Refill ping is off (`src/lib/notify.ts:43-44`), and nothing asks for notification permission here. The Inbox also receives a row stamped "now" for a ping that has not fired (`supplies/store.ts:126`). Fix: only show "Reminder set" when an id exists, explain when blocked, do not write an Inbox row until delivery. Phase P1.
11. **There is no "I bought it" button.** The core loop of Refill radar (buy again, log it) is Edit, change the date, change the price, Save (`SupplyAdd.tsx:34-55`). Buying twice on one day overwrites the first buy (`SupplyAdd.tsx:43`). Changing the date adds a second purchase instead of fixing the typo (`SupplyAdd.tsx:40-41`), and `logBuy` overwrites the "Lasts about" value the user just set (`supplies/store.ts:110`). Fix: "Bought it" action on SupplyItem and in the shopping list, purchases are records you can edit and delete. Phase P1.
12. **Pace maths guesses, and one tap breaks it.** Learned pace is the plain mean of gaps and ignores size (`supplies/store.ts:45-49`). Buying 5 kg then 1 kg looks like a slow month. `lastsDays` of 0 divides by zero in `level()` (`supplies/store.ts:40`). "Lasts about" cycles a fixed list and any value outside it (learned 25.5 or 112) jumps back to 7 days (`SupplyAdd.tsx:14,68`, `form.tsx:101-105`). Fix: median gap with a floor, validate, real picker. Phase P1, tests P4.
13. **Fake precision.** "35% left" and "About 10 days at your pace" appear for an item with one purchase and a default 90 day guess (`SupplyAdd.tsx:29`, `SupplyItem.tsx:36-40`). Fix: show an estimate label until two purchases exist, round to 5% steps. Phase P1.
14. **Grocery trips are a painting.** "Last: Lulu, 6 Dec. 18 items ₹2,340" comes from a seeded `trips` array that nothing writes (`supplies/store.ts:96`, `Supplies.tsx:57-59`). Tapping it opens the shopping list, which knows nothing about it. Fix: derive from logged purchases, hide when none. Phase P1.
15. **Two screens disagree on "low".** The Refill radar header counts low items in the open tab only (`Supplies.tsx:43-44,48`). Stash counts across all tabs (`stash.tsx:23,43`). The seeded Inbox row is about "Davidoff Cool Water", which is not in supplies (`src/lib/inbox.ts:30`). Fix: both read `lowSupplies` from the stats layer. Phase P1.
16. **"Other" means Groceries.** The Kind pills are Perfume, Deo, Pooja, Other (`supplies/store.ts:9`) and "Other" files the item under Groceries (`supplies/store.ts:11`, `SupplyAdd.tsx:16`). Editing the kind silently moves the item to another tab. Default kind is Pooja when opened from nowhere (`SupplyAdd.tsx:25`). Fix: tab and kind are one choice, label it. Phase P1.
17. **A new item starts full and paid for.** Adding "Milk" logs a purchase dated today for ₹0 (`SupplyAdd.tsx:26-28,37,49`). Something you are about to buy shows 100% left. Fix: "Bought on" optional with "Not sure" and "Out of it". Phase P1.
18. **"Service log" opens the wrong screen.** On a gadget, Service log says "0 visits" and opens Adulting (`GadgetItem.tsx:77`). Nothing writes `services` (`gadgets/store.ts:25`). Fix: build a service log or remove the row until it exists. Phase P1.
19. **"Scanned, 1 page" for a file you picked.** Bill copy says "Scanned" (`GadgetItem.tsx:74`) and the button says "Scan bill" (`GadgetAdd.tsx:59`), but it opens the document picker (`home/device.ts:20-25`). The row links to Vault where the bill is not saved. Seed bills have `uri: ''` (`gadgets/store.ts:38`) so there is nothing to open. The picker copies into the cache directory (`copyToCacheDirectory: true`, `device.ts:21`), which Android can clear, so bills silently vanish. Fix: honest copy, copy into app storage, real scan in P3. Phase P1 and P3.
20. **Warranty defaults and wrong-day alerts.** A new gadget gets a warranty of exactly one year and the reminder on without asking (`GadgetAdd.tsx:29,47`). The picker is month-only but a full day is stored from whichever day the stepper had (`GadgetAdd.tsx:74`), so "Mar 2026" pings on an invisible day. A warranty that already ended fires "ends soon" 60 seconds later because past dates fall back to now plus a minute (`home/device.ts:52`). You cannot clear a warranty once set (`GadgetAdd.tsx:70`). Fix: warranty optional, full date picker, never schedule in the past. Phase P1.
21. **"Warranty" is a hidden switch.** Tapping the Warranty row toggles the reminder with no confirm and no switch look (`GadgetItem.tsx:38-47,76`). Expired warranties show the date as if fine and vanish from Heads up (`Gadgets.tsx:23-26`). Fix: explicit toggle row, "Expired" state. Phase P1.
22. **Heads up shouts at every gadget.** Every gadget without a bill gets "has no bill. Add it while you still can" (`Gadgets.tsx:29-31`) including gifts and old kit. Rows are in insertion order, not urgency. Fix: only gadgets bought in the last 12 months with a warranty, dismissible, sorted by date. Phase P1.
23. **No delete, no empty state.** `remove` exists in the gadgets and home stores (`gadgets/store.ts:64`, `home/store.ts:73-76`) and no screen calls it. Tech flex with zero gadgets renders an empty grid (`Gadgets.tsx:36-45`). Supply purchases, car visits and warranties have no remove at all. Fix: swipe or menu delete with undo, empty states. Phase P1.
24. **You cannot finish a chore.** On Adulting, tapping a chore opens Edit (`Home.tsx:33`). The only way a chore is marked done is logging a full service in Car (`CarLogAdd.tsx:60`), which finds the chore by the string "Car service" (`home/store.ts:70`). The PUC row finds its chore by the string "Car PUC" (`CarCheck.tsx:37`). Rename a chore and the link dies silently. Fix: a Done action and id links. Phase P1.
25. **Chore dates read oddly.** "18 days" under a month, then just the month name ("March") for up to 330 days with no year (`home/store.ts:29-35`, `dates.ts:89-92`). Overdue never says how long. Warranties show "Until 2028" (`Home.tsx:38`). Fix: one date phrase helper, "3 days overdue". Phase P1.
26. **Adulting form oddities.** "Bill or warranty" says "From vault", navigates to Vault and also opens the file picker (`HomeAdd.tsx:50`), and the file never reaches the vault. Repeats cycles 1, 2, 3, 4, 6, 12 months only (`HomeAdd.tsx:13,46`), so every two years is impossible. The note shown on Home has no input (`Home.tsx:33`, `HomeAdd.tsx:33`). "Gadget" chores link to no gadget. Fix: real picker for repeat, note field, link to gadget. Phase P1.
27. **Editing a chore buzzes you a minute later.** `ping()` schedules due day minus `remindDays` at 9 am and falls back to "in one minute" when that day is past (`home/store.ts:52-54`, `device.ts:52`). Each save re-fires it (`home/store.ts:61-66`). Fix: never schedule past times, show "Due now" instead. Phase P1.
28. **One car, named Swift.** `model: 'Swift'`, `odo: 42180` are state defaults (`car/store.ts:65-66`) with no way to rename. One vehicle only, no bike. "Oil grade 5W-30" is shown on every user's Engine oil screen as a fact about their car (`car/store.ts:12`, `CarPart.tsx:78`). Fix: vehicle record, remove invented facts. Phase P1.
29. **Service intervals are the same for every car.** 6,000 km or 6 months for oil, 40,000 km for tyres and so on (`car/store.ts:11-19`). Not editable, no EV or bike. Fix: per-vehicle intervals seeded from sensible defaults, editable. Phase P1.
30. **The odometer has no date and the pace is made up.** `setOdo` stores a number only (`car/store.ts:69`) and accepts a lower value than before (`NumberSheet`, `form.tsx:85-99`). Pace is (odo minus oldest visit km) over days since that visit, so if you never update km the pace shrinks every day and due dates slide later. Under 30 days of history it silently uses 40 km per day (`car/store.ts:99-104`). Fix: dated odometer readings, pace from the last two readings. Phase P1.
31. **Car reminders go stale.** `toggleRemind` computes one date from today's state (`car/store.ts:72-84`). Logging the job or updating km never cancels or reschedules it (`car/store.ts:70`), and `reminders[part]` stays true so the button says "Reminder set" for a ping about the old due date. The ping is date-only, so a km-limited part never pings by km. Fix: recompute after every log and odometer update. Phase P1.
32. **Invented prices.** Log car work pre-fills "Paid" with last time's prices (`CarLogAdd.tsx:33-35`), then splits the total across jobs weighted by old prices (`CarLogAdd.tsx:51-55`). Save commits numbers the user never typed, and CarPart shows "₹2,450" for oil as fact (`CarPart.tsx:74`). Fix: suggest in placeholder only, store a total per visit and per-job prices only when typed. Phase P1.
33. **Log car work gaps.** Picking Engine oil silently adds Oil filter (`CarLogAdd.tsx:14,22-24`). A Full service does not reset oil or filter. Save with nothing picked does nothing and says nothing (`CarLogAdd.tsx:50`). No check that km is below the previous visit or the date is in the future. "Edit" on a part opens a blank new log, not an edit (`CarPart.tsx:59`), and a visit can never be edited or deleted. Fix: validation messages, edit and delete visit. Phase P1.
34. **"All caught up" when nothing is logged.** The hero title says "All caught up" and the line under says "Log your first job" (`CarCheck.tsx:50-51`). Service history falls back to `visits[0]` and prints "Last: wipers" with that visit's total (`CarCheck.tsx:43,63`). "PUC and insurance. In your vault" never checks the vault (`CarCheck.tsx:64`), and the trail only shows when a "Car PUC" chore exists. Fix: honest empty copy, read the vault. Phase P1.
35. **English dates in every locale.** Month names and "28 Nov" order are hard-coded (`home/dates.ts:6,59-94`). A US user reads day-month. Fix: `Intl.DateTimeFormat` with the device locale (Shared decisions L1). Phase P1.
36. **Four helper copies and one ping kind.** `src/features/home/dates.ts`, `src/features/stash/dates.ts` and `src/features/glow/dates.ts:77` each define date or rupee helpers. Warranty, car and chore pings all use the `refill` kind (`home/device.ts:48`, `car/store.ts:82`, `home/store.ts:53`, `GadgetItem.tsx:44`), so switching Refill off silences warranties and MOT. Fix: shared `src/lib` helpers and ping kinds `gadgets`, `car`, `home`. Phase P4.
37. **Small touch targets.** `InputTrail` is 34 high (`form.tsx:17`). The Remind pill is 40 high (`Supplies.tsx:27`). CLAUDE.md asks for 44. Fix: raise to 44. Phase P4.
38. **Stash numbers are not the numbers.** "Adulting 4" counts chores plus warranties, not things due (`stash.tsx:24,47`). "Tech flex 4" is a raw count. "Handle this" shows vault documents and trips and ignores low supplies, due car parts, due chores and warranties ending (`stash.tsx:27-33`). Fix: stats layer selectors (Cross-feature contracts). Phase P1.
39. **Destructive taps with no confirm or undo.** Tapping "Reminder set" turns it off silently (`supplies/store.ts:117-121`). Cancel on every form drops edits with no warning. Removing is impossible so the opposite problem: no way to fix mistakes. Fix: undo snackbar for removals and toggles, discard prompt on dirty forms. Phase P1.
40. **A duplicate photo is the second photo.** GadgetItem draws the type art in the small tile when there is no second photo (`GadgetItem.tsx:58`), which looks like the user added two photos. "+N photos" is computed but photos cannot be removed or reordered (`GadgetItem.tsx:25,61`). Fix: empty tile with "Add photo", photo viewer with delete. Phase P1.

## Screens

### Gadgets (`src/app/Gadgets.tsx`)

- Purpose: Tech flex home, a grid of every gadget with a "Heads up" list for warranties and missing bills.
- Works today:
  - Reads gadgets live from the store and navigates with an id (`Gadgets.tsx:18,38`).
  - Warranty heads-up within 120 days (`Gadgets.tsx:14,22-27`).
  - Singular and plural in the header (`Gadgets.tsx:35`).
  - Photo or type drawing tile (`src/features/gadgets/art.tsx:31-37`).
- Fake or broken today:
  - Seed of four gadgets in every install (`gadgets/store.ts:35-57`). Artboard says "6 gadgets" but seed has four, so the artboard count is not even the seed.
  - No empty state, blank grid at zero (`Gadgets.tsx:36-45`).
  - "has no bill" flags every gadget (`Gadgets.tsx:29-31`). Rows unsorted.
  - Expired warranties drop out of Heads up (`Gadgets.tsx:24`).
  - No delete, no search, no total value.
- Spec for real behaviour:
  1. First run shows the empty state: title "Nothing here yet", line "Add your gadgets and their bills. Warranty ends, you get a nudge.", button "Add a gadget" opening GadgetAdd. The header sub reads "No gadgets yet".
  2. The header count reads `gadgetCount` from the stats layer, singular and plural via one helper.
  3. Grid sorts newest bought first. Long names wrap to three lines then the tile grows, no truncation.
  4. Heads up includes warranties ending in the next 90 days and warranties ended in the last 30 days ("Ended 12 days ago"), sorted by date ascending, soonest first.
  5. "Has no bill" rows only for gadgets bought in the last 365 days that have no bill and no dismissal. Each row has a dismiss action "Not needed" that sets `billDismissed`. Copy becomes "No bill for Phone yet" with sub "Keep it for returns and claims".
  6. Long press on a tile opens a menu: Edit, Delete. Delete asks "Delete Phone? Its photos and bill go too" with Delete and Cancel, then shows an undo snackbar for 6 seconds. Soft delete sets `deletedAt`, hard purge after 30 days (P4).
  7. Total value line under the grid: "Total paid" sum for gadgets in the user's currency, hidden when none have a price. Mixed currencies list each total.
  8. Add button label "Add gadget" stays (artboard). Tiles are 44 or larger touch targets with `accessibilityLabel` "Laptop, got it March 2025".
  9. Loading: the store is hydrated before render by `Gate`, so no spinner. If hydration failed show "Could not load your gadgets. Retry" (P4).
  10. Offline: fully local. Photos and bills live in app storage, not cache (Shared decisions F1).
  11. Edge: 200 gadgets use `FlatList` with 2 columns (P4). Deleted gadget ids in a stale notification open an "Item is gone" state (see GadgetItem).
  12. Locale: dates and money use shared formatters.
- Data model: reads `Gadget` (defined under GadgetAdd).
- Dependencies: `src/features/gadgets/store.ts`, shared stats `gadgetCount`, `warrantiesEnding`, `gadgetsMissingBill`, `src/lib/format.ts` (new).
- Acceptance tests (e2e Playwright on web unless noted):

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-Gadgets-01 | P1 | component | Empty gadgets store | Gadgets renders | Shows "Nothing here yet", the exact line and "Add a gadget" (R1) |
| STASH-Gadgets-02 | P1 | e2e (Playwright) | Fresh install, demo off | Open Stash then Tech flex then tap "Add a gadget" | GadgetAdd opens, no seeded gadget visible (R1) |
| STASH-Gadgets-03 | P1 | unit | 0, 1, 2 gadgets | Header sub is computed | "No gadgets yet", "1 gadget", "2 gadgets" (R2) |
| STASH-Gadgets-04 | P1 | component | Gadgets bought in Jan, Mar, Feb | Grid renders | Order Mar, Feb, Jan (R3) |
| STASH-Gadgets-05 | P1 | component | Gadget name of 120 characters | Grid renders | Full name visible, wraps, no ellipsis (R3) |
| STASH-Gadgets-06 | P1 | unit | Warranties ending in 10, 85, 100 days and ended 12 and 40 days ago | `headsUp(gadgets, today)` | Returns 10, 85 and the 12-days-ago one, in that order, excludes 100 and 40 (R4) |
| STASH-Gadgets-07 | P1 | unit | Gadget bought 400 days ago with no bill | `headsUp` | No missing-bill row (R5) |
| STASH-Gadgets-08 | P1 | component | Gadget bought 20 days ago, no bill | Tap "Not needed" | Row disappears, `billDismissed` true, survives reload (R5) |
| STASH-Gadgets-09 | P1 | component | Two gadgets | Long press then Delete then confirm | Removed from grid, snackbar "Phone deleted. Undo" visible (R6) |
| STASH-Gadgets-10 | P1 | component | Deleted gadget with undo pressed within 6 s | Tap Undo | Gadget returns with same id and `deletedAt` null (R6) |
| STASH-Gadgets-11 | P1 | unit | Prices 1000 INR, 500 INR, 20 USD | `totals(gadgets)` | Two totals, never summed across currencies (R7) |
| STASH-Gadgets-12 | P1 | component | Any gadget tile | Read accessibility tree | Label "Laptop, got it March 2025", role link, height at least 44 (R8) |
| STASH-Gadgets-13 | P1 | unit | Locale en-US and en-GB | `formatDay('2025-03-12')` | "Mar 12, 2025" and "12 Mar 2025" (R12) |
| STASH-Gadgets-14 | P4 | component | 200 gadgets | Render | Uses a virtualised list, first paint under 500 ms in the perf harness (R11) |

### GadgetItem (`src/app/GadgetItem.tsx`)

- Purpose: one gadget with photos, purchase facts, bill, warranty and service log.
- Works today:
  - Photo add via image library (`GadgetItem.tsx:26-29`).
  - Serial hidden until unlock (`GadgetItem.tsx:34-37,70`), passes on web and phones with no lock (`device.ts:36-42`).
  - Warranty reminder schedule and cancel (`GadgetItem.tsx:38-47`).
  - Missing fields route to Edit (`GadgetItem.tsx:68-70`).
- Fake or broken today:
  - Unknown id shows the first gadget (`gadgets/store.ts:67-69`), "gone" state unreachable (`GadgetItem.tsx:23`).
  - "Scanned, N pages" copy for a picked file (`GadgetItem.tsx:74`), links to Vault where nothing exists.
  - "Service log, 0 visits" opens Adulting (`GadgetItem.tsx:77`), nothing writes `services`.
  - Warranty row toggles silently (`GadgetItem.tsx:76`).
  - Second tile fakes a second photo (`GadgetItem.tsx:58`). No photo delete.
  - "Paid ₹0" for unknown price (`GadgetItem.tsx:67`).
  - Reminder uses `refill` ping kind (`GadgetItem.tsx:44`), no id passed in `to`.
- Spec for real behaviour:
  1. Route param `id` must match a non-deleted gadget. Otherwise render "This gadget is gone." with a "Back to Tech flex" button. Never fall back to another gadget.
  2. "Paid" shows the formatted `Money` or the row shows "Add" when absent. Currency symbol comes from the record's currency.
  3. Photos: first tile is photo 1, second tile is photo 2 or an empty tile reading "Add photo". Tap a photo opens a full-screen viewer with Delete and a swipe between photos. "+N photos" counts photos beyond two. Stored in app storage (F1).
  4. Bill row: when a bill file exists the row reads "Bill" with sub "PDF, 2 pages" or "Photo" taken from the real file, and tapping opens the file with the system viewer (`expo-sharing` or `Linking`, P3 for in-app). When absent: sub "Not added yet", trail "Add". Never says "Scanned" until P3 scan exists.
  5. Warranty row becomes two rows: "Warranty" with trail "Until 12 March 2027" (or "Expired 3 weeks ago" in the danger colour, "Add" when none) opening the edit sheet, and "Remind me a month before" with a real switch. Turning the switch on with a date already inside the month schedules nothing and says "Warranty ends in 9 days. Too late for a month before, we'll ping you tomorrow at 9 am." Switch on is disabled when no warranty date.
  6. Service log lists services (date, what, price). Row "Service log" trail "N visits" opens a sheet, with "Add service" (date picker, what, price). In P1 it is built on `GadgetService` records. If not built by the P1 cut, hide the row.
  7. Delete lives in a header menu (Edit, Delete) with confirm "Delete Laptop? Its photos and bill go too." and undo. Cancels the warranty ping.
  8. Notifications: warranty ping carries `{ to: 'GadgetItem', params: { id } }`, kind `gadget` from P1 (D12). Never schedule a time in the past. Cancel on delete, on date change, and when the switch goes off.
  9. Serial number: still behind `unlock`. When the phone has no lock, show it after a plain tap and say nothing about security. Serial is selectable and copyable (long press "Copy").
  10. Accessibility: tiles labelled "Photo 1 of 3", rows have `accessibilityHint` "Opens bill", every control at least 44 high. Reading order: header, photos, facts, bill and warranty.
  11. Edge: gadget with no name uses its type. Long model and store wrap. Bill picked from cloud storage that is offline shows "Could not open the bill. Try again when you are online".
  12. Time zones: warranty date is a calendar day, stays the same day when the phone changes zone. The 9 am ping is rescheduled on app resume if the zone changed.
- Data model: see `Gadget`, `GadgetService`, `Attachment` under GadgetAdd.
- Dependencies: `expo-image-picker` (photos), `expo-document-picker` (bill), `expo-file-system` (durable copy), `expo-sharing` (open bill), `expo-local-authentication` (serial), `expo-notifications`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-GadgetItem-01 | P1 | component | Store holds gadgets A and B, route id "zzz" | Render | "This gadget is gone." and a back button, neither A nor B shown (R1) |
| STASH-GadgetItem-30 | P1 | component | No route id | Render | Blank screen, no "gone" error (the layout redirects to Tech flex) |
| STASH-GadgetItem-02 | P1 | component | Gadget with `price` undefined | Render | Paid row trail is "Add", no "₹0" (R2) |
| STASH-GadgetItem-03 | P1 | component | Gadget with USD 129.99 and locale en-IN | Render | Paid shows "$129.99" (R2) |
| STASH-GadgetItem-04 | P1 | component | Gadget with one photo | Render | Second tile reads "Add photo", not type art (R3) |
| STASH-GadgetItem-05 | P1 | component | Three photos | Open viewer, tap Delete, confirm | Two photos remain, file removed from storage (R3) |
| STASH-GadgetItem-06 | P1 | component | Gadget with a bill | Render | Sub does not contain "Scanned" (R4) |
| STASH-GadgetItem-07 | P1 | component | Warranty ended 3 weeks ago | Render | Trail reads "Expired 3 weeks ago" in danger colour, switch disabled with hint (R5) |
| STASH-GadgetItem-08 | P1 | unit | Warranty ends in 9 days | Switch on | No scheduled time in the past, one ping at next 9 am, toast text matches (R5, R8) |
| STASH-GadgetItem-09 | P1 | component | No warranty date | Render | Remind switch disabled (R5) |
| STASH-GadgetItem-10 | P1 | component | Gadget with 0 services | Tap Service log then Add service, save | Row reads "1 visit" and the sheet lists it (R6) |
| STASH-GadgetItem-11 | P1 | e2e (Playwright) | Add gadget, open it | Open menu then Delete then confirm | Lands on Tech flex, gadget gone, Undo snackbar visible (R7) |
| STASH-GadgetItem-12 | P1 | unit | Delete gadget with `remindId` | Delete | `cancel(remindId)` called once (R7, R8) |
| STASH-GadgetItem-13 | P1 | e2e (Maestro) | Warranty ping scheduled for gadget B while A is open | Tap notification | GadgetItem for B opens, not A (R8) |
| STASH-GadgetItem-14 | P1 | unit | Ping kind `refill` off | Switch on | Returns null, UI explains "Refill pings are off in Settings" (R8) |
| STASH-GadgetItem-15 | P1 | component | Phone with no lock set | Tap Serial number | Serial shows, no auth call (R9) |
| STASH-GadgetItem-16 | P1 | e2e (Maestro) | Phone with lock | Tap Serial number | Prompt appears, cancel keeps it hidden (R9) |
| STASH-GadgetItem-17 | P1 | component | Screen reader on | Walk the tree | Order matches R10, every target at least 44 (R10) |
| STASH-GadgetItem-18 | P1 | unit | Warranty 2027-03-12, zone changes from Asia/Kolkata to America/New_York | `nextPingDate` | Still 2027-02-12 at 9:00 local (R12) |
| STASH-GadgetItem-19 | P1 | unit | Gadget with empty name and type Watch | Title | "Watch" (R11) |

### GadgetAdd (`src/app/GadgetAdd.tsx`)

- Purpose: create or edit a gadget.
- Works today:
  - One screen for create and edit (`GadgetAdd.tsx:17-19`).
  - Photo and bill pick (`GadgetAdd.tsx:58-59`).
  - Reschedules the warranty ping when the date changes (`GadgetAdd.tsx:37-41`).
  - Success haptic and navigation to the new gadget (`GadgetAdd.tsx:42-49`).
- Fake or broken today:
  - Warranty defaults to today plus a year and its ping is on by default (`GadgetAdd.tsx:29,47`).
  - Month-only warranty picker stores a day (`GadgetAdd.tsx:74`). Cannot clear the warranty.
  - Price as a rupee integer, hard `₹` and rounding (`GadgetAdd.tsx:26,67`).
  - Date steppers, no real picker (`home/form.tsx:64-83`).
  - "Scan bill" opens a file picker (`GadgetAdd.tsx:59`).
  - No validation (name falls back to type, price 0, future bought date allowed). Cancel discards silently.
  - Schedules a ping in the past for expired warranties (`GadgetAdd.tsx:46`, `device.ts:52`).
  - `InputTrail` 34 high (`form.tsx:17`). Types limited to five.
  - Reads `old` from the store by id, so an unknown id opens a blank "Edit gadget" form that creates a duplicate on save (`GadgetAdd.tsx:17,36`).
- Spec for real behaviour:
  1. Fields: Name (optional, falls back to type), Type pills (Phone, Laptop, Audio, Watch, Other, plus Tablet, Camera, Console, TV), Got it on (native date picker, default today, max today), Paid (money input), Bought from, Model, Warranty until (native date picker with a "No warranty" action), Serial number, Photos, Bill.
  2. Warranty starts empty. After the user sets a bought date and a store, offer a chip "Add 1 year warranty" that fills bought date plus 12 months. Never auto-fill.
  3. Money input: locale decimal separator, up to the currency's fraction digits, formats on blur, keeps raw text while focused. Currency chip beside the field shows the settings currency and opens a currency list. Empty means no price.
  4. Bill button label "Add bill" until P3. P3 adds "Scan bill" using the ML Kit document scanner, with "Pick a file" as the secondary action. Picked files are copied to app storage (F1) and the original cache file is discarded.
  5. Validation: Got it on in the future shows "That date has not happened yet". Warranty before bought date shows "Warranty ends before you bought it". Errors sit under the field, not as alerts. Save stays enabled but focuses the first error.
  6. Save for a new gadget creates the record, schedules a warranty ping only if a warranty exists and `warrantyRemind` is true (default true only when the warranty is more than 35 days away, else false), then opens GadgetItem with the new id. If the warranty ping is in the past, no ping and the item shows "Expired".
  7. Edit: changing the warranty date cancels and reschedules when remind is on. Clearing the warranty cancels the ping and sets `warrantyRemind` false.
  8. Unknown `id` shows "This gadget is gone" and no form.
  9. Cancel with unsaved changes asks "Discard changes?" with Discard and Keep editing. Back gesture does the same.
  10. Permissions: photo library denied shows "Betterish needs photos to attach one. Open settings" with an "Open settings" action. Document picker needs none. Notification permission is requested at the first save that schedules a ping, denial saves the gadget and shows "Saved. Pings are off, so no warranty reminder".
  11. Offline: fully local. Attachments stay on the device until sync (P2).
  12. Edge: very long names and models wrap in the input (`NameInput` grows, `form.tsx:22-32`). Price of 10 million in INR shows with Indian grouping only when locale is en-IN. Leap day bought date plus one year gives 28 Feb.
  13. Accessibility: every input has `accessibilityLabel` equal to its row title. Inputs at least 44 high. Date pickers announce the selected date.
- Data model:

```ts
type Meta = { id: string, createdAt: number, updatedAt: number, deletedAt: number | null }
type Money = { minor: number, currency: string }          // ISO 4217, minor units as integer
type Attachment = Meta & { ownerKind: 'gadget' | 'visit' | 'chore', ownerId: string, kind: 'photo' | 'bill', uri: string, name: string, mime: string, pages?: number }
type GadgetType = 'Phone' | 'Laptop' | 'Audio' | 'Watch' | 'Tablet' | 'Camera' | 'Console' | 'TV' | 'Other'
type Gadget = Meta & {
  name: string, type: GadgetType, note?: string,
  boughtOn: string,                 // local ISO day
  price?: Money, store?: string, model?: string, serial?: string,
  warrantyUntil?: string,           // local ISO day
  warrantyRemind: boolean, remindId?: string | null,
  billDismissed?: boolean,
}
type GadgetService = Meta & { gadgetId: string, date: string, what: string, price?: Money }
```

- Dependencies: `expo-localization`, `@react-native-community/datetimepicker`, `expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-notifications`, new `src/lib/format.ts`, `src/lib/media.ts`. P3: ML Kit document scanner.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-GadgetAdd-01 | P1 | component | New gadget form | Render | Warranty row shows "Add", no date prefilled (R2) |
| STASH-GadgetAdd-02 | P1 | component | Bought on 2026-01-31 | Tap "Add 1 year warranty" | Warranty 2027-01-31 (R2) |
| STASH-GadgetAdd-03 | P1 | unit | Bought on 2024-02-29 | Add 1 year | 2025-02-28 (R12) |
| STASH-GadgetAdd-04 | P1 | unit | Locale en-US, currency USD | `parseMoney("12.50")` | `{ minor: 1250, currency: 'USD' }` (R3) |
| STASH-GadgetAdd-05 | P1 | unit | Locale de-DE, currency EUR | `parseMoney("1.299,50")` | `{ minor: 129950, currency: 'EUR' }` (R3) |
| STASH-GadgetAdd-06 | P1 | unit | Currency JPY | `parseMoney("1500")` | `{ minor: 1500, currency: 'JPY' }` (R3) |
| STASH-GadgetAdd-07 | P1 | component | Paid field focused | Type "12." then "12.5" | Text stays "12." then "12.5", no rounding until blur (R3) |
| STASH-GadgetAdd-08 | P1 | component | Paid empty | Save | Gadget saved with `price` undefined (R3) |
| STASH-GadgetAdd-09 | P1 | component | Got it on picker | Pick a future day | Error "That date has not happened yet" (R5) |
| STASH-GadgetAdd-10 | P1 | component | Warranty before bought date | Save | Error shown, no save (R5) |
| STASH-GadgetAdd-11 | P1 | unit | Warranty ended last month, remind default | Save new | No ping scheduled, `warrantyRemind` false (R6) |
| STASH-GadgetAdd-12 | P1 | unit | Warranty 200 days away | Save new | One ping at warranty minus 1 month at 9:00, `remindId` set (R6) |
| STASH-GadgetAdd-13 | P1 | unit | Existing gadget with ping, warranty cleared | Save | `cancel(remindId)` called, `warrantyRemind` false (R7) |
| STASH-GadgetAdd-14 | P1 | component | Unknown `id` param | Render | "This gadget is gone", no inputs (R8) |
| STASH-GadgetAdd-15 | P1 | component | Name edited | Tap Cancel | Prompt "Discard changes?" (R9) |
| STASH-GadgetAdd-16 | P1 | component | Nothing edited | Tap Cancel | Leaves without a prompt (R9) |
| STASH-GadgetAdd-17 | P1 | e2e (Maestro) | Photo permission denied | Tap Add photo | Message with "Open settings" (R10) |
| STASH-GadgetAdd-18 | P1 | e2e (Maestro) | Notification permission denied | Save with warranty | Gadget saved, toast says pings are off (R10) |
| STASH-GadgetAdd-19 | P1 | unit | Picked bill in cache dir | Save | File copied under document directory, record uri points there (R4, F1) |
| STASH-GadgetAdd-20 | P1 | component | Form | Accessibility audit | All inputs labelled, height at least 44 (R13) |
| STASH-GadgetAdd-21 | P1 | e2e (Playwright) | Fresh install | Fill name "Camera body", pick Camera, Save | GadgetItem opens with "Camera body" and appears in Tech flex (R1, R6) |
| STASH-GadgetAdd-22 | P3 | e2e (Maestro) | Device with document scanner | Tap Scan bill | Scanner opens, result saved as 1 page bill (R4) |
| STASH-GadgetAdd-23 | P1 | unit | Legacy record `price: 84990` | Migrate store v1 to v2 | `price` is `{ minor: 8499000, currency: 'INR' }` (R3) |
| STASH-GadgetAdd-24 | P1 | component | Warranty before the bought day | Save | Buzz once, nothing saved, the red warranty line stays |

### Supplies (`src/app/Supplies.tsx`)

- Purpose: Refill radar, three tabs of things you re-buy with a level bar each and a Remind button.
- Works today:
  - Segmented tabs and per-tab sort by lowest first (`Supplies.tsx:40,43`).
  - Level and low colour (`Supplies.tsx:18,32`, `supplies/store.ts:36-42`).
  - Empty tab copy (`Supplies.tsx:55`).
  - Remind toggle writes state (`Supplies.tsx:26`, `supplies/store.ts:114-129`).
- Fake or broken today:
  - Seed of 12 items in every install (`supplies/store.ts:79-92`).
  - Header counts low in the open tab only (`Supplies.tsx:44,48`).
  - "Grocery trips" row reads seed-only data (`Supplies.tsx:42,57-59`, `supplies/store.ts:96`).
  - Note promises Reminders and shopping list (`Supplies.tsx:60`), code does neither (`supplies/store.ts:114-129`).
  - Remind pill is 40 high (`Supplies.tsx:27`). "Reminder set" lies when nothing scheduled (`supplies/store.ts:125`).
  - Row shows `pct%` plus a day count, double precision (`Supplies.tsx:33`).
  - No delete and no "Bought it". "Ran out" shows 0% with a "Remind" button that nags daily.
  - The `Supply.reminder` flag does not survive when the item is deleted from the shopping list.
- Spec for real behaviour:
  1. First run: empty tab shows the Card "Nothing here yet. Tap + to add what you buy again and again." per tab. Header sub "Nothing tracked yet". Same copy per tab, no per-tab variants. (Keeps the existing line on the artboard.)
  2. Header sub reads `lowSupplies().length` from the stats layer across all tabs: "N running low" or "All stocked up". Open tab count appears as a small badge on each tab label when above zero.
  3. Row line two is `buyLine`: "Bought 28 Nov. ₹180, 1 kg" with formatter and the record's currency. Right of the bar shows days left only ("About 4 days") when one purchase exists, and "N% left. About 4 days" only once two purchases exist. Percent is rounded to 5.
  4. Row action: "Add to list" when not on the list, "On your list" when an open list item with this `source` exists, tapping it opens Lists. Long press opens a menu: Bought it, Remind me, Edit, Delete. Pill min height 44.
  5. "Remind me" and "Add to list" are separate (see Shared decisions S1). Remind creates a ping and also puts the item on the list.
  6. Grocery trips row is derived: group purchases by store and date. Hidden when no group has two or more purchases. Row: "Last: Lulu, 6 Dec. 3 items" with trail the total. Tapping opens Lists.
  7. Note under the list: "Running low? Tap Remind. It lands in Reminders and your shopping list, with the last price." stays word for word because the artboard wins, and the behaviour must make it true. "Reminders" means a ping in the Inbox and a scheduled notification.
  8. Delete from the menu asks "Delete Kesar? Its buys go too" and offers undo.
  9. Offline and notifications: all local. When Refill pings are off the pill still adds to the list and a snackbar says "Refill pings are off, so no ping".
  10. Accessibility: row is one `accessibilityLabel` "Toor dal, about 4 days left, bought 28 November". Actions exposed via `accessibilityActions`.
  11. Edge: 300 items use `FlatList`. Names wrap. Item with no purchases shows "Not bought yet" and no bar. Items sort low first then by name. Midnight rollover: the list re-computes when the app resumes and at local midnight via a ticking `useToday` hook.
  12. Currency: if purchases are in several currencies the row shows its own.
- Data model: see `Supply`, `Purchase` under SupplyAdd.
- Dependencies: `src/features/supplies/store.ts`, `src/features/lists/store.ts`, stats `lowSupplies`, `expo-notifications`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-Supplies-01 | P1 | component | Empty store | Render each tab | The exact empty line shows on all three (R1) |
| STASH-Supplies-02 | P1 | e2e (Playwright) | Fresh install | Stash then Refill radar | Sub reads "Nothing tracked yet", no seeded rows (R1) |
| STASH-Supplies-03 | P1 | unit | Low items: 1 in Groceries, 2 in Pooja kit | Header computed while on Smell good | "3 running low" (R2) |
| STASH-Supplies-04 | P1 | component | Low items in two other tabs | Render | Tab labels carry badges 1 and 2 (R2) |
| STASH-Supplies-05 | P1 | unit | One purchase | Row text | Shows days only, no percent (R3) |
| STASH-Supplies-06 | P1 | unit | Two purchases, 37% left | Row text | "35% left. About 3 weeks" (R3) |
| STASH-Supplies-07 | P1 | component | Item not on list | Tap "Add to list" | List gets one item with `source` set, pill becomes "On your list" (R4) |
| STASH-Supplies-08 | P1 | component | Item on list | Tap "On your list" | Navigates to Lists (R4) |
| STASH-Supplies-09 | P1 | component | Pill | Measure | Height at least 44 (R4) |
| STASH-Supplies-10 | P1 | unit | Remind on, Refill pings on | Tap Remind | Item on list, one ping scheduled, `reminder` true only with an id (R5) |
| STASH-Supplies-11 | P1 | unit | Refill pings off | Tap Remind | Item on list, no ping, `reminder` false, snackbar text matches (R5, R9) |
| STASH-Supplies-12 | P1 | unit | Purchases at Lulu on 6 Dec (3) and Nykaa on 7 Dec (1) | `derivedTrips` | One trip: Lulu, 6 Dec, 3 items, total (R6) |
| STASH-Supplies-13 | P1 | component | No trip with two or more purchases | Render | Grocery trips row hidden (R6) |
| STASH-Supplies-14 | P1 | e2e (Playwright) | Item on Refill radar | Menu then Delete then confirm | Item gone, Undo available (R8) |
| STASH-Supplies-15 | P1 | component | Row | Read a11y | One label, actions list includes Bought it (R10) |
| STASH-Supplies-16 | P1 | unit | Clock moves from 23:59 to 00:01 | Re-render with fake timers | Days left drops by one (R11) |
| STASH-Supplies-17 | P1 | component | Item with no purchases | Render | "Not bought yet", no bar (R11) |
| STASH-Supplies-18 | P4 | component | 300 items | Render | Virtualised, no frame over 32 ms in the perf harness (R11) |
| STASH-Supplies-19 | P1 | component | Purchases in INR and USD | Render rows | Each row uses its own currency (R12) |
| STASH-Supplies-20 | P1 | component | Note text | Render | Reads "Running low? Tap Add to list. It lands on your shopping list with the last price, and pings you if refill pings are on." (matches the button) |

### SupplyItem (`src/app/SupplyItem.tsx`)

- Purpose: one supply with level, purchase history, pace and remind level.
- Works today:
  - Level hero with days left (`SupplyItem.tsx:24,36-40`).
  - Purchase list with store and size (`SupplyItem.tsx:47-52`).
  - Remind level cycles 10, 25, 50 and reschedules (`SupplyItem.tsx:14,25-31`).
- Fake or broken today:
  - Unknown id shows the lowest item (`supplies/store.ts:140-142`), "gone" state unreachable (`SupplyItem.tsx:22`).
  - "Add to list" adds nothing (`SupplyItem.tsx:43`).
  - "Reminder set" tap again turns it off silently (`SupplyItem.tsx:42`).
  - "at your pace" on a guess (`SupplyItem.tsx:39`). Precise "44%" figure.
  - No way to log a buy, edit or delete one buy (`SupplyItem.tsx:47-52`).
  - Remind level is a tap-to-cycle row with no hint (`SupplyItem.tsx:55`). Rapid taps race cancel and schedule (`SupplyItem.tsx:25-31`).
  - Lasts-about row is read only here, editable only in SupplyAdd (`SupplyItem.tsx:54`).
  - `runsOut` is computed and never shown (`supplies/store.ts:41`).
- Spec for real behaviour:
  1. Missing or deleted id shows "This item is gone." with a back button.
  2. Hero: with one purchase "About 3 weeks left" and under it "A guess for now. Log another buy and Betterish learns your pace". With two or more: "About 3 weeks at your pace" and the percent rounded to 5. With zero purchases: "Not bought yet" and a primary "Bought it".
  3. Buttons: primary "Remind me" (becomes "Reminder set" with a clear off action, never toggles off on a plain tap, tap opens a sheet "Turn off reminder" with Turn off and Keep), secondary "Add to list" (becomes "On your list"). Both are the contract in Shared decisions S1.
  4. New row "Bought it" under the hero opens the LogBuy sheet: date picker (default today), price (prefilled as placeholder from last buy, not stored), size (prefilled), store (prefilled). Save creates a `Purchase`, cancels pending pings, re-learns pace, removes the list item, reschedules the low ping.
  5. "Bought" group rows are tappable for edit and swipe-delete with undo. Deleting the newest buy recomputes level and pace.
  6. "Runs out about 14 Dec" line from `runsOut` shown under the hero when pace is learned.
  7. "Lasts about" opens a picker: number plus unit (days, weeks, months), pre-set to the learned pace, with "Use my pace" and "Set myself". Setting it manually stops auto learning until the user taps "Use my pace".
  8. "Remind me when" opens a picker with 10, 25, 50 and custom percent from 5 to 90. Changes are debounced 500 ms and run cancel then schedule in a single queue so only one ping exists.
  9. Notification: low ping `{ to: 'SupplyItem', params: { id } }` kind `refill`, body "About 3 weeks left. Last time ₹180 at Lulu." with a formatter. Daily nag removed. Snooze: if not bought, repeat after 2 days at most twice, stop on buy or on delete.
  10. Permissions: notification permission asked at the first Remind, denial leaves the item on the list and shows "Pings are off, so no ping".
  11. Accessibility: hero reads "Toor dal, about 3 weeks left, a guess". Percent bar has `accessibilityValue` min 0 max 100. Buttons at least 44.
  12. Edge: purchase in the future is rejected "That date has not happened yet". Two buys the same day are allowed and kept as two records. Pace uses the median gap and ignores gaps under 2 days. Item with `lastsDays` under 1 is rejected.
  13. Locale: prices through the shared formatter. Dates through the locale formatter.
- Data model: `Supply`, `Purchase` (see SupplyAdd).
- Dependencies: lists store (S1), `expo-notifications`, datetimepicker, `src/lib/format.ts`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-SupplyItem-01 | P1 | component | Route id "nope", other items exist | Render | "This item is gone." and no other item shown (R1) |
| STASH-SupplyItem-30 | P1 | component | No route id | Render | Blank screen, no "gone" error (the layout redirects to Refill radar) |
| STASH-SupplyItem-31 | P1 | component | One supply 19 days into a 20 day buy (low), one bought yesterday | Render each | Low: Add to list leads next to Bought it, Remind me is a row below. Fresh: Remind me leads |
| STASH-SupplyItem-02 | P1 | component | One purchase | Render | Guess line visible, no "at your pace" (R2) |
| STASH-SupplyItem-03 | P1 | component | Two purchases | Render | "at your pace" visible, percent a multiple of 5 (R2) |
| STASH-SupplyItem-04 | P1 | component | Reminder set | Tap the button | Sheet with Turn off and Keep, state unchanged until Turn off (R3) |
| STASH-SupplyItem-05 | P1 | component | Not on list | Tap "Add to list" | List item with source and last price in its note, button reads "On your list" (R3) |
| STASH-SupplyItem-06 | P1 | unit | Item with low ping and nag | Save a buy | Pings cancelled, list item removed (R4) |
| STASH-SupplyItem-07 | P1 | component | Sheet open | Save without price | Purchase has `price` undefined, no "₹0" shown (R4) |
| STASH-SupplyItem-08 | P1 | e2e (Playwright) | Fresh install, one item | Open it then Bought it then Save | History shows two rows, hero updates (R4) |
| STASH-SupplyItem-09 | P1 | component | Row in Bought list | Swipe delete | Row gone, undo visible (R5) |
| STASH-SupplyItem-10 | P1 | unit | Two purchases 30 days apart, last 10 days ago | Compute | "Runs out" is 20 days from today (R6) |
| STASH-SupplyItem-11 | P1 | component | Lasts about set to 3 weeks manually | Save a new buy | Value stays 3 weeks (R7) |
| STASH-SupplyItem-12 | P1 | unit | Remind level changed 5 times in 300 ms | Wait 500 ms | One cancel and one schedule pair at the end (R8) |
| STASH-SupplyItem-13 | P1 | unit | Item not bought after the first ping | Advance 2 days twice | Two repeats then stop (R9) |
| STASH-SupplyItem-14 | P1 | e2e (Maestro) | Low ping for Kesar while Atta is lowest | Tap ping | Kesar opens (R9) |
| STASH-SupplyItem-15 | P1 | e2e (Maestro) | Notification permission denied | Tap Remind me | Item on list, message says pings are off (R10) |
| STASH-SupplyItem-16 | P1 | component | Hero | A11y audit | Label includes "a guess", bar has value 0 to 100 (R11) |
| STASH-SupplyItem-17 | P1 | unit | Purchase dated tomorrow | Save | Rejected with message (R12) |
| STASH-SupplyItem-18 | P1 | unit | Gaps 20, 21, 90 days | `learnedPace` | 21 (median) (R12) |
| STASH-SupplyItem-19 | P1 | unit | `lastsDays` 0 | `level()` | No NaN, returns pct 0 and low true (R12) |
| STASH-SupplyItem-20 | P1 | unit | Locale en-US, USD purchase | `buyLine` | "Bought Nov 28. $2.40, 1 kg" (R13) |

### SupplyAdd (`src/app/SupplyAdd.tsx`)

- Purpose: create or edit a supply.
- Works today:
  - Create and edit in one screen (`SupplyAdd.tsx:19-20`), tab-aware default kind (`SupplyAdd.tsx:25`).
  - Name required (`SupplyAdd.tsx:36`).
  - Low ping scheduled on save (`SupplyAdd.tsx:46,51`).
- Fake or broken today:
  - New item logs a purchase today for ₹0 (`SupplyAdd.tsx:26-28,37,49`).
  - Kind "Other" means Groceries, changing kind moves tabs (`SupplyAdd.tsx:16,39`).
  - Edit with a changed date adds a duplicate buy and overrides "Lasts about" (`SupplyAdd.tsx:39-41`, `supplies/store.ts:108-111`). Same date overwrites the previous buy (`SupplyAdd.tsx:43`).
  - Edit fallback buy id `'b1'` (`SupplyAdd.tsx:43`) and `Date.now()` as id (`SupplyAdd.tsx:49`).
  - Hard `₹`, Indian grouping, no decimals (`SupplyAdd.tsx:66`).
  - Lasts about and Remind me when cycle fixed lists (`SupplyAdd.tsx:14-15,68,70`). Value 25.5 jumps to 7 (`form.tsx:101-105`).
  - Empty name does nothing with no message (`SupplyAdd.tsx:36`).
  - Date steppers (`form.tsx:64-83`). Unknown id opens blank edit (`SupplyAdd.tsx:20`).
- Spec for real behaviour:
  1. Fields: Name, Kind (pills Groceries, Perfume, Deo, Pooja, Other, and the tab is derived from it, `Other` goes to Groceries with a visible tab hint "Shows under Groceries"), Bought on (date picker, optional), Paid (money), Size (free text), Lasts about (picker), Buy from, Remind me when (picker).
  2. "Bought on" has three choices: a date, "Not bought yet" (adds the item and puts it on the shopping list), "Have it, not sure when" (no purchase, level unknown). New items from a tab with no purchase show "Not bought yet".
  3. "Lasts about" default by kind: Groceries 14 days, Perfume 120, Deo 60, Pooja 30, Other 30. Shown as "Guess" and updates by learning once two buys exist.
  4. Edit changes only the item fields. Purchases are edited on SupplyItem (price, date, size, store edit one `Purchase`). A first-purchase date or price entered here on create makes exactly one `Purchase`.
  5. Name validation: empty shows "Give it a name" under the field. Duplicate name in the same kind shows "You already track Tea" with "Open it" link, save allowed after a second tap.
  6. Money input as in GadgetAdd requirement 3.
  7. Remind level and lasts-about use real numeric pickers, with custom entry.
  8. Notification: on create or edit, schedule the low ping only when a purchase exists, with `{ params: { id } }`. Edits cancel the old ping first.
  9. Cancel with edits asks to discard.
  10. Unknown `id` shows "This item is gone".
  11. Accessibility: field labels equal row titles. Targets at least 44.
  12. Edge: name of 80 characters wraps. A price in JPY has no decimals. `size` of "1 kg" is free text and never converted. Leap day dates fine.
  13. Locale: date picker follows device locale.
- Data model:

```ts
type Seg = 'Groceries' | 'Smell good' | 'Pooja kit'
type Kind = 'Groceries' | 'Perfume' | 'Deo' | 'Pooja' | 'Other'
type Supply = Meta & {
  name: string, kind: Kind, seg: Seg,
  lastsDays: number, lastsManual: boolean,   // lastsManual stops auto learning
  remindAt: number,                          // percent left, 5 to 90
  autoId?: string | null,                    // low ping id
  reminder: boolean, remindId?: string | null,
  snoozes: number,                           // 0 to 2
}
type Purchase = Meta & { supplyId: string, date: string, price?: Money, size?: string, store?: string }
```

- Dependencies: datetimepicker, `src/lib/format.ts`, lists store (create path with "Not bought yet"), `expo-notifications`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-SupplyAdd-01 | P1 | component | Opened from Smell good tab | Render | Kind preset to Perfume (R1) |
| STASH-SupplyAdd-02 | P1 | component | Kind Other | Render | Hint "Shows under Groceries" (R1) |
| STASH-SupplyAdd-03 | P1 | unit | New item, Bought on "Not bought yet" | Save | No purchase created, one open list item with source (R2) |
| STASH-SupplyAdd-04 | P1 | unit | New item, "Have it, not sure when" | Save | No purchase, level shows "Unknown" (R2) |
| STASH-SupplyAdd-05 | P1 | unit | New Deo, no override | Save | `lastsDays` 60 and `lastsManual` false (R3) |
| STASH-SupplyAdd-06 | P1 | unit | Existing item with 3 purchases | Edit name only | Purchases unchanged, ids unchanged (R4) |
| STASH-SupplyAdd-07 | P1 | unit | New item with date and price | Save | Exactly one `Purchase` with a real id (R4) |
| STASH-SupplyAdd-08 | P1 | component | Empty name | Save | "Give it a name", no navigation (R5) |
| STASH-SupplyAdd-09 | P1 | component | Name "Tea" already tracked | Save | Warning with "Open it" (R5) |
| STASH-SupplyAdd-10 | P1 | unit | Locale en-US | Type "2.40" in Paid | `{ minor: 240, currency: 'USD' }` (R6) |
| STASH-SupplyAdd-11 | P1 | component | Lasts about | Pick 25 days | Stored 25, no jump to 7 on reopen (R7) |
| STASH-SupplyAdd-12 | P1 | unit | Edit remind level | Save | Old `autoId` cancelled, new one scheduled with id param (R8) |
| STASH-SupplyAdd-13 | P1 | unit | New item with no purchase | Save | No ping scheduled (R8) |
| STASH-SupplyAdd-14 | P1 | component | Dirty form | Back | Discard prompt (R9) |
| STASH-SupplyAdd-15 | P1 | component | Unknown id | Render | "This item is gone" (R10) |
| STASH-SupplyAdd-16 | P1 | component | Form | A11y audit | Labels and 44 targets (R11) |
| STASH-SupplyAdd-17 | P1 | unit | Currency JPY, text "1500" | Parse | minor 1500, no decimals (R12) |
| STASH-SupplyAdd-18 | P1 | e2e (Playwright) | Fresh install | Add "Milk" kind Groceries, not bought | Milk on Refill radar and on Lists (R2) |
| STASH-SupplyAdd-19 | P1 | unit | Legacy supply with buys array | Migrate v1 to v2 | Buys become `Purchase` records with `supplyId`, price Money INR (R4, M1) |
| STASH-SupplyAdd-20 | P1 | component | No name | Save | Buzz once, nothing saved, red "Give it a name", clears when typed |

### Home (`src/app/Home.tsx`)

- Purpose: Adulting, the repeating chores (PUC, service, AC), the car summary row and warranties.
- Works today:
  - Car row summarises the most urgent part from the car store (`Home.tsx:14-21,28`).
  - Chores sorted by next due date (`Home.tsx:23`).
  - Due label bold when within a month (`home/store.ts:29-35`, `Home.tsx:32-33`).
- Fake or broken today:
  - Seed chores and the washing machine warranty (`home/store.ts:46-58`).
  - Tapping a chore opens Edit, no Done (`Home.tsx:33`). No delete (`home/store.ts:73-76` unused).
  - Warranties are seed only, there is no way to add one, and gadget warranties are not shown (`Home.tsx:36-38`).
  - Warranty row opens Vault, which has no such document (`Home.tsx:38`).
  - Car row hides when nothing is logged, text "Nothing logged yet" with "All good" (`Home.tsx:21,28`). "All good" contradicts it.
  - Date phrasing mixed (`home/store.ts:29-35`).
  - Stash counts this screen's rows as "Adulting N" (`stash.tsx:24`).
- Spec for real behaviour:
  1. First run: only the Car check row (with "No car added" sub and trail "Set up") and the empty copy "Nothing to keep up with yet. Tap + for things like PUC, AC cleaning, a service." No Coming up section.
  2. Car row: sub is "Swift. Oil due in 3 weeks" using the vehicle name and the shared status, trail "N due" or "All good" only when at least one part has a log. With no log: sub "Log your first job", trail "Start".
  3. Coming up lists chores sorted by next due. Row text: title, sub is note or "Every 4 months", trail is "3 days overdue", "Today", "In 18 days" or "March 2027". Rows within 30 days bold. The helper `dueLabel` moves to the shared date helper.
  4. Tapping a chore row opens a small action sheet: "Done today", "Done on another day" (date picker), "Edit", "Delete". "Done" updates `lastDone`, cancels and reschedules the ping and writes a `ChoreLog` entry.
  5. Overdue chores sort first with an "Overdue" tag in the danger colour.
  6. Warranties section lists gadget warranties (derived from Tech flex, read only, row opens GadgetItem with id) plus stored warranties (see HomeAdd). Trail is "Until Mar 2027" or "Expired". Expired ones sort last and are hidden after 90 days.
  7. The PUC row shows in Car check from a chore with `kind: 'puc'` (not a name string). The car row in Adulting links to Car check.
  8. Delete confirm with undo. Soft delete.
  9. Offline and notifications: local. Chores ping at 9 am local, `remindDays` before due, never in the past.
  10. Accessibility: rows have a combined label "AC cleaning, every 4 months, due in 18 days". Action sheet reachable by screen reader through `accessibilityActions`.
  11. Edge: 100 chores sorted by date. Chore due on 29 Feb with yearly repeat becomes 28 Feb. Midnight rollover re-renders labels. DST day: due day is a calendar day, ping stays 9:00 local.
  12. Stash row count reads `choresDue` or "N due" from the stats layer, not a raw count.
- Data model: `Chore`, `ChoreLog`, `Warranty` (see HomeAdd).
- Dependencies: home store, car store, gadgets store (read), stats layer.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-Home-01 | P1 | component | Fresh install | Render | Empty copy and "Set up" car row, no Coming up (R1) |
| STASH-Home-02 | P1 | e2e (Playwright) | Fresh install | Stash then Adulting | No seeded chores or warranty (R1) |
| STASH-Home-03 | P1 | component | Car with no visits | Render | Sub "Log your first job", trail "Start", never "All good" (R2) |
| STASH-Home-04 | P1 | component | One part due | Render | Trail "1 due", sub names the part (R2) |
| STASH-Home-05 | P1 | unit | Chore due in -3, 0, 18, 200 days | `dueLabel` | "3 days overdue", "Today", "In 18 days", month and year (R3) |
| STASH-Home-06 | P1 | component | Chores due in 40, 5, -2 days | Render | Order -2, 5, 40 and the first two are bold or tagged (R3, R5) |
| STASH-Home-07 | P1 | component | A chore | Tap row | Sheet with Done today, Done on another day, Edit, Delete (R4) |
| STASH-Home-08 | P1 | unit | Chore every 4 months last done 2026-01-31 | Done today 2026-06-01 | `lastDone` 2026-06-01, old ping cancelled, new scheduled (R4) |
| STASH-Home-09 | P1 | unit | Chore done | Done | A `ChoreLog` entry exists (R4) |
| STASH-Home-10 | P1 | component | Gadget with warranty to 2027-03-12 | Render | Warranties lists it, tap opens GadgetItem with that id (R6) |
| STASH-Home-11 | P1 | unit | Warranty ended 100 days ago | List | Hidden (R6) |
| STASH-Home-12 | P1 | unit | Chore renamed from "Car PUC" | Car check PUC row | Still found through `kind: 'puc'` (R7) |
| STASH-Home-13 | P1 | component | Delete chore | Confirm | Removed, Undo available, ping cancelled (R8) |
| STASH-Home-14 | P1 | unit | Past due reminder day | Done or save | No ping scheduled in the past (R9) |
| STASH-Home-15 | P1 | component | A chore row | A11y audit | Combined label and actions (R10) |
| STASH-Home-16 | P1 | unit | Yearly chore last done 2024-02-29 | `nextDue` | 2025-02-28 (R11) |
| STASH-Home-17 | P1 | unit | Clock passes midnight | Re-render | "In 1 day" becomes "Today" (R11) |
| STASH-Home-18 | P1 | component | 2 chores due, 3 not | Stash row | Trail reads "2 due" from the stats layer (R12) |

### HomeAdd (`src/app/HomeAdd.tsx`)

- Purpose: create or edit an Adulting chore.
- Works today:
  - Create and edit (`HomeAdd.tsx:19`), preview of "Next due" (`HomeAdd.tsx:48`).
  - Reminder schedule via the home store (`HomeAdd.tsx:33`, `home/store.ts:59-68`).
- Fake or broken today:
  - Repeats cycles 1, 2, 3, 4, 6, 12 only (`HomeAdd.tsx:13,46`). Remind cycles 7, 14, 30 (`HomeAdd.tsx:14,49`).
  - "Bill or warranty" says "From vault", links to Vault and opens a picker at once (`HomeAdd.tsx:50`). File goes to cache (`device.ts:21`).
  - No note input though Home shows it (`HomeAdd.tsx:33`). "Gadget" for-type links to no gadget.
  - Past due date re-pings in a minute (`home/store.ts:52-54`, `device.ts:52`).
  - Empty name does nothing (`HomeAdd.tsx:32`). No delete. Steppers for the date.
  - No way to create a warranty.
  - Unknown id opens a blank form that creates a duplicate (`HomeAdd.tsx:19,33`).
- Spec for real behaviour:
  1. Fields: What needs doing, For (Home, Car, Gadget), Gadget picker when For is Gadget, Repeats, Last done, Next due (read only), Remind me, Note, Bill or warranty.
  2. Repeats opens a picker with presets (monthly, 2, 3, 4, 6 months, yearly, 2 years) and "Custom" with number plus months or years.
  3. "Last done" uses the native date picker, default today, max today. Option "Not done yet" sets the first due to today plus the repeat period.
  4. Next due shows the full date, "12 March 2027", not only the month.
  5. Remind me picker: day of, 1 week, 2 weeks, 1 month before, plus time of day with a clock picker (default 9:00).
  6. Bill or warranty: row opens a sheet with "Pick a file" and "Pick from Vault" (P1 simple: only file picker, copy into app storage). It never opens Vault and the picker at the same time. Row trail shows the file name.
  7. For Car: the chore shows under Car check when its `kind` is `puc` or `service`. A "Type" row for For Car offers PUC, Insurance, Service, Other. Insurance and PUC chores replace the Vault string link.
  8. Name validation "Give it a name". Duplicate names allowed.
  9. Save never schedules a ping in the past. When the reminder day is past and the chore is not yet due, ping at the next 9:00 and say so. When already overdue, no ping and the Home row says "Overdue".
  10. Delete button at the bottom of Edit: "Delete this chore" with confirm and undo.
  11. Cancel with edits asks to discard. Unknown id shows "This chore is gone".
  12. Permissions: notification denial shows "Saved. Pings are off".
  13. Accessibility: labels equal row titles, 44 targets. Pickers announce the date.
  14. Edge: yearly chore from 29 Feb. Last done in the future rejected. Name wraps.
  15. Warranties: until design adds a form, stored warranties come only from demo data and the list shows gadget warranties (see Open questions).
- Data model:

```ts
type ChoreFor = 'Home' | 'Car' | 'Gadget'
type ChoreKind = 'puc' | 'insurance' | 'service' | 'other'
type Chore = Meta & {
  name: string, for: ChoreFor, kind: ChoreKind, gadgetId?: string,
  everyMonths: number, lastDone?: string, remindDays: number, remindTime: string,   // 'HH:mm' local
  note?: string, remindId?: string | null,
}
type ChoreLog = Meta & { choreId: string, doneOn: string, price?: Money, note?: string }
type Warranty = Meta & { name: string, until: string, note?: string, gadgetId?: string }
```

- Dependencies: datetimepicker, `expo-document-picker`, `expo-file-system`, `expo-notifications`, gadgets store (picker).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-HomeAdd-01 | P1 | component | Repeats row | Pick "2 years" | `everyMonths` 24, line reads "Every 2 years" (R2) |
| STASH-HomeAdd-02 | P1 | component | Custom 9 months | Save | `everyMonths` 9 (R2) |
| STASH-HomeAdd-03 | P1 | unit | "Not done yet", repeat 4 months, today 2026-12-10 | Compute | Next due 2027-04-10 (R3) |
| STASH-HomeAdd-04 | P1 | component | Last done picker | Pick a future date | Error shown (R3, R14) |
| STASH-HomeAdd-05 | P1 | component | Next due row | Render | Full date format, not month only (R4) |
| STASH-HomeAdd-06 | P1 | unit | Remind 1 month before, 08:00 | Save | Ping at 08:00 local on due minus 30 days (R5) |
| STASH-HomeAdd-07 | P1 | component | Bill row | Tap | Sheet appears, Vault not opened (R6) |
| STASH-HomeAdd-08 | P1 | unit | File picked from cache | Save | Copied into document directory (R6, F1) |
| STASH-HomeAdd-09 | P1 | component | For Car | Render | Type row with PUC, Insurance, Service, Other (R7) |
| STASH-HomeAdd-10 | P1 | component | For Gadget, one gadget | Render | Gadget picker lists it, save stores `gadgetId` (R1) |
| STASH-HomeAdd-11 | P1 | component | Empty name | Save | "Give it a name" (R8) |
| STASH-HomeAdd-12 | P1 | unit | Reminder day already past, due in 3 days | Save | Ping at next 9:00 only, message says so (R9) |
| STASH-HomeAdd-13 | P1 | unit | Already overdue | Save | No ping, no 1-minute fallback (R9) |
| STASH-HomeAdd-14 | P1 | e2e (Playwright) | Existing chore | Edit then Delete then confirm | Gone from Adulting, undo shown (R10) |
| STASH-HomeAdd-15 | P1 | component | Dirty form | Back | Discard prompt (R11) |
| STASH-HomeAdd-16 | P1 | component | Unknown id | Render | "This chore is gone" (R11) |
| STASH-HomeAdd-17 | P1 | e2e (Maestro) | Notifications denied | Save | Saved, toast about pings (R12) |
| STASH-HomeAdd-18 | P1 | component | Form | A11y audit | Labels and 44 targets (R13) |
| STASH-HomeAdd-19 | P1 | unit | Yearly, last done 2024-02-29 | Next due | 2025-02-28 (R14) |
| STASH-HomeAdd-20 | P1 | unit | Legacy chore with no `kind` | Migrate | Name "Car PUC" becomes kind `puc`, "Car service" becomes `service` (R7) |
| STASH-HomeAdd-21 | P1 | component | No name | Save | Buzz once, nothing saved, red "Give it a name", clears when typed |

### CarCheck (`src/app/CarCheck.tsx`)

- Purpose: the car's parts with due-by-km-or-date status, a next-up hero, odometer update and service history.
- Works today:
  - Due by km or date, whichever first (`car/store.ts:108-141`).
  - Due parts float to the top (`CarCheck.tsx:41`). Hero picks the most urgent logged part (`CarCheck.tsx:42`).
  - Odometer sheet (`CarCheck.tsx:55,66`). Rows link to the part (`CarCheck.tsx:18`).
- Fake or broken today:
  - Swift and 42,180 km seed (`car/store.ts:65-67`), Maruti history (`car/store.ts:47-60`).
  - km only and Indian grouping (`CarCheck.tsx:47`, `car/store.ts:122`).
  - Odometer has no date, can go down (`car/store.ts:69`, `form.tsx:85-99`).
  - "All caught up" with nothing logged (`CarCheck.tsx:50-51`). Service history falls back to the newest visit of any kind (`CarCheck.tsx:43,63`).
  - PUC found by name (`CarCheck.tsx:37`). "In your vault" unchecked (`CarCheck.tsx:64`).
  - Pace guess of 40 km a day (`car/store.ts:99-104`).
  - One vehicle, no model editor, no wash or other jobs in parts.
  - Parts "Not logged" show a bar at 0% and read as healthy (`CarCheck.tsx:27`).
  - Reminders never refreshed after logging (`car/store.ts:70`).
- Spec for real behaviour:
  1. First run shows no vehicle. Hero: "Add your car" with text "Tell Betterish the car and km. It works out what is due." and button "Add car". Parts list hidden. Header sub "No car yet".
  2. Add car sheet: name or model (free text), type (Car, Bike), distance unit (default from locale, Shared decisions U1), current odometer. Creates `Vehicle` and the first `OdometerReading`. The model is never defaulted.
  3. Header sub: "Swift. 42,180 km" in the vehicle's unit. Tapping it opens vehicle details (rename, unit, intervals, delete).
  4. Hero "Next up": the most urgent logged part. When no part is logged: title "Nothing logged yet" with line "Log your first job and Betterish tracks the rest" and only the Log it button. Never "All caught up" unless at least one part is logged and none is due.
  5. Update km sheet: number input in the vehicle unit, saved as a dated `OdometerReading` (today). A value below the latest reading asks "That is lower than 42,180. Fix it?" with Replace latest and Cancel. Max jump of 5,000 km or 3,000 mi in one update asks "That is a big jump. Sure?".
  6. Pace: km per day from the last two readings spread at least 14 days apart. With fewer, no date estimate from km. Rows show only "820 km left". The date estimate appears once pace exists.
  7. Parts rows: "Not logged" parts show text "Not logged yet" and no bar. Due parts in the accent colour. Part intervals come from `Vehicle.intervals` (editable) with defaults per unit.
  8. Service history row: sub "Last: full service, 12 Jun" only when a full service exists, otherwise "Last: wipers, 3 Feb" is fine but labelled with that job, else "Nothing logged yet". Trail total of that visit with its currency.
  9. "PUC and insurance" row reads the Adulting chores of kind `puc` and `insurance`. Sub "PUC 26 Dec. Insurance 3 Mar" or "Add PUC and insurance dates" linking to HomeAdd with For Car. No "In your vault" unless a vault document of type car exists.
  10. After a visit log or odometer update, car pings are recomputed (Shared decisions P1 rule in Car Part). The screen shows nothing extra.
  11. Notifications: none scheduled by this screen directly.
  12. Multi vehicle (P1 minimal): one vehicle in the UI. The data model allows many. Open question.
  13. Accessibility: part row label "Engine oil, 820 km left, due". Bars have values. Targets at least 44.
  14. Edge: odometer rollover at 999,999, 100,000 shows with locale grouping. Visits sorted by date then km (`car/store.ts:62`). Car sold: delete vehicle with confirm and keep history export (P4).
- Data model:

```ts
type DistanceUnit = 'km' | 'mi'
type Vehicle = Meta & {
  name: string, kind: 'car' | 'bike', unit: DistanceUnit,
  intervals: Record<string, { distance?: number, months?: number }>,   // by part, in the vehicle's unit
  reminders: Record<string, string | true>,                            // part to ping id
}
type OdometerReading = Meta & { vehicleId: string, on: string, value: number }   // value in vehicle unit
```

- Dependencies: car store, home store (PUC and insurance chores), stats `carPartsDue`, datetimepicker not needed, `src/lib/format.ts` for distance.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-CarCheck-01 | P1 | component | Fresh install | Render | "Add your car" hero, no parts, no "Swift" (R1) |
| STASH-CarCheck-02 | P1 | e2e (Playwright) | Fresh install | Add car "Corolla", mi, 12,000 | Header "Corolla. 12,000 mi" (R2, R3) |
| STASH-CarCheck-03 | P1 | unit | Locale en-US | Default unit | mi (R2, U1) |
| STASH-CarCheck-04 | P1 | unit | Locale en-IN | Default unit | km (R2, U1) |
| STASH-CarCheck-05 | P1 | unit | Locale en-GB | Default unit | mi (R2, U1) |
| STASH-CarCheck-06 | P1 | component | Vehicle, no logs | Render | Title "Nothing logged yet", no "All caught up" (R4) |
| STASH-CarCheck-07 | P1 | component | Logged parts, none due | Render | "All caught up" allowed (R4) |
| STASH-CarCheck-08 | P1 | component | Odo 42,180 | Enter 41,000 | Prompt "That is lower than 42,180" (R5) |
| STASH-CarCheck-09 | P1 | component | Odo 42,180 | Enter 50,000 | "That is a big jump. Sure?" (R5) |
| STASH-CarCheck-10 | P1 | unit | Readings 1 Jan 10,000 and 31 Jan 10,900 | `pace` | 30 km per day (R6) |
| STASH-CarCheck-11 | P1 | unit | Only one reading | `pace` | null, no date estimate from km (R6) |
| STASH-CarCheck-12 | P1 | component | Part never logged | Render row | "Not logged yet", no bar (R7) |
| STASH-CarCheck-13 | P1 | component | No full service but a wipers visit | Render history row | "Last: wipers, 3 Feb" and that visit's total (R8) |
| STASH-CarCheck-14 | P1 | component | No visits | Render history row | "Nothing logged yet" (R8) |
| STASH-CarCheck-15 | P1 | unit | PUC chore renamed to "Pollution check" with kind puc | Render row | Trail shows its due date (R9) |
| STASH-CarCheck-16 | P1 | component | No vault doc | Render | No "In your vault" text (R9) |
| STASH-CarCheck-17 | P1 | unit | Visit logged | Odometer update | Reminders recomputed, one ping per remind-on part (R10) |
| STASH-CarCheck-18 | P1 | component | Part row | A11y audit | Label, bar value, 44 target (R13) |
| STASH-CarCheck-19 | P1 | unit | Reading 999,999 then 1,000,010 | Format in en-US | "1,000,010 mi" (R14) |
| STASH-CarCheck-20 | P1 | unit | Legacy `odo` 42180 and model "Swift" | Migrate | Vehicle "Swift", unit km, one reading dated migration day (R2, M1) |
| STASH-CarCheck-21 | P1 | component | Add your car sheet empty | Save | Buzz once, nothing saved, red "Name your car." and "Add the odometer.", each clears when fixed |

### CarPart (`src/app/CarPart.tsx`)

- Purpose: one part, how much is left, its history and the reminder. With id "Full service" it lists every garage visit.
- Works today:
  - Status, big number and line for a part (`CarPart.tsx:45-55`).
  - History and bill row (`CarPart.tsx:70-80`).
  - Service history mode (`CarPart.tsx:29-43`).
  - Remind toggle (`CarPart.tsx:67`, `car/store.ts:72-84`).
- Fake or broken today:
  - "Edit" opens a blank new log (`CarPart.tsx:59`). No edit or delete of a visit.
  - Oil grade "5W-30" shown for every user (`car/store.ts:12`, `CarPart.tsx:78`).
  - Reminder stale after logging or odometer change (`car/store.ts:70,72-84`). Date only.
  - Job price per part is an invented split (`CarPart.tsx:74`, `CarLogAdd.tsx:51-55`).
  - Unknown id (not a part or job) falls to an empty "Service history" (`CarPart.tsx:27-30`). Default `id` is Engine oil (`CarPart.tsx:27`).
  - Bill row says "Scanned" (`CarPart.tsx:16`) with a link to Vault.
  - Km, ₹ and Indian grouping.
- Spec for real behaviour:
  1. Unknown id shows "This part is gone." and a back button. `id` "Full service" and "Wash" use the service history mode.
  2. Big number: "820 km left" in the vehicle unit, or "3 weeks" when date-limited, "Overdue by 120 km" or "Overdue by 12 days" when over, "Not logged" with the line "Log the last change to start".
  3. Line text: "Due in 820 km or 3 weeks, whichever comes first". When the pace is unknown, no date from km, the line reads "Due in 820 km".
  4. "Edit" in the header becomes "Intervals" and opens the interval editor (distance and months, both optional, never both empty). History rows open the visit for edit.
  5. The made-up "Oil grade 5W-30" row is removed. A user note row "Spec" (free text, for example "5W-30") is stored in `Vehicle.notes[part]`.
  6. Price per job appears in History only when the user typed it. Otherwise the row shows the visit total with "Visit total".
  7. Reminder: tap "Remind me" schedules a ping for 7 days before the earlier of due date and the estimated by-km date, at 9:00. It also recomputes after every visit log or odometer update. Button reads "Reminder set" and tapping asks "Turn off reminder?". If notification permission is denied show "Pings are off".
  8. A reminder for a km-only part with no pace schedules at the due date minus 30 days as a fallback and says so ("We guess from your driving once you update km twice").
  9. Bill row: "Last bill" with the real file name and type, opens the file. "Add" when missing. Never "Scanned".
  10. Delete visit: swipe with undo, recomputes status and reminders.
  11. Accessibility: hero label "Engine oil, 820 kilometres left". Bar value. Targets 44.
  12. Edge: part due by both km and date, whichever first wins. Visit with km below the previous visit warns. Several jobs in one visit list once per job. 100 visits scroll.
- Data model: `Visit`, `VisitJob` (see CarLogAdd), `Vehicle.notes`.
- Dependencies: car store, `expo-notifications`, `expo-sharing`, `src/lib/format.ts`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-CarPart-01 | P1 | component | Route id "Foo" | Render | "This part is gone." (R1) |
| STASH-CarPart-30 | P1 | component | No route id | Render | Blank screen, no "gone" error (the layout redirects to Car check) |
| STASH-CarPart-02 | P1 | component | id "Full service" | Render | Service history mode (R1) |
| STASH-CarPart-03 | P1 | unit | Oil last at 37,000, odo 42,180, interval 6,000 km | `status` | "820 km left" (R2) |
| STASH-CarPart-04 | P1 | unit | Overdue by 120 km | `status` | "Overdue by 120 km" (R2) |
| STASH-CarPart-05 | P1 | unit | Vehicle in miles with 5,000 mi interval | `status` | Text in "mi" (R2, U1) |
| STASH-CarPart-06 | P1 | unit | Pace unknown | Line | "Due in 820 km" with no date (R3) |
| STASH-CarPart-07 | P1 | component | Intervals editor | Save 10,000 km and 12 months | Status recomputed (R4) |
| STASH-CarPart-08 | P1 | component | Engine oil screen on a new vehicle | Render | No "5W-30" text (R5) |
| STASH-CarPart-09 | P1 | component | Visit with total only | Render History | Shows "Visit total", no per-job price (R6) |
| STASH-CarPart-10 | P1 | unit | Reminder on, new visit logged | After log | Old ping cancelled, new one scheduled (R7) |
| STASH-CarPart-11 | P1 | unit | Reminder on, odometer updated | After update | Ping rescheduled (R7) |
| STASH-CarPart-12 | P1 | e2e (Maestro) | Notification permission denied | Tap Remind me | "Pings are off" and `reminders[part]` unset (R7) |
| STASH-CarPart-13 | P1 | unit | km-only part, no pace | Remind | Ping at due minus 30 days, fallback text shown (R8) |
| STASH-CarPart-14 | P1 | component | Visit with bill file | Render | Real file name, no "Scanned" (R9) |
| STASH-CarPart-15 | P1 | component | Visit swiped | Delete | Gone, status recomputed, Undo (R10) |
| STASH-CarPart-16 | P1 | component | Hero | A11y audit | Label as R11, bar value (R11) |
| STASH-CarPart-17 | P1 | unit | Part due by 300 km or 10 days | `dueBy` | The earlier of both (R12) |
| STASH-CarPart-18 | P1 | e2e (Playwright) | Fresh install, car added and oil logged | Open Engine oil | Hero shows km left, History shows the visit (R2, R6) |

### CarLogAdd (`src/app/CarLogAdd.tsx`)

- Purpose: log one garage visit with several jobs at once.
- Works today:
  - Multi pick of jobs (`CarLogAdd.tsx:68-70`), preselects the most urgent part (`CarLogAdd.tsx:21-25`).
  - Odometer prefilled from the car (`CarLogAdd.tsx:27`). Next change km shown for a km part (`CarLogAdd.tsx:39-42`).
  - Full service marks the "Car service" chore done (`CarLogAdd.tsx:60`).
- Fake or broken today:
  - Paid defaults to last time's prices, split by old weights, stored as typed (`CarLogAdd.tsx:33-35,51-55`).
  - Engine oil auto-adds Oil filter (`CarLogAdd.tsx:14,22-24`). Full service does not reset its parts.
  - Save with no job does nothing silently (`CarLogAdd.tsx:50`). No km or date validation.
  - Garage defaults to "Garage" text (`CarLogAdd.tsx:59`). `approx` months not loggable.
  - "Scan" for the bill opens a picker (`CarLogAdd.tsx:76`).
  - Hard `km`, `₹` (`CarLogAdd.tsx:73-74`).
  - Chore link by name string (`CarLogAdd.tsx:60`, `home/store.ts:69-72`).
  - Steppers for the date. Cannot be used to edit an existing visit.
- Spec for real behaviour:
  1. Opens in create mode (`part` param preselects one job) or edit mode (`visitId` param).
  2. Job chips: the seven parts plus Full service and Wash. Picking Engine oil suggests Oil filter with a chip "Add oil filter too" instead of selecting it. Picking Full service offers "Reset oil and filter too?" (default on, user can untick). The list is read from `Vehicle.intervals` plus Full service, Wash, and Other (free text name).
  3. Date: native date picker, default today, max today, with "Only the month" toggle that sets `approx`.
  4. Odometer: number in the vehicle unit, default is the latest reading. Below the previous visit km warns "Lower than your last visit (37,000)", allowed after confirm. Above the latest reading by over 5,000 km or 3,000 mi asks "Sure?".
  5. Paid: one total money field, placeholder shows last time's total, never stored unless typed. Optional per-job prices behind "Split prices" which reveals one field per job. When per-job prices are typed the total is their sum and the total field becomes read only. No automatic split.
  6. Garage: free text with suggestions from past garages. Empty stays empty.
  7. Bill: "Add bill" until P3, then "Scan bill". Copied to app storage.
  8. "Next oil change" row shows the next due odometer using the vehicle interval, "Worked out for you". It also shows the next date for date-limited parts ("Next in about 6 months").
  9. Save with no job selected shows "Pick at least one job" and keeps the screen. Save writes a `Visit`, adds an `OdometerReading` when km exceeds the latest, recomputes pings, and if the visit includes a service job marks the Adulting chore of kind `service` done by id.
  10. Edit mode shows "Edit car work" with a Delete action and confirm.
  11. Offline: fully local.
  12. Notifications: recomputes part pings (CarPart R7). No new kind in P1 (kind `refill`), `car` in P4.
  13. Accessibility: chips selected state announced "Engine oil, selected". 44 targets. Count label "Done today. 2 picked" is a live region.
  14. Edge: visit dated before the oldest one sorts correctly by date then km (`car/store.ts:62`). Same-day visits allowed. Leap day. Future date rejected. Km 0 rejected. Huge totals format with locale grouping.
- Data model:

```ts
type Job = 'Engine oil' | 'Oil filter' | 'Wipers' | 'Tyres' | 'Battery' | 'Brake pads' | 'AC filter' | 'Full service' | 'Wash' | 'Other'
type VisitJob = { job: Job, label?: string, price?: Money, note?: string }
type Visit = Meta & {
  vehicleId: string, date: string, approx?: boolean, odometer: number,   // vehicle unit
  garage?: string, total?: Money, jobs: VisitJob[], billId?: string,
}
```

- Dependencies: car store, home store (`markDone` by id), datetimepicker, `expo-document-picker`, `expo-file-system`, P3 ML Kit scanner.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| STASH-CarLogAdd-01 | P1 | component | Opened with part "Wipers" | Render | Only Wipers selected (R1) |
| STASH-CarLogAdd-02 | P1 | component | Opened with `visitId` | Render | Title "Edit car work", fields filled, Delete visible (R1, R10) |
| STASH-CarLogAdd-03 | P1 | component | Engine oil picked | Render | Oil filter not selected, chip "Add oil filter too" shown (R2) |
| STASH-CarLogAdd-04 | P1 | component | Full service picked | Save with default | Oil and filter get logged too, unticking leaves them out (R2) |
| STASH-CarLogAdd-05 | P1 | component | Date picker | Pick tomorrow | Rejected (R3, R14) |
| STASH-CarLogAdd-06 | P1 | component | "Only the month" on | Save | `approx` true (R3) |
| STASH-CarLogAdd-07 | P1 | component | Last visit at 37,000 | Enter 36,000 | Warning, save after confirm (R4) |
| STASH-CarLogAdd-08 | P1 | component | Latest reading 42,180 | Enter 60,000 | "Sure?" prompt (R4) |
| STASH-CarLogAdd-09 | P1 | unit | Last time total 2,450 | Open and save with Paid untouched | `total` undefined (R5) |
| STASH-CarLogAdd-10 | P1 | unit | Per-job 2,000 and 450 typed | Save | Total is 2,450, jobs carry their own prices (R5) |
| STASH-CarLogAdd-11 | P1 | unit | Total typed, no split | Save | No job price invented (R5) |
| STASH-CarLogAdd-12 | P1 | component | Garage empty | Save | `garage` undefined, no "Garage" string saved (R6) |
| STASH-CarLogAdd-13 | P1 | unit | Picked bill in cache | Save | File copied to app storage (R7, F1) |
| STASH-CarLogAdd-14 | P1 | unit | Engine oil, interval 6,000, odo 37,000 | Render next row | "43,000 km" (R8) |
| STASH-CarLogAdd-15 | P1 | unit | Vehicle in miles with 5,000 mi interval, odo 12,000 | Render next row | "17,000 mi" (R8, U1) |
| STASH-CarLogAdd-16 | P1 | component | No job | Save | "Pick at least one job", still on screen (R9) |
| STASH-CarLogAdd-17 | P1 | unit | Full service logged, chore of kind service renamed | Save | Chore marked done by id (R9) |
| STASH-CarLogAdd-18 | P1 | unit | Km above latest reading | Save | New `OdometerReading` added (R9) |
| STASH-CarLogAdd-19 | P1 | unit | Visit logged | Save | Pings for remind-on parts recomputed (R9, R12) |
| STASH-CarLogAdd-20 | P1 | component | Delete in edit mode | Confirm | Visit removed, undo shown (R10) |
| STASH-CarLogAdd-21 | P1 | component | Chips | A11y audit | Selected state announced, 44 targets (R13) |
| STASH-CarLogAdd-22 | P1 | unit | Visits on 2026-03-01 at 100 km and 2026-02-29 invalid | Sort and validate | Leap day invalid in 2026, valid in 2028, sort by date then km (R14) |
| STASH-CarLogAdd-23 | P1 | e2e (Playwright) | Car added | Log Engine oil and Wipers with total 3,000 | CarCheck rows update, history shows visit total (R9) |
| STASH-CarLogAdd-24 | P3 | e2e (Maestro) | Scanner available | Tap Scan bill | Scanner opens, visit saved with bill (R7) |
| STASH-CarLogAdd-25 | P1 | component | No job, no odometer | Save | Buzz once, nothing saved, red "Pick at least one job" and "Add the odometer" |

## Cross-feature contracts

### Shared decisions

These apply to every screen above. Screen requirements refer to them by tag.

**M1 Money and currency.** The app shows ₹ everywhere today (`home/dates.ts:108-112`, `GadgetAdd.tsx:67`, `SupplyAdd.tsx:66`, plus rupee copies in `glow/dates.ts:77`, `SalonAdd.tsx:67`, `SipAdd.tsx:58`).
- Store money as `Money = { minor: integer, currency: ISO 4217 }`. No floats. Unknown is `undefined`, never 0.
- `settings.currency` defaults from `expo-localization` (`getLocales()[0].currencyCode`) with INR fallback only when the region is IN. The user can change it in Settings. New records take the current setting. Old records keep their own currency, so a trip abroad stays right.
- Format with `Intl.NumberFormat(locale, { style: 'currency', currency })`. Indian grouping appears only for `en-IN`. `formatMoney(m)` and `parseMoney(text, currency)` live in `src/lib/format.ts` (P1 owner of `src/lib` adds it, features only import it, per CLAUDE.md).
- Parse by the locale's decimal separator. Accept at most the currency's fraction digits (JPY 0, INR 2, KWD 3).
- Totals sum only within one currency. Mixed totals list each currency. No exchange rates.
- Migration v1 to v2: every legacy rupee integer `n` becomes `{ minor: n * 100, currency: 'INR' }` since the app only ever showed rupees.
- Demo seed stays in INR and says so.

**U1 Distance units.** Car check is km only today (`car/store.ts:11-19,122,138,149`).
- `settings.distanceUnit` is `'km' | 'mi'`, default from `expo-localization` `measurementSystem` (`metric` gives km, `us` and `uk` give mi), overridable in Settings. Each `Vehicle` has its own `unit`, copied from the setting when created.
- Intervals are stored in the vehicle's unit. Default intervals per unit: oil 6,000 km or 5,000 mi, oil filter 12,000 km or 10,000 mi, tyres 40,000 km or 25,000 mi, brake pads 25,000 km or 15,000 mi. Month intervals do not change.
- Odometer values are stored as entered in the vehicle unit. Changing the unit asks to convert (1 mi = 1.609344 km), rounds odometers to whole units and intervals to the nearest 500, and records the conversion.
- Format with `Intl.NumberFormat(locale, { style: 'unit', unit: 'kilometer' | 'mile' })`. Verify Hermes support in P1, fall back to `${n} km`.
- Supply sizes ("1 kg", "100 ml") are free text and never converted.

**L1 Locale and dates.**
- Dates are local ISO days (`'YYYY-MM-DD'`). Format with `Intl.DateTimeFormat(locale)`. The English month arrays in `home/dates.ts:6` are removed.
- App copy stays English in this group. Date, number and currency follow the device locale.
- Reminders fire at 9:00 local by default. On app resume, compare the stored time zone to the current one and reschedule when different.
- `useToday()` hook re-renders at local midnight. DST is safe because days are calendar days and `daysBetween` rounds (`dates.ts:44-46`), keep that and test it.

**S1 Refills to the shopping list.** Today there is no link. `supplies/store.ts` imports nothing from lists, `ShopItem` has no source field (`src/features/lists/store.ts:7`), the `Add to list` button just navigates (`SupplyItem.tsx:43`).
- Lists store change (owned by the lists group, requested here): `ShopItem` gains `source?: { kind: 'supply', id: string }`, `lastPrice?: Money`. New action `addFromSupply(supplyId: string): 'added' | 'exists'` and selector `useOnList(supplyId)`. De-dupe: only one open item per `source`.
- Aisle: add `Pantry`, `Personal care`, `Pooja` to `AISLES`, mapped from `Supply.seg` (Groceries gives Pantry, Smell good gives Personal care, Pooja kit gives Pooja). The note on the item is "Last ₹180 at Lulu".
- "Remind me" on a supply does all three: puts the item on the list, schedules one ping (kind `refill`), writes the Inbox row when the ping is delivered. "Add to list" does only the first.
- Ticking a sourced item in Lists shows a snackbar "Bought Toor dal? Log it" with action "Log it" opening the supplies `LogBuySheet` (price prefilled as placeholder). If ignored, the item stays ticked and the supply is unchanged.
- Any `logBuy` (from the sheet, SupplyItem or Lists) removes the open list item for that supply, cancels the nag and pings, and clears `reminder`.
- Removing a list item by hand does not touch the supply. Deleting a supply turns its list items into plain items (drops `source`).
- `Supply.reminder` and "On your list" are derived: `reminder` from a live ping id, "On your list" from `useOnList`.
- Grocery trips are derived from purchases (same store and date, at least two), not stored.

**F1 Files.** Bills, photos and documents picked from the phone are copied to the app document directory (`expo-file-system`) and the record stores that path. The cache copy made by `copyToCacheDirectory: true` (`home/device.ts:21`) is not kept. `Attachment` records own them (see GadgetAdd). P4 adds backup. P2 uploads encrypted.

**P-kinds Ping kinds.** Resolved by D12. From P1 supplies use `refill`, gadgets `gadget`, home care `home`, car `car`. Requests carry `{ to, params: { id } }` and the engine passes `params` into `go()`. The `pings` v2 migration copies the old `refill` value into the three new kinds.

**M-meta Record meta.** Every record carries `Meta` (`id`, `createdAt`, `updatedAt`, `deletedAt`). Deletes set `deletedAt`. Lists hide deleted records. The store bumps `updatedAt` on every write. Purchases, services, visits, odometer readings and attachments are their own records so sync (P2) is per record.

### Reads from other groups

| Reads | From | How |
| --- | --- | --- |
| Settings currency, distance unit, name | Settings (`src/lib/settings.ts`) | `useSettings` selectors (new fields `currency`, `distanceUnit`, `locale`) |
| Ping on and off per kind | `src/lib/notify.ts` | `usePings.getState().on[kind]` (`home/device.ts:49`) |
| Inbox write | `src/lib/inbox.ts` | `useInbox.push` (`supplies/store.ts:126`) |
| Vault documents of type car | Vault store | `useVault` selector `carDocs` (for the PUC and insurance row) |
| Demo switch | Settings | `settings.demo` and each store's `seed()` and `empty()` (REVIEW S1) |

### Writes to other groups

| Writes | To | How |
| --- | --- | --- |
| Shopping list item with `source` | Lists store (`src/features/lists/store.ts`) | `addFromSupply` (S1) |
| Inbox row on ping delivery | Inbox | `push({ kind: 'refill', ... })` |
| Ping requests with `to` and `params` | Notify engine (`src/lib/notify`) | Planners for `refill`, `gadget`, `car`, `home` registered with `registerPlanner` (D11, D12) |

### Numbers owned here but shown elsewhere (flag)

- `src/app/stash.tsx:22` shows `gadgetCount`, `:23` `lowCount`, `:24` chores plus warranties, `:28-33` a Handle this list that ignores this group. These must read the stats layer (P1): `gadgetCount()`, `lowSupplies()`, `carPartsDue()`, `choresDue(days)`, `warrantiesEnding(days)`, `gadgetsMissingBill()`.
- Today and the morning Brief should show "Kesar is low" and "PUC in 6 days". Not present today. P1 adds them through the same selectors.
- `src/lib/inbox.ts:30` seeds a refill row for an item that does not exist. Delete the seed when demo is off (Inbox group).
- Report and recap (`Report.tsx`) may use `lowSupplies` and `carPartsDue`. No code reads them today.

### Stats layer selectors (this group's part of REVIEW S3)

```ts
gadgetCount(): number
gadgetsMissingBill(days = 365): Gadget[]
warrantiesEnding(days: number): { gadgetId?: string, warrantyId?: string, name: string, until: string }[]
lowSupplies(seg?: Seg): Supply[]
choresDue(days: number): Chore[]
carPartsDue(vehicleId?: string): PartStatus[]
nextCarService(vehicleId?: string): { part: string, line: string } | null
```

## Phase plan

Each task is under a day. Tests listed by ID prefix.

### P1 Make it real

1. Add `src/lib/format.ts` with `formatMoney`, `parseMoney`, `formatDay`, `formatDistance` and `useToday`. Tests: GadgetAdd-04 to 06, Gadgets-13, SupplyItem-20, Home-17.
2. Add `currency` and `distanceUnit` to settings with locale defaults (`expo-localization`). Tests: CarCheck-03 to 05.
3. Store v2 migrations for money (`Money`), `Meta`, split purchases and visits into records. Tests: GadgetAdd-23, SupplyAdd-19, CarCheck-20, HomeAdd-20.
4. Add `empty()` and `seed()` to the four stores and wire the demo switch. Tests: Gadgets-02, Supplies-02, Home-02, CarCheck-01.
5. Add `src/lib/media.ts` and move all bill and photo picks to durable storage. Tests: GadgetAdd-19, HomeAdd-08, CarLogAdd-13.
6. Replace `DateSheet` steppers with the native date picker in the four stores' forms. Tests: GadgetAdd-09, HomeAdd-04, CarLogAdd-05.
7. Money input component with locale parsing. Tests: GadgetAdd-04 to 08, SupplyAdd-10, SupplyAdd-17.
8. Empty states and "gone" states for all list and detail screens, remove first-item fallbacks. Tests: Gadgets-01, GadgetItem-01, SupplyItem-01, GadgetAdd-14, SupplyAdd-15, HomeAdd-16, CarPart-01.
9. Delete with confirm and undo on gadgets, supplies, purchases, chores, visits. Tests: Gadgets-09, Gadgets-10, Supplies-14, SupplyItem-09, Home-13, CarPart-15, CarLogAdd-20.
10. Gadget warranty rewrite (optional date, no past schedule, switch row, expired state). Tests: GadgetAdd-01 to 03, 11 to 13, GadgetItem-07 to 09.
11. Gadget photo viewer, photo delete, second tile fix, bill honesty. Tests: GadgetItem-04 to 06.
12. Gadget service log. Tests: GadgetItem-10.
13. Supplies: purchases as records, "Bought it" sheet, learned pace as median, `lastsManual`. Tests: SupplyItem-06, 07, 08, 11, 17 to 19.
14. Supplies: `LogBuySheet` and edit or delete purchase. Tests: SupplyItem-09.
15. Shopping list link S1 (lists store change plus supplies). Tests: Supplies-07, 08, 10, 11, SupplyItem-05, SupplyAdd-03, SupplyAdd-18.
16. Remind rewrite: one ping with snooze cap, no Inbox row until delivery, permission handling. Tests: SupplyItem-12 to 15.
17. Notification params and `_layout` pass-through, wrong-item bug fix. Tests: GadgetItem-13, SupplyItem-14.
18. Supplies header and tab counts from stats, derived grocery trips. Tests: Supplies-03, 04, 12, 13.
19. Chores: `kind`, `ChoreLog`, Done action, id links, no past ping. Tests: Home-07 to 09, 12, 14, HomeAdd-09, 12, 13, 20.
20. HomeAdd: repeat picker, note field, gadget link, next due full date, delete. Tests: HomeAdd-01 to 03, 05, 10, 14.
21. Home screen derived warranties and honest car row. Tests: Home-03, 04, 10, 11.
22. Vehicle record, add car flow, no default Swift. Tests: CarCheck-02, 06, 07, 20.
23. Dated odometer readings, pace from readings, jump prompts. Tests: CarCheck-08 to 11.
24. Editable intervals, unit defaults, remove "5W-30". Tests: CarPart-05, 07, 08, CarLogAdd-14, 15.
25. Car reminders recompute on every log and reading. Tests: CarPart-10 to 13, CarCheck-17, CarLogAdd-19.
26. CarLogAdd rewrite: no invented prices, suggest chips, validation, edit mode. Tests: CarLogAdd-01 to 12, 16 to 18.
27. Car row in Adulting and PUC and insurance row from chores. Tests: CarCheck-15, 16, Home-12.
28. Stats selectors and Stash wiring. Tests: Home-18, Supplies-03, Gadgets-03.
29. Accessibility pass on all eleven screens. Tests: Gadgets-12, GadgetItem-17, GadgetAdd-20, Supplies-15, SupplyItem-16, SupplyAdd-16, Home-15, HomeAdd-18, CarCheck-18, CarPart-16, CarLogAdd-21.
30. Playwright web flows for add gadget, add supply, add chore, add car. Tests: GadgetAdd-21, SupplyAdd-18, CarLogAdd-23, CarPart-18.
31. Maestro flows for notification tap, permission denial. Tests: GadgetItem-13, SupplyItem-14, SupplyItem-15, GadgetAdd-17, 18, CarPart-12, HomeAdd-17.

### P2 Accounts and squad

1. Per-record sync for `gadgets`, `gadget_services`, `attachments`, `supplies`, `purchases`, `chores`, `chore_logs`, `warranties`, `vehicles`, `odometer_readings`, `visits` using `Meta` and last-write-wins. Tests: sync convergence suite (shared, owned by the sync group) with fixtures from this group.
2. Encrypt `Attachment` blobs and records before upload. Tests: shared encryption suite plus a fixture per record type.
3. Shared shopping list link: if the list is shared in a squad (squad group), sourced items sync without leaking supply ids. Open question.
4. Tombstone handling: `deletedAt` records not shown after sync. Tests: sync suite.

### P3 Phone data

1. ML Kit document scanner for bills in GadgetAdd, CarLogAdd, HomeAdd. Tests: GadgetAdd-22, CarLogAdd-24.
2. OCR on a bill to prefill price, store and date (suggest only). Tests: new, owned by P3 task.
3. `expo-sharing` open bill and share, `expo-print` export of a gadget sheet and car service history as PDF. Tests: GadgetItem and CarPart e2e (Maestro) for open and share.
4. Barcode scan to add a supply (name from a lookup, optional). Tests: new.
5. Home widget row "Low: Kesar" and "PUC in 6 days". Tests: shared widget suite.

### P4 Quality

1. Move date and money helpers to `src/lib` and delete `src/features/stash/dates.ts`, `src/features/glow/dates.ts` rupee copy and the Indian `group()`. Tests: lint rule banning literal `₹` outside `src/lib/format.ts`.
2. (Moved to P1 by D12) Ping kinds `gadget`, `car`, `home`. Tests: PLATFORM-Notify-17, START-Pings-15.
3. Unit tests: `level`, `learnedPace`, `status`, `pace`, `addMonths`, `dueLabel`, `parseMoney`. Tests: the unit rows above plus property tests for leap day and DST.
4. Raise `InputTrail` and the Remind pill to 44. Tests: a11y audit across screens.
5. Virtualised lists for gadgets and supplies. Tests: Gadgets-14, Supplies-18.
6. Backup and restore JSON includes all records and attachment files. Tests: backup round trip (shared).
7. Soft-delete purge after 30 days. Tests: new.
8. Error states for hydrate failure and file copy failure. Tests: new.
9. Exact alarm check on Android 14 for reminders here, fallback message. Tests: Maestro.
10. Time zone change reschedule on resume. Tests: GadgetItem-18 extended.

## Open questions

1. Warranties that are not gadgets (washing machine): add a "Warranty" option to the "For" pills in HomeAdd (changes the artboard) or add a separate form?
2. Currency default: from the device region, or ask once in onboarding? Show a currency picker in onboarding or only in Settings?
3. Miles: confirm default from the device measurement system and per-vehicle override.
4. More than one vehicle in P1 (bike plus car) or one vehicle until P2?
5. Should low supplies auto-add to the shopping list without a tap (a Settings switch, default off)?
6. Copy language: English only for now, or plan for translations before P2?
7. Should the Refill radar note stay word for word given the behaviour now matches it? The artboard wins unless the owner approves a change.
8. Are gadget service logs in scope for P1, or hidden until P3?
