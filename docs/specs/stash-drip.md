# Stash: the drip, lists and vault (group `stash-drip`)

## Summary

This group is the "things you own and need to find" half of Stash. Things is the tab root. The drip (Wardrobe, ClothPhotos, ClothAdd, ClothItem, Outfit, FitAdd) tracks clothes and outfits. Lists and Packing hold shopping, wishlist and trip checklists. The vault (Vault, DocAdd) holds identity documents, tickets and policies behind a biometric check.
Today every screen is built, matches its artboard and the local logic runs. But a new user opens someone else's life: 18 clothing pieces, a Mumbai trip, a flight, a passport and a driving licence they never added. The vault stores no encrypted bytes, does not block screenshots, locks on a fixed 5 minute timer and its "Export now" shares a text list and calls it a backup. Several counts on Things are fixed or come from other features.
This spec makes the group honest in P1 (empty first run, real pickers, no fake copy), adds vault encryption, FLAG_SECURE, auto-lock and encrypted export in P1 and P3, links packing to wardrobe and vault in P2 and P3, and adds tests and shared helpers in P4.

Files read for this spec: `src/app/{stash,Wardrobe,ClothPhotos,ClothAdd,ClothItem,Outfit,FitAdd,Lists,ListAdd,Packing,Vault,DocAdd}.tsx`, `src/features/{stash,wardrobe,lists,vault}/*`, `src/lib/{store,settings,gate,notify}.ts(x)`, `src/app/QuickAdd.tsx`, `app.json`, `package.json`, the artboards for Things, Vault, DocAdd, Packing and Lists.

---

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Test prefix is `DRIP` (D2).
- Kinds are `vault`, `wardrobe` and `packing` (D12), not `docs` and `laundry`. They exist from P1. The laundry and packing planners ship when this spec says.
- No record keeps a notification id (D11). Photos and documents go through `src/lib/media.ts` (D20).
- Selector names map to F5.1 ids (`wardrobe.inWash`, `trips.next`, `vault.expiringSoon`). Lists exposes `lists.onList` and the `addFromSupply` action for STASH S1.

## Absurd or funny today

1. **A stranger's wardrobe is yours.** A fresh install shows "The drip, 26 pieces" with a navy bomber, 30 wears on white sneakers and a "Grey shirt" already in the wash (`src/features/wardrobe/store.ts:81-103`, seeded at `:115`). Why bad: the user did not buy these, and every stat that follows is fiction. Fix: empty first run, seed only behind the demo switch. Phase: P1.
2. **A passport you never scanned.** The vault opens with Passport, Driving licence, Health insurance, Car PUC and a Delhi to Mumbai flight, none with a file (`src/features/vault/store.ts:41-47`, used at `:67`). Why bad: it looks like the app knows the user's identity documents, and "Passport until 2031" is a lie in a security feature. Fix: empty vault, demo seed only. Phase: P1.
3. **"Backup 6 days ago" for a backup that never happened.** `lastBackup` is seeded to 2 December (`vault/store.ts:68`) and rendered by `agoText` (`Vault.tsx:136`). Why bad: a user who never exported sees reassurance. Fix: `lastBackup` is `null` until a verified export, copy "Never backed up". Phase: P1.
4. **"Export now" shares a plain text list and stamps the backup date.** `exportNow` calls `shareText('Betterish vault', vaultText(docs))` and then `markBackup()` (`Vault.tsx:112`). The text holds doc names and expiry, no files (`vault/store.ts:122-124`). `Share.share` does not tell us the user saved anything. Why bad: the user thinks documents are backed up. The card says "Photos and documents live only on this phone" (`Vault.tsx:137`), which is true and so the backup claim is worse. Fix: encrypted `.betterishvault` file written to a location the user picks, verified, then stamped. Phase: P3.
5. **The vault stores no ciphertext.** Documents are plain JSON in AsyncStorage (`src/lib/store.ts:9-17`) and the scan is a bare cache uri (`DocAdd.tsx:53,56-59`). Anyone with a file manager on a rooted phone or an adb backup reads the passport. Fix: AES-256-GCM files and an encrypted metadata store. Phase: P1.
6. **Your passport scan lives in the cache folder.** `takePhoto` returns the ImagePicker cache uri (`stash/parts.tsx:30-31`) and `pick` uses `copyToCacheDirectory: true` (`DocAdd.tsx:56`). Android clears cache when storage runs low. Why bad: the one copy of a document can vanish, and the original also stays in the gallery picker path. Fix: copy into app document storage, encrypted, then delete the source. Phase: P1.
7. **No screenshot block, no hidden recents.** There is no `FLAG_SECURE` or `expo-screen-capture` anywhere (`package.json`, grep). The app switcher shows the passport. Fix: block capture on every vault screen. Phase: P1.
8. **Auto-lock is a fixed 5 minute stopwatch, and leaving the app does not lock it.** `OPEN_MS = 5 * 60_000` (`vault/lock.ts:6`) and there is no AppState listener in `lock.ts`. Why bad: open the vault, switch to WhatsApp, hand your phone over at minute 4, the vault is still open. Fix: lock on background and on leaving the screen, configurable timer. Phase: P1.
9. **A phone with no screen lock gets an open vault.** `lock.ts:42` sets `until` open on `not_enrolled`, `passcode_not_set` and `not_available`. The comment says "let it open". Why bad: a security screen that shrugs. Fix: refuse to store files until the phone has a screen lock. Phase: P1.
10. **The web build opens the vault with no check** (`lock.ts:35-38`). Fine for a preview, but the "Locked" card says "Tap to open." and the web user has real files. Fix: web shows a "Vault needs the Android app" card and stores nothing. Phase: P1.
11. **The vault pops the biometric prompt before the user asks.** On mount `unlock()` runs if closed (`Vault.tsx:95`). Cancel it and you land on a locked card whose only button asks again. Fine, but it also fires on every visit even when you only wanted the Backup card. Fix: prompt on mount once, then on button. Phase: P1.
12. **A fake "Lock" row.** DocAdd shows `Lock: Fingerprint` as a row with no `onPress` (`DocAdd.tsx:125`). It looks like a setting. It is a label. Fix: make it a real per-document "Require unlock to view" toggle or remove it. Phase: P1.
13. **A blank ID is named "Passport".** `name.trim() || (type === 'ID' ? 'Passport' : type)` (`DocAdd.tsx:83`). Why bad: the user saves a driving licence photo with no name and the app calls it Passport. Fix: block save with a one line error. Phase: P1.
14. **Date stepper for a passport expiry.** Month, Year and (for tickets) Day each get a minus and a plus (`DocAdd.tsx:18-34,117-123`). To reach a passport expiring in 2035 you tap plus ten times. Also `setMonth` on 31 January plus one month lands in March (`DocAdd.tsx:67`). Fix: real date and time picker. Phase: P1.
15. **A ticket reminder defaults to "6 months before".** `remind` starts at `REMIND[2]` for every type (`DocAdd.tsx:47`). A flight in 12 days then schedules nothing (`vault/store.ts:55` returns null when past) and says nothing. Fix: defaults per type, and a visible "No reminder, the date is too close" line. Phase: P1.
16. **Expired documents sit under "Handle this" forever.** `isSoon` is `daysUntil <= 30`, which includes every negative number (`vault/store.ts:101`), and Stash lists all of them (`stash.tsx:28`). A 2019 insurance shows "Expired" on the home of Stash until deleted. Fix: separate "Expired" state with a Renew action and a dismiss. Phase: P1.
17. **Expiry alerts show the document name on the lock screen.** `title: "${d.name} expires soon"` (`vault/store.ts:58`). "Passport expires soon" is readable by anyone who sees your phone, and the name may hold a number. Fix: generic title by default. Phase: P1.
18. **The reminder is never rescheduled and cannot be edited.** There is no edit route for a document. Change the date and you must delete and re-add. Also `remove` cancels the notification (`vault/store.ts:75-80`) but never deletes the file. Fix: edit, reschedule, and secure-delete the file. Phase: P1.
19. **Vault reminders bypass the Pings switch and the Inbox.** `scheduleExpiry` calls `Notifications.scheduleNotificationAsync` directly (`vault/store.ts:57`). It uses no ping kind and nothing lands in Inbox, against SCOPE "Notifications". Fix: new `docs` ping kind, routed through `src/lib/notify`. Phase: P4 (kind) with P1 interim.
20. **"Background removed" and "Betterish cuts out the background. Sample photos."** `ClothAdd.tsx:84` and `ClothPhotos.tsx:70`. No segmentation exists. Fix: delete the lines now, bring them back with ML Kit. Phase: P1 then P3.
21. **A grid titled "Recent photos" of nine cartoon drawings, two pre-ticked.** `SAMPLE_CATS` and `useState(['s0', 's5'])` (`ClothPhotos.tsx:15,25,63`). Tap Next without touching anything and you add a "Navy bomber jacket" you never photographed. Fix: show the real gallery, nothing pre-ticked. Phase: P1 (own photos), P3 (gallery grid).
22. **The app names your jacket for you.** `GUESS` fills "Navy bomber jacket" and `save` falls back to it (`ClothAdd.tsx:16-22,51`). Fix: no guesses. Required name with an error line. Phase: P1.
23. **Jeans sizes are S to XXL.** `SIZES` is the only list for non-shoes (`wardrobe/store.ts:22`) while the seed uses `'32'` (`:95-97`). Open Edit on those jeans, tap Size, and it jumps to "S" (`ClothAdd.tsx:109`). Fix: waist sizes for Jeans. Phase: P1.
24. **Size, count and season are tap-to-cycle rows.** `cycle(...)` (`ClothAdd.tsx:109-111`). "How many" stops at 6 and cannot go back. 12 pairs of socks are impossible. Fix: a picker sheet and a stepper with no cap below 99. Phase: P1.
25. **Two numbers for one jacket disagree.** Seed says sneakers have 30 wears and 3 fit checks (`wardrobe/store.ts:88`). White shirt says last worn 28 Nov (`:98`) but the first fit is dated today (`:106`). Fix: wears and last worn are derived from the fit log plus a "wore it" tap. Phase: P1.
26. **"Worn 3 times" on a fit seen once.** `times` is stored (`wardrobe/store.ts:106`) while `logFit` recounts as `before + 1` (`:129`). First real log of the same set says "Worn 2 times". Fix: derive `times` at read. Phase: P1.
27. **Delete a piece and your outfit history changes.** `remove` strips the id from every fit and deletes fits left empty (`wardrobe/store.ts:124`). The "Tap to delete" button (`ClothItem.tsx:79`) is two taps with no undo. Fix: soft delete with a 10 second Undo, history keeps a "(removed) piece" line. Phase: P1.
28. **Long-press deletes a shopping item.** `onLongPress: () => removeShop(i.id)` (`Lists.tsx:21-22`). No hint, no confirm, no undo. Wishlist rows do the same. Fix: swipe to delete with Undo, plus a visible hint. Phase: P1.
29. **Ticking a wishlist item silently moves it to Shopping.** The row's checkbox is always off and tapping runs `wishToShop` (`Lists.tsx:21`, `lists/store.ts:68-76`), which deletes the wish and files it under an aisle named "Wishlist" that does not exist in `AISLES` (`:3`). Fix: explicit "Move to shopping" action. Phase: P1.
30. **"Save as a template" goes to the shopping list.** `saveTemplate` then `go('Lists')` (`Packing.tsx:43`). No toast. And nothing in the app reads `templates`, so saving does nothing visible. Fix: confirm toast and a "Start from a template" entry. Phase: P1 (toast), P2 (use).
31. **Packing says "From your wardrobe" and "From your medicine cabinet" as plain text.** Rows are strings (`lists/store.ts:41-46`). "3 shirts" is not linked to any shirt. There is no way to add a trip or an item, and Packing only ever shows one trip (`Packing.tsx:24`). Fix: trips, add item, items link to pieces and documents. Phase: P1 (create), P2 (links).
32. **Stash counts that do not mean what they say.** "Shopping and wishlist" shows `shop.length`, including ticked items and excluding the wishlist (`stash.tsx:21,45`). "Packing, 1 trip" counts past trips (`stash.tsx:34,46`). "The vault, 5" counts tickets and expired documents (`stash.tsx:48`). Fix: shared stats selectors with stated meaning. Phase: P1.
33. **Two features own one trip.** The Mumbai trip is in Lists (`lists/store.ts:35`) and the Mumbai flight is in Vault (`vault/store.ts:42`). Neither knows the other. "Pack for Mumbai, 4 days left" and "Flight DEL to BOM" are separate rows. Fix: a trip owns its ticket by id. Phase: P2.
34. **The seed has Christmas-week dates baked in.** `'2026-12-14T00:00:00'` and `'2026-12-26T00:00:00'` (`lists/store.ts:38`, `vault/store.ts:43`). In January the demo shows "Expired" and "Pack for" nothing. Fix: demo seed uses dates relative to today. Phase: P1.
35. **Indian airports and Indian sizes for everyone.** `CITY` is mostly Indian codes (`vault/store.ts:111-113`), the seed uses DEL, BOM, PUC, "Dishwash", "Curd", "Ekadashi-era" kit names. A user in Berlin sees "Unknown code, no city". Fix: wider airport table and locale for sizes and currency-free copy. Phase: P3 (airport list) and P1 (seed only in demo).
36. **"Export" in the drip is a text share, SCOPE promises PDF or ZIP.** `shareText('The drip', wardrobeText(...))` (`Wardrobe.tsx:69`). SCOPE says PDF, or ZIP with photos and a list. The button label "Export" over-promises. Fix: label "Share list" now, real PDF and ZIP in P3. Phase: P1 label, P3 feature.
37. **Fit check logs only "now".** `logFit` uses `new Date()` (`wardrobe/store.ts:128`) and the header says "Today, 10 December" computed at render (`FitAdd.tsx:47`). You cannot log yesterday's outfit, and a screen left open past midnight lies. Fix: date picker, default today. Phase: P1.
38. **Save with nothing does nothing.** FitAdd with zero pieces just returns (`FitAdd.tsx:41`). ListAdd with a blank name just returns (`ListAdd.tsx:31`). No message. Fix: inline error and focus. Phase: P1.
39. **The "Retake" button on a screen with no photo.** `FitAdd.tsx:59`. Nothing has been taken. Fix: "Take photo" when empty, "Retake" after. Phase: P1.
40. **Laundry has no end.** `washUntil` is today plus 3 days (`wardrobe/store.ts:75,125`). No "Back from the wash" tap, no ping, and the row says "Back on Thursday" even for a week (`Outfit.tsx:13-17`). Fix: "Mark clean" action and optional ping. Phase: P1.

---

## Screens

### Things (`src/app/stash.tsx`)

- Purpose: Stash tab root. Shows what needs attention and links to every Stash feature.
- Works today
  - Reads vault, trips, shopping, gadgets, supplies, home and wardrobe stores (`stash.tsx:19-25`).
  - "Handle this" lists non-ticket documents within 30 days and trips within 14 days (`stash.tsx:13,28-32`).
  - Car papers route to Home, others to Vault (`stash.tsx:28`).
  - Whole group is hidden when empty (`stash.tsx:37-38`).
  - Trips use singular and plural in the trail (`stash.tsx:31,46`).
- Fake or broken today
  - "Shopping and wishlist" counts `shop.length` (done items included, wishlist excluded) (`stash.tsx:21,45`).
  - "Packing" counts every trip including past ones (`stash.tsx:34,46`).
  - "The vault" counts tickets, expired docs and unlocked-only data on the home screen (`stash.tsx:48`).
  - "Tech flex", "Refill radar" and "Adulting" counts come from other groups, computed inline (`stash.tsx:22-24`).
  - Expired documents never leave "Handle this" (`vault/store.ts:101`).
  - Document names show without unlock, so a passport name is visible on the tab root (`stash.tsx:28`).
  - No empty state when everything is empty. The screen is just a list of zeros.
  - The header has no sub line and does not show the bell count or the avatar through `TabHeader` props here (shared shell, owned elsewhere).
- Spec for real behaviour
  1. All counts come from `src/lib/stats.ts` selectors, none computed in JSX. Names: `stats.drip.pieces`, `stats.drip.inWash`, `stats.lists.toBuy` (unticked shopping items), `stats.lists.wishes`, `stats.trips.upcoming`, `stats.vault.docs`, `stats.vault.expiringSoon`, `stats.vault.expired`.
  2. Row trails: Tech flex `gadgets.count`, Refill radar `"{n} low"` or `"All stocked"` when 0, The drip `pieces` plus `"{n} in the wash"` only when n > 0 in the sub line, Shopping and wishlist `"{toBuy} to buy"`, Packing `"{n} trip"` or `"{n} trips"` counting upcoming only, `"No trips"` when 0, Adulting from `stats.home.dueCount`, The vault `"{n} docs"`.
  3. "Handle this" holds, in order: expired documents (title, trail "Expired"), documents within 30 days, trips starting within 14 days with unpacked items, ticks first. A trip with all items ticked drops out. Trail for a trip: `"Today"`, `"1 day left"`, `"{n} days left"`.
  4. Document rows show a generic title ("Document") until the vault has been unlocked this session, unless Settings "Show document names on Stash" is on (default off). When shown they use the stored name. Tapping routes to Vault (which then asks to unlock).
  5. Expired document row has a trail "Expired" and a swipe action "Dismiss" that sets `dismissedAt` until the next change of expiry.
  6. Empty first run: no "Handle this". Under "The drawer" each sticker tile shows its zero state. A single Note below the grid reads `Empty drawer. Start with the drip or the vault.`
  7. Loading: stores hydrate before first paint (Gate already waits on settings only, `src/lib/gate.tsx:21-26`). Each store's `hasHydrated` must be awaited, else show skeleton rows (3 grey bars, no spinner) for under 300 ms.
  8. Error: if a store's persist read fails, show the row with trail `"--"` and a Note `Could not read your {feature}. Pull down to retry.`
  9. Offline: no network dependency.
  10. Midnight rollover: the screen recomputes day-based trails on AppState `active` and at local midnight (one timer, cleared on unmount).
  11. Accessibility: each row `accessibilityRole="button"`, label `"{title}, {trail}"`. Trailing count never the only information (screen reader reads "The drip, 26 pieces"). Row min height 50 (already `Group`). Text scales with font size.
  12. Long names wrap, nothing truncates.
  13. DST and time zone: day counts use local calendar days via `daysUntil` (`src/features/stash/dates.ts:16-18`), not 24 hour blocks. Test across the DST change.
- Data model
  - No records owned here. It reads selectors only.
  ```ts
  type StashSummary = {
    pieces: number
    inWash: number
    toBuy: number
    wishes: number
    upcomingTrips: number
    docs: number
    docsExpiringSoon: number
    docsExpired: number
  }
  ```
- Dependencies: `src/lib/stats.ts` (P1 task from REVIEW), stores of gadgets, supplies, home (other groups), `expo-router`.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-Things-01 | P1 | component | Fresh install, all stores empty | Things renders | No "Handle this" section and the empty Note is shown |
| DRIP-Things-02 | P1 | unit | 3 shop items, 1 ticked, 2 wishes | `stats.lists.toBuy` runs | Returns 2 |
| DRIP-Things-03 | P1 | component | 3 shop items, 1 ticked | Things renders | Row trail reads "2 to buy" |
| DRIP-Things-04 | P1 | component | 1 past trip and 1 upcoming trip | Things renders | Packing trail reads "1 trip" |
| DRIP-Things-05 | P1 | component | Wardrobe with counts 2 and 3 | Things renders | Drip trail reads "5" and the label reads "The drip, 5 pieces" |
| DRIP-Things-06 | P1 | component | Doc expiring in 18 days | Things renders, vault never unlocked | Row title is "ID document" (its type, never the name), trail "18 days left" |
| DRIP-Things-07 | P1 | component | Same doc, setting "Show document names" on | Things renders | Row title is the real name |
| DRIP-Things-08 | P1 | component | Doc expired yesterday | Things renders | Row shows trail "Expired" |
| DRIP-Things-30 | P1 | component | Gadget warranty ends in 10 days, another in 6 months | Things renders | Handle this has "Pixel warranty" with "10 days left" opening the gadget, the far one has no row |
| DRIP-Things-31 | P1 | component | Document expiring in 18 days | Tap its Handle this row | Opens the Vault with that document's id, so it shows right after the unlock |
| DRIP-Things-09 | P1 | component | Expired row | User swipes Dismiss | Row leaves "Handle this" and stays in Vault |
| DRIP-Things-10 | P1 | component | Trip in 10 days, all items ticked | Things renders | No "Pack for" row |
| DRIP-Things-11 | P1 | component | Trip in 10 days, 1 item unticked | Things renders | Row "Pack for X", trail "10 days left" |
| DRIP-Things-12 | P1 | unit | Date is 28 March, trip is 30 March, DST starts 29 March | `daysUntil` runs | Returns 2 |
| DRIP-Things-13 | P1 | component | Time moves past midnight while open | Midnight timer fires | Trail drops "2 days left" to "1 day left" |
| DRIP-Things-14 | P1 | component | Store read throws | Things renders | Row trail "--" and the retry Note shows |
| DRIP-Things-15 | P1 | component | Font scale 2.0 and a 60 character title | Things renders | Title wraps, no text clipped |
| DRIP-Things-16 | P1 | e2e (Playwright) | Fresh web export | Open Stash | No stranger names, no sample counts |
| DRIP-Things-17 | P1 | component | Nothing in the drip, vault, lists or trips | Things renders | Note becomes a card with buttons Add a piece to the drip and Add a document |
| DRIP-Things-18 | P1 | component | A tile trail longer than the tile, such as All stocked | StickerGrid renders at a narrow width | The header row wraps: a long trail drops under the icon, never clipped or split mid-word |
| DRIP-Things-19 | P1 | component | ValueRow with a long value and an arrow | Row renders | Value and arrow share one box, the arrow never drops to its own line |
| DRIP-Things-17 | P1 | e2e (Playwright) | Add 1 piece, 1 shop item | Open Stash | Drip shows 1 and Shopping shows "1 to buy" |

### Wardrobe (`src/app/Wardrobe.tsx`)

- Purpose: "The drip". Browse clothes by type, copy or share the list, open Fit check.
- Works today
  - 2 column tiles per type with piece totals and a photo or drawing (`Wardrobe.tsx:49-65`).
  - "Other" tile only when used (`:30`).
  - Tap a tile to list items of that type, tap again to clear (`:52-54`).
  - Copy for AI writes a prompt with items and 5 recent fits to the clipboard (`:35-39`, `wardrobe/store.ts:169-187`).
  - Tile accessibility label `"Jackets, 4"` (`:54`).
- Fake or broken today
  - With no type picked it lists only the newest item (`:32-33`). The empty state is a lone "Fit check" row.
  - "Export" is a plain text share (`:69`). SCOPE asks for PDF or ZIP.
  - Every row uses the same shirt icon (`:15,42`).
  - The "In the wash" count shows even if washUntil expired earlier because `inWash` is evaluated at render only (`:31`, `wardrobe/store.ts:142`).
  - No search, no sort, no filter by color or season.
  - No empty state at all.
  - Seeded 18 pieces (`wardrobe/store.ts:115`).
- Spec for real behaviour
  1. First run is empty. Header sub reads `"0 pieces"`, tiles show 0, the group below the tiles holds a single empty card: title `Nothing in the drip yet`, sub `Add a piece. Photo, name, done.`, button `Add a piece` to `ClothPhotos`.
  2. With a type picked, list all its items sorted by `lastWorn` then name, with search box above after more than 8 items. With no type picked, show "Worn least" (3 items not worn in 60 days, hidden if none) instead of one random newest.
  3. Row icon is the type's icon, or the thumbnail 40 by 40 if the piece has a photo.
  4. Row sub: `"M, black"`, plus `", {n} of them"` when count > 1, `"In the wash"` replaces it when washing.
  5. Fit check row trail: `"{n} in the wash"` or `"All clean"` derived from `stats.drip.inWash`, which treats an expired `washUntil` as clean.
  6. Copy for AI stays. Button shows "Copied" 2 seconds, and announces "Copied to clipboard" to the screen reader. The text lists name, type, color, size, count, season, brand, wash state, last worn, wears and five fits. Add a line `Ask me what to buy, not only what to wear.` is not added (no product copy changes).
  7. Rename "Export" to `Share list` in P1. In P3 add a menu "Share list", "PDF", "ZIP with photos". PDF via `expo-print`, ZIP via `expo-file-system` plus a small zip writer, both through `expo-sharing`. PDF has a cover line, a table per type with a thumbnail column, and a footer date. ZIP has `list.csv`, `list.md` and `photos/{slug}-{n}.jpg`. Cap the ZIP at 200 MB and show `That is a lot of photos. Export by type instead.` over the cap.
  8. Permissions: none for list. Photos need no permission to read because they live in app storage after P1 (see ClothAdd).
  9. Offline: all local. Share sheet works offline.
  10. Accessibility: tiles are `button` with `selected` state, label `"{Plural}, {n} pieces"`. Order for screen reader: header, Add, tiles, buttons, rows. Add button 44 by 44.
  11. Edge cases: 500 pieces (use `FlatList` for rows, tiles stay 5), long names wrap, count > 99 shows "99+" on the tile only, name with emoji ok, two pieces with the same name ok.
  12. Hide soft-deleted pieces (`deletedAt` set) everywhere.
- Data model: owned by this group, shared by Wardrobe, ClothPhotos, ClothAdd, ClothItem, Outfit and FitAdd.
  ```ts
  type Base = {
    id: string
    createdAt: string
    updatedAt: string
    deletedAt: string | null
  }
  type Cloth = Base & {
    name: string
    cat: 'Jacket' | 'Shirt' | 'Jeans' | 'Shoes' | 'Other'
    color: string
    size: string
    count: number
    season: 'Winter' | 'Summer' | 'Monsoon' | 'All year'
    brand: string
    photos: { id: string, file: string, w: number, h: number }[]
    washUntil: string | null
    boughtOn: string | null
    note: string
  }
  type Wear = Base & { clothId: string, at: string, fitId: string | null }
  type Fit = Base & {
    at: string
    occasion: string
    clothIds: string[]
    photo: string | null
    rating: 'Fire' | 'Solid' | 'Mid'
    sentToWash: boolean
    eventId: string | null
  }
  ```
  `wears`, `lastWorn`, `fitChecks` and `times` are derived from `Wear` and `Fit`, not stored (today they are stored at `wardrobe/store.ts:28-44,46-57`).
- Dependencies: `expo-print`, `expo-sharing`, `expo-file-system` (P3, not installed), `expo-clipboard` (installed), `stats` layer.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-Wardrobe-01 | P1 | component | Empty wardrobe | Screen renders | Empty card with "Nothing in the drip yet" and "Add a piece" shows |
| DRIP-Wardrobe-02 | P1 | component | Empty wardrobe | Tap "Add a piece" | Navigates to ClothPhotos |
| DRIP-Wardrobe-03 | P1 | unit | Items with counts 2 and 3 | `pieces()` runs | Returns 5 |
| DRIP-Wardrobe-04 | P1 | component | 5 items, no type picked | Screen renders | Shows tiles and the "Worn least" group, not one newest item |
| DRIP-Wardrobe-05 | P1 | component | Tile Jackets tapped | Tap again | Filter clears |
| DRIP-Wardrobe-06 | P1 | component | Item with washUntil yesterday | Screen renders | Not counted in the wash, Fit check trail "All clean" |
| DRIP-Wardrobe-07 | P1 | unit | Item soft-deleted | `pieces()` runs | Item not counted |
| DRIP-Wardrobe-08 | P1 | component | 9 items in a type | Type picked | Search box appears |
| DRIP-Wardrobe-09 | P1 | component | Tile with count 120 | Renders | Tile label reads "99+" and screen reader reads "120 pieces" |
| DRIP-Wardrobe-10 | P1 | component | Copy for AI tapped | Clipboard mocked | Text holds each item name, size and "in the wash" for washing ones, button reads "Copied" |
| DRIP-Wardrobe-11 | P1 | unit | `wardrobeText` with 0 items | Runs | Returns header only, no empty "Recent fits" |
| DRIP-Wardrobe-12 | P1 | component | Button label | Renders | Label is "Share list" |
| DRIP-Wardrobe-13 | P3 | unit | 3 items with photos | PDF html builder runs | Output has 3 rows and 3 img tags |
| DRIP-Wardrobe-14 | P3 | e2e (Maestro) | 3 items with photos | Share list, PDF | System share sheet opens with a `.pdf` |
| DRIP-Wardrobe-15 | P3 | e2e (Maestro) | 3 items with photos | ZIP with photos | Share sheet shows `.zip`, archive holds list.csv and 3 jpgs |
| DRIP-Wardrobe-16 | P3 | unit | Photos sum 250 MB | ZIP build starts | Refuses with the over-cap message |
| DRIP-Wardrobe-17 | P1 | component | Font scale 2.0, name 80 chars | Renders | Text wraps, tiles do not overlap |
| DRIP-Wardrobe-18 | P1 | component | Screen reader on | Focus tile | Label "Jackets, 4 pieces", state selected when on |

### ClothPhotos (`src/app/ClothPhotos.tsx`)

- Purpose: step 1 of 2 when adding a piece. Pick up to 4 photos of one piece.
- Works today
  - Take photo with camera permission check (`ClothPhotos.tsx:55`, `stash/parts.tsx:22-32`).
  - Files button opens the library for up to 4 (`:60`, `parts.tsx:35-38`).
  - New photos jump to the front, ticked (`:35-40`).
  - Selection caps at 4 (`:14,31`).
  - Next carries the draft to ClothAdd (`:42-50`).
- Fake or broken today
  - Nine cartoon drawings fill "Recent photos" (`:15,19,62-69`) and two are pre-ticked (`:25`).
  - The note says "Betterish cuts out the background. Sample photos." (`:70`).
  - At the cap, ticking a fifth silently drops the oldest (`:31`).
  - Cancel leaves the old draft in persisted state, and the draft holds uris in AsyncStorage (`wardrobe/store.ts:62-67`, `src/lib/store.ts:9-17`).
  - Picked uris point at the picker cache (`parts.tsx:30,36`), they may disappear.
  - Next with nothing selected does nothing and says nothing (`:47`).
  - Library pick needs no permission handling on denial. Android 13 uses the photo picker, so fine, but there is no message when it fails.
- Spec for real behaviour
  1. Remove all sample tiles. Section "Recent photos" shows the user's last 30 gallery images via `expo-media-library` only if permission is granted, else a single card `Pick from your photos` with a Files button (system photo picker, no permission).
  2. Nothing is pre-ticked. Next is disabled until at least 1 photo is ticked. Disabled state reads `Pick a photo` in the sub line.
  3. At 4 photos ticked, further taps are ignored and the sub line shows `4 is the max` for 2 seconds. No silent drop.
  4. Header sub: `"Step 1 of 2. {n} selected"` or `"Step 1 of 2. Pick photos"` (artboard copy kept).
  5. Note copy: `Pick up to 4 photos of one piece. Plain wall, good light.` Remove the cut-out and sample sentences. In P3, once ML Kit segmentation ships, add ` Betterish cuts out the background.` back.
  6. Taken or picked photos are copied to `documentDirectory/drip/{clothId}/{photoId}.jpg`, resized to 1600 px on the long side at JPEG quality 0.8 via `expo-image-manipulator` before they leave this screen. The draft holds `{ photoId, file }`, not picker uris.
  7. The draft is session-only (not persisted). Cancel deletes draft files from app storage.
  8. Camera denied: show Alert `Camera is off` with body `Allow camera access for Betterish in your phone settings.` and a button `Open settings` that calls `Linking.openSettings()`. Denied twice (cannot ask again) skips the prompt and goes straight to the Alert.
  9. Low storage (write fails): `Not enough space. Free some and try again.`
  10. Android back with a draft asks `Discard these photos?` Cancel, Discard.
  11. Accessibility: tiles `checkbox`, label `"Photo {n}, {date}"`, selected order read as "selected, 1 of 4". Camera and Files buttons at least 48 high.
  12. Large images (12 MP and up) resize off the JS thread, show the tile with a spinner overlay until done.
  13. HEIC and WebP files convert to JPEG.
- Data model: `DraftPhoto = { id: string, file: string, w: number, h: number }`. Session store only, no sync fields.
- Dependencies: `expo-image-picker` (installed), `expo-image-manipulator` (new), `expo-media-library` (new, optional), `expo-file-system` (new), `Linking`.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-ClothPhotos-01 | P1 | component | Screen opens | Renders | No sample tiles, nothing ticked |
| DRIP-ClothPhotos-02 | P1 | component | No photo ticked | Look at Next | Next is disabled and the sub line reads "Pick a photo" |
| DRIP-ClothPhotos-03 | P1 | component | 4 photos ticked | Tap a fifth | Still 4 ticked and "4 is the max" shows |
| DRIP-ClothPhotos-04 | P1 | component | Camera returns uri | Take photo | A tile appears first and is ticked |
| DRIP-ClothPhotos-05 | P1 | unit | Picker uri in cache | `savePhoto()` runs | File exists under `documentDirectory/drip/` and is at most 1600 px |
| DRIP-ClothPhotos-06 | P1 | unit | HEIC input | `savePhoto()` runs | Output is JPEG |
| DRIP-ClothPhotos-07 | P1 | component | Camera permission denied | Tap Take photo | Alert shows with "Open settings" |
| DRIP-ClothPhotos-08 | P1 | component | Camera can't ask again | Tap Take photo | No prompt, Alert shows directly |
| DRIP-ClothPhotos-09 | P1 | unit | Write throws ENOSPC | `savePhoto()` runs | Returns error "Not enough space" and no tile added |
| DRIP-ClothPhotos-10 | P1 | component | 2 photos ticked | Cancel | Draft files deleted |
| DRIP-ClothPhotos-11 | P1 | component | 2 photos ticked | Android back | "Discard these photos?" shows |
| DRIP-ClothPhotos-12 | P1 | component | 2 photos ticked | Next | Navigates to ClothAdd with 2 draft photos |
| DRIP-ClothPhotos-13 | P1 | component | Screen reader on | Focus ticked tile | Reads "Photo 1, selected, 1 of 4" |
| DRIP-ClothPhotos-14 | P1 | component | Note text | Renders | Contains no "Sample" and no "cuts out" |
| DRIP-ClothPhotos-15 | P3 | e2e (Maestro) | Gallery permission granted | Open screen | Grid shows 30 real recent photos |
| DRIP-ClothPhotos-16 | P3 | e2e (Maestro) | Segmentation on | Next | Preview shows a transparent background |
| DRIP-ClothPhotos-17 | P1 | e2e (Playwright) | Web file input | Pick a file, Next | ClothAdd opens with 1 photo |

### ClothAdd (`src/app/ClothAdd.tsx`)

- Purpose: step 2 of 2. Name and describe the piece. Also edits an existing piece when `id` is passed.
- Works today
  - Add and edit share one form (`ClothAdd.tsx:28-29,52-61`).
  - Save opens the new piece with back going to Wardrobe (`:57-61`).
  - Color swatches have 44 touch targets (`:99-100`).
  - Pills for type, size list switches for Shoes (`:46,91`).
- Fake or broken today
  - Guessed names and colors from the sample (`:16-22,35-40,51`).
  - "Background removed" caption (`:84`).
  - Size, how many and season cycle on tap (`:109-111`). Jeans get S to XXL (`:46`, `wardrobe/store.ts:22`).
  - Count max 6 (`:24`).
  - Only 7 colors (`wardrobe/store.ts:12-20`).
  - Edit replaces all photos at once (`:64-67`).
  - Save with no name makes `New jacket` (`:51`).
  - Default size `'M'` or `'9'` and season "Winter" for jackets are silently chosen (`:41,43`).
  - Shoe sizes are UK-ish numbers 6 to 11 only, no 12, no half sizes, no region label (`wardrobe/store.ts:23`).
  - Brand and name are free text with no length cap.
  - Back from edit goes to "ClothPhotos" per the header (`:70`), wrong when editing.
- Spec for real behaviour
  1. Name is required. Save with empty name shows `Give it a name.` under the field, focuses it, does not navigate. Trim spaces, cap 60 chars with counter at 50.
  2. No guessing. Defaults: type from the last piece added else "Shirt", size empty, count 1, season "All year", color none. Size is optional.
  3. Size opens a sheet. Shoes: region switch EU, UK, US with half sizes (EU 35 to 50, UK 2 to 14, US 4 to 15), store `{ system, value }` as a string like `"UK 9"`. Clothes by type: Shirt and Jacket XS to 4XL, Jeans waist 24 to 46 and optional length, Other free text.
  4. Count is a stepper with minus, number, plus. Range 1 to 99. Long press repeats.
  5. Season is a pill row (Winter, Summer, Monsoon, All year). Pills wrap on small widths.
  6. Color: the 7 swatches plus a "More" swatch that opens 24 named colors. Name stored with hex.
  7. Photos: tap a thumbnail to replace, long press to remove, plus tile to add up to 4 total. Edit never replaces all at once. Removing the last photo shows the drawing again.
  8. Remove the "Background removed" caption. Caption reads `"{n} photos"` or `"No photo yet"`. In P3 it reads "Background removed" only for photos that were cut.
  9. Header back label: `Back` to ClothPhotos when adding, `Cancel` to ClothItem when editing. Edit has no "Step 2 of 2".
  10. Unsaved changes: Android back or Cancel asks `Discard changes?` when the form is dirty.
  11. Save writes `createdAt` and `updatedAt`. Edit changes `updatedAt` only.
  12. Brand cap 40 chars. Note field (optional, multiline) added only if the artboard gains it. Do not add UI beyond the artboard without approval (CLAUDE.md "Follow the artifacts").
  13. Accessibility: swatch `radio` with color name label (already `:98`). Pills radio group. Name field label "Name". Save button 44 high. Error text linked via `accessibilityHint`.
  14. Edge: emoji in name, RTL name, name equal to an existing piece (allowed, no dedupe), save double tap (disable Save while writing).
- Data model: `Cloth` as in Wardrobe.
- Dependencies: `expo-image-manipulator`, `expo-file-system`, sizes table in `src/features/wardrobe/sizes.ts`.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-ClothAdd-01 | P1 | component | New piece, empty name | Tap Save | Error "Give it a name." shows and no item is saved |
| DRIP-ClothAdd-02 | P1 | component | Name "  Tee  " | Save | Stored name is "Tee" |
| DRIP-ClothAdd-03 | P1 | component | Name of 61 chars | Type | Input stops at 60 |
| DRIP-ClothAdd-04 | P1 | component | Draft with 2 photos | Open | Name field is empty, no guess |
| DRIP-ClothAdd-05 | P1 | component | Type Jeans | Open Size | Sheet shows waist 24 to 46 |
| DRIP-ClothAdd-06 | P1 | component | Type Shoes, region UK | Pick 9 | Stored size is "UK 9" |
| DRIP-ClothAdd-07 | P1 | unit | Shoe size converter | UK 9 to EU | Returns 43 |
| DRIP-ClothAdd-08 | P1 | component | Count 1 | Tap plus 98 times | Count is 99 and plus is disabled |
| DRIP-ClothAdd-09 | P1 | component | Count 1 | Tap minus | Stays at 1 |
| DRIP-ClothAdd-10 | P1 | component | Edit piece with size "32" and type Jeans | Open | Size row shows 32 |
| DRIP-ClothAdd-11 | P1 | component | 4 photos | Look at add tile | Add tile is hidden |
| DRIP-ClothAdd-12 | P1 | component | 2 photos | Long press one | One photo left |
| DRIP-ClothAdd-13 | P1 | component | Form dirty | Android back | "Discard changes?" shows |
| DRIP-ClothAdd-14 | P1 | component | Edit mode | Look at header | No "Step 2 of 2", back label "Cancel" |
| DRIP-ClothAdd-15 | P1 | component | Valid form | Tap Save twice quickly | One item saved |
| DRIP-ClothAdd-16 | P1 | component | Valid new form | Save | Opens ClothItem, back goes to Wardrobe |
| DRIP-ClothAdd-17 | P1 | unit | Add then edit | Compare | `updatedAt` changed, `createdAt` same |
| DRIP-ClothAdd-18 | P1 | component | Caption | Renders with 0 photos | Reads "No photo yet", never "Background removed" |
| DRIP-ClothAdd-19 | P1 | component | Screen reader | Focus swatch | Reads color name and selected |
| DRIP-ClothAdd-20 | P1 | component | Font scale 2.0 | Renders | Rows wrap, no overlap |
| DRIP-ClothAdd-21 | P1 | e2e (Playwright) | Fresh app | Add piece with name | Piece shows in Wardrobe tile count |
| DRIP-ClothAdd-22 | P3 | component | Segmentation done | Caption | Reads "Background removed" |
| DRIP-ClothAdd-23 | P1 | component | No name | Save | Buzz once, nothing saved, red "Give it a name.", clears when typed |

### ClothItem (`src/app/ClothItem.tsx`)

- Purpose: one piece with wear stats, laundry switch and entry to a fit check.
- Works today
  - Photo carousel or drawing (`ClothItem.tsx:56-64`).
  - Wear count, last worn and fit check count (`:67-69`).
  - Laundry toggle (`:74`) and "Worn with" from logged fits (`:75`, `wardrobe/store.ts:161-166`).
  - Missing id shows a "Gone" screen (`:37-43`).
  - Delete asks a second tap (`:47-52,79`).
- Fake or broken today
  - Opened with no id it shows the newest piece (`:35`). A bad link shows someone else's item.
  - Delete has no undo and rewrites outfit history (`wardrobe/store.ts:124`).
  - "Tap to delete" is the confirm (`:79`) and resets on nothing (no timeout).
  - Stats are stored numbers that disagree with the fit log in the seed (`wardrobe/store.ts:88,98,106`).
  - Laundry has no end date control. It silently runs 3 days (`:74`, `wardrobe/store.ts:75`).
  - "Worn with" opens Outfit (all fits), not this piece's fits (`:75`).
  - No way to say "wore it today" without a full fit check.
  - Photos carousel has no page dots, no pinch zoom.
  - `w` set from onLayout, the carousel renders nothing until layout (`:57`).
- Spec for real behaviour
  1. No `id` or unknown `id` shows the "Gone" screen. Never fall back to the newest piece. Copy: title `Gone`, Note `This piece is no longer in your drip.`, a button `Back to the drip`.
  2. Stats derive from `Wear` and `Fit` records: `wears = count of Wear`, `lastWorn = max(Wear.at)`, `fitChecks = count of Fit containing id`. Last worn shows `"{d} {Mon}"` in the device locale, or "Never".
  3. Add a button "Wore it today" (in the row group, no new artboard element if the owner declines, see Open questions) that writes a `Wear` with `fitId: null`. Disabled when a wear exists today. Long press on stats shows the last 10 wear dates in a sheet.
  4. Laundry row opens a sheet: `In the laundry` switch plus a date picker `Back on` (default today plus 3 days). Row value `"Yes, back {Thu}"` or `"No"`. Marking clean sets `washUntil = null`. If Pings "Laundry" is on, schedule a ping at 9:00 on the back date `{name} should be dry`.
  5. "Worn with" row opens Outfit filtered to this piece (`Outfit?piece=id`) and shows `"Nothing yet"` when none.
  6. Delete is a soft delete. `deletedAt = now`. A snackbar `Deleted {name}. Undo` stays 10 seconds on Wardrobe. Outfit history keeps the piece id and shows `{name} (removed)`. Purge photos 30 days after `deletedAt`.
  7. Confirm sheet for delete when the piece appears in 3 or more fits: `This piece is in {n} fits. Delete anyway?` Default cancel.
  8. Photo carousel: page dots when more than 1 photo, tap opens a fullscreen viewer with pinch zoom. Labels `"{name}, photo {i} of {n}"`.
  9. Handles layout: carousel uses `FlatList` with `onLayout` fallback to screen width so first frame is not blank.
  10. Accessibility: stats grid reads `"{n} wears, last worn {date}, {n} fit checks"` as one element. Buttons 64 high already (`:78-79`). Delete is not placed next to the primary button without a 12 gap.
  11. Edge: piece with 20 photos (cap 4 on add, but imported ones), name with 100 characters wraps in the header, laundry back date in the past marks clean on next open, leap day back date, time zone change keeps the same local date.
- Data model: `Cloth`, `Wear`, `Fit` as in Wardrobe.
- Dependencies: `expo-image`, `expo-notifications` via `src/lib/notify` (ping kind `wardrobe`, P1, D12), date picker (P1).
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-ClothItem-01 | P1 | component | No id param, 3 items exist | Open | Blank screen (the layout sends you to The drip), no error flash, no item shown |
| DRIP-ClothItem-02 | P1 | component | Unknown id | Open | "Gone" screen |
| DRIP-ClothItem-03 | P1 | unit | 3 Wear records | `stats.cloth(id)` runs | wears 3, lastWorn is the latest |
| DRIP-ClothItem-04 | P1 | component | No wears | Open | Last worn reads "Never", wears reads "0 wears" |
| DRIP-ClothItem-05 | P1 | component | 1 wear | Open | Reads "1 wear" |
| DRIP-ClothItem-06 | P1 | component | Piece with no wear today | Tap "Wore it today" | Wear count +1, button disabled |
| DRIP-ClothItem-07 | P1 | component | Wear exists today | Open | "Wore it today" disabled |
| DRIP-ClothItem-08 | P1 | component | Piece clean | Set laundry on with back date Fri | Row reads "Yes, back Fri" |
| DRIP-ClothItem-09 | P1 | component | Piece in laundry | Tap Mark clean | `washUntil` null, row reads "No" |
| DRIP-ClothItem-10 | P1 | unit | washUntil yesterday | `inWash()` runs | Returns false |
| DRIP-ClothItem-11 | P1 | component | Piece in 0 fits | Open | "Worn with" reads "Nothing yet" |
| DRIP-ClothItem-30 | P1 | component | Clean piece | Tap Wore it today, then To the wash on the toast | Toast "Tee: worn today.", then the piece is in the laundry |
| DRIP-ClothItem-31 | P1 | component | Piece in the wash | Tap Wore it today, then Mark clean | The wear is logged and the piece leaves the laundry |
| DRIP-ClothItem-12 | P1 | component | Piece in fits | Tap "Worn with" | Outfit opens filtered to the piece |
| DRIP-ClothItem-13 | P1 | component | Tap Delete | Look | Piece is gone and snackbar "Deleted {name}. Undo" shows |
| DRIP-ClothItem-14 | P1 | component | After delete | Tap Undo within 10 s | Piece is back with same id |
| DRIP-ClothItem-15 | P1 | unit | Piece with 2 fits, deleted | Read Outfit | Fit rows show "(removed)" and the fit stays |
| DRIP-ClothItem-16 | P1 | component | Piece in 3 fits | Tap Delete | Confirm sheet "This piece is in 3 fits" shows |
| DRIP-ClothItem-17 | P1 | unit | Deleted 31 days ago | Purge job runs | Photo files removed |
| DRIP-ClothItem-18 | P1 | component | 3 photos | Open | Dots show and first frame is not blank |
| DRIP-ClothItem-19 | P1 | component | Screen reader | Focus stats | One label with all three numbers |
| DRIP-ClothItem-20 | P1 | component | Name of 100 chars, font 2.0 | Open | Title wraps |
| DRIP-ClothItem-21 | P4 | unit | Laundry ping on | Back date set | Notification scheduled 9:00 on that date, cancelled on Mark clean |
| DRIP-ClothItem-22 | P1 | e2e (Playwright) | Add piece | Delete, Undo | Piece returns to the list |

### Outfit (`src/app/Outfit.tsx`)

- Purpose: "Fit check". Shows the latest outfit, history and what is in the laundry.
- Works today
  - Latest fit card with up to 3 pieces and "First time" or "Worn n times" (`Outfit.tsx:28-34`).
  - History list (`:38`) and laundry list with "Back on {weekday}" (`:39-40`).
  - Empty note `No fits yet. Tap + to log what you wore.` (`:36`).
- Fake or broken today
  - History rows are not tappable and cannot be edited or deleted (`:38`).
  - Piece count shown is capped at 3 (`:23`).
  - `place` is free text in seed ("Asha’s dinner") but the picker offers 4 fixed occasions (`wardrobe/store.ts:25,107`, `FitAdd.tsx:27`).
  - The `times` figure is stored, not derived (`wardrobe/store.ts:106,129`).
  - "Back on Thursday" is a weekday even a week out (`Outfit.tsx:13-17`).
  - Fit photo is saved (`FitAdd.tsx:42`) but never shown here (`:30-32` uses piece art).
  - There is no "last worn", "in laundry" or "worn to which event" view, though SCOPE lists "Outfit history: Last worn, in laundry, worn to which event".
  - Laundry rows open ClothItem, but no way to mark clean here.
- Spec for real behaviour
  1. Empty state: `No fits yet. Tap + to log what you wore.` stays (artboard copy), plus a button `Log a fit` to FitAdd.
  2. Latest card shows the fit photo if it exists, else up to 3 piece images, with `"+{n}"` chip for more.
  3. `times` derives from fits with the same sorted `clothIds` set. Label `First time` or `Worn {n} times`.
  4. History rows are tappable. Tap opens a sheet: date, occasion, pieces, rating, photo. Actions `Edit` (to FitAdd with `fit` param) and `Delete` (soft, Undo snackbar).
  5. History grouped by month once more than 20 fits. List virtualized.
  6. Laundry section: each row has a swipe or button `Mark clean`. Trail: `"Back today"` when due, `"Back {weekday}"` within 6 days, else `"Back {d} {Mon}"`.
  7. Filter by piece when opened with `?piece=id` shows `"Fits with {name}"` in the header sub and a clear button.
  8. "Last worn" tab or sort: add a segmented control `Fits`, `Last worn` only if the owner approves the artboard change (Open questions). Without it, `Last worn` lives on ClothItem only.
  9. Event link: a fit may store `eventId` from the Calendar feature (P2), shown as the occasion text when set.
  10. Accessibility: card read as `"{relDay}, {occasion}, {n} pieces, {times label}"`. Rows `button`. Plus button label "Log outfit" (already). 44 targets.
  11. Edge: all pieces of a fit deleted shows `(removed)` text, empty fit with no pieces never created, 1000 fits, date in other time zone shows the local calendar date of the stored instant, leap day.
- Data model: `Fit`, `Wear` as in Wardrobe.
- Dependencies: Calendar feature for `eventId` (P2), `FlatList`.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-Outfit-01 | P1 | component | No fits | Render | Note text and "Log a fit" show |
| DRIP-Outfit-02 | P1 | component | 1 fit with a photo | Render | Card shows the photo |
| DRIP-Outfit-03 | P1 | component | Fit with 5 pieces | Render | 3 images and "+2" chip |
| DRIP-Outfit-04 | P1 | unit | 2 fits with same pieces in different order | `timesWorn` runs | Returns 2 for both |
| DRIP-Outfit-05 | P1 | component | First fit of a set | Render | Reads "First time" |
| DRIP-Outfit-06 | P1 | component | History has 2 rows | Tap a row | Sheet with Edit and Delete opens |
| DRIP-Outfit-07 | P1 | component | Tap Delete in sheet | Look | Fit hidden and Undo snackbar shows |
| DRIP-Outfit-08 | P1 | unit | Delete fit | Read wears | Each piece's wear from that fit is removed |
| DRIP-Outfit-09 | P1 | component | Piece in laundry | Swipe Mark clean | Row leaves "In the laundry" |
| DRIP-Outfit-10 | P1 | unit | washUntil is today | `backText` runs | "Back today" |
| DRIP-Outfit-11 | P1 | unit | washUntil in 10 days | `backText` runs | "Back {d} {Mon}", not a weekday |
| DRIP-Outfit-12 | P1 | component | Opened with piece param | Render | Only fits with the piece, header sub "Fits with {name}" |
| DRIP-Outfit-13 | P1 | component | Fit uses a deleted piece | Render | Row text has "(removed)" |
| DRIP-Outfit-14 | P1 | component | 1000 fits | Scroll | List renders under 500 ms on mid device |
| DRIP-Outfit-15 | P1 | component | Screen reader | Focus card | Reads day, occasion, count, times |
| DRIP-Outfit-16 | P2 | component | Fit with `eventId` | Render | Occasion shows event title |
| DRIP-Outfit-17 | P1 | e2e (Playwright) | 2 pieces exist | Log a fit, open Fit check | Card shows the fit |

### FitAdd (`src/app/FitAdd.tsx`)

- Purpose: log what you wore today. Tag pieces, pick an occasion, optional photo, send to wash.
- Works today
  - Tag pieces from a grid, laundry pieces hidden unless preselected (`FitAdd.tsx:23-26`).
  - Preselect from a piece via `pre` (`:18,24`) and repeat the last fit by default (`:24`).
  - Photo from camera or library (`:59-60`).
  - Wash switch and rating cycle (`:65-70` region, rows) and save updates wears and wash (`wardrobe/store.ts:126-137`).
- Fake or broken today
  - Date is always now. Header "Today, {date}" computed at render (`:47`, `wardrobe/store.ts:128`).
  - Save with no pieces silently returns (`:41`).
  - "Retake" shows with no photo (`:59`).
  - Occasion has 4 fixed values and "Office" is preselected (`:27`, `wardrobe/store.ts:25`). A user who never works in an office gets "Office".
  - The last fit's pieces are pre-ticked, so Save logs yesterday's outfit again by habit (`:24`).
  - Wash switch defaults on and puts every worn piece (not shoes) in laundry for 3 days (`:28`, `wardrobe/store.ts:134`). Jeans and jackets are rarely washed after one wear.
  - "Rate the fit" cycles Fire, Solid, Mid (`:68`).
  - Photo uri comes from the picker cache (`parts.tsx:30`).
  - Empty wardrobe shows an empty grid with no hint.
- Spec for real behaviour
  1. Date row `Date` with a real date picker (default today, max today, min 1 year ago). Header sub shows the chosen date.
  2. Save with no pieces shows `Tag at least one piece.` under the grid and scrolls to it.
  3. Nothing pre-ticked unless opened with `pre`. A chip `Same as last time` fills the previous fit when tapped.
  4. Occasion pills: Office, Going out, Home, Event, plus `Other` that reveals a one line text field. No default selection. Save requires one (error `Pick where you wore it.`).
  5. Wash default is per type: Shirt and Other on, Jeans and Jackets off, Shoes off. User can flip. The switch row reads `Send worn pieces to the wash`.
  6. Wash length uses the piece's own `washDays` if set, else 3. Back date shown on ClothItem.
  7. Rating is a 3-pill row (Fire, Solid, Mid), default none.
  8. Photo button reads `Take photo` when empty, `Retake` when set. A `Remove` action appears when set. Photos saved to app storage, resized, as in ClothPhotos.
  9. Empty wardrobe: grid replaced with `Add a piece first.` and a button to ClothPhotos.
  10. Save writes a `Fit` and one `Wear` per piece at the chosen date, atomically (one store update). It increments nothing, stats derive.
  11. Backdated logging recomputes `lastWorn` as max date. Pieces added after the chosen date are not taggable (`createdAt` check, soft: show but warn `Added after this date`).
  12. Edit mode via `fit` param loads the fit, save updates it and rewrites its `Wear` records.
  13. Dirty form and back asks `Discard this fit?`.
  14. Accessibility: tiles `checkbox` with piece name (already `PickTile` label), live region announces `"{n} tagged"`. Save and photo buttons 48 high.
  15. Edge: 30 pieces tagged, a piece soft-deleted while the screen is open, photo write failing, midnight passing while open (date stays the chosen one), time zone change.
- Data model: `Fit`, `Wear`.
- Dependencies: date picker `@react-native-community/datetimepicker` (new, P1 per REVIEW), `expo-image-manipulator`, `expo-file-system`.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-FitAdd-01 | P1 | component | Empty wardrobe | Open | Shows "Add a piece first." |
| DRIP-FitAdd-02 | P1 | component | 3 pieces, no `pre` | Open | None ticked |
| DRIP-FitAdd-03 | P1 | component | Opened with `pre` | Open | Only that piece ticked |
| DRIP-FitAdd-04 | P1 | component | Last fit exists | Tap "Same as last time" | Its clean pieces are ticked |
| DRIP-FitAdd-05 | P1 | component | No pieces ticked | Tap Save | "Tag at least one piece." shows, nothing saved |
| DRIP-FitAdd-06 | P1 | component | No occasion chosen | Tap Save | "Pick where you wore it." shows |
| DRIP-FitAdd-07 | P1 | component | Occasion Other | Pick | Text field appears and is required |
| DRIP-FitAdd-08 | P1 | component | Date set 2 days ago | Save | Fit dated 2 days ago, lastWorn unchanged if a later wear exists |
| DRIP-FitAdd-09 | P1 | component | Date picker | Open | Max is today |
| DRIP-FitAdd-10 | P1 | component | Tag jeans and a shirt | Open wash row | Shirt on by default, jeans off |
| DRIP-FitAdd-11 | P1 | unit | Save with wash on | `logFit` runs | Shirt `washUntil` is date plus 3 |
| DRIP-FitAdd-12 | P1 | unit | Save 3 pieces | `logFit` runs | 1 Fit and 3 Wear records in one update |
| DRIP-FitAdd-13 | P1 | component | No photo | Look | Button reads "Take photo" |
| DRIP-FitAdd-14 | P1 | component | Photo set | Look | Button reads "Retake" and "Remove" shows |
| DRIP-FitAdd-15 | P1 | component | Edit existing fit | Change occasion, Save | Same id, `updatedAt` changed, wears rewritten |
| DRIP-FitAdd-16 | P1 | component | Piece deleted while open | Save | Deleted piece ignored with no crash |
| DRIP-FitAdd-17 | P1 | component | Dirty form | Android back | "Discard this fit?" shows |
| DRIP-FitAdd-18 | P1 | component | Time moves past midnight | Look at date | Still the chosen date |
| DRIP-FitAdd-19 | P1 | component | 30 pieces | Tag 30 | Live region reads "30 tagged" |
| DRIP-FitAdd-20 | P1 | e2e (Playwright) | 2 pieces | Tag both, pick Home, Save | Outfit shows the new fit |
| DRIP-FitAdd-40 | P1 | component | No piece tagged, no place picked | Press Save | Buzzes once, nothing saved, red "Tag at least one piece." and "Pick where you wore it." under their blocks |

### Lists (`src/app/Lists.tsx`)

- Purpose: shopping list and wishlist behind one segmented control.
- Works today
  - Seg between Shopping and Wishlist (`Lists.tsx:27`).
  - Tick to cross off with haptic (`:22`) and per-seg empty Note (`:24,29`).
  - Quick Add files "shopping" phrases here (`src/app/QuickAdd.tsx:47`).
  - Wishlist tap moves an item to shopping (`:21`, `lists/store.ts:68-76`).
- Fake or broken today
  - Long press deletes with no confirm or undo and no hint (`:21-22`).
  - Ticked items never clear. No "Clear bought" (`lists/store.ts:65`).
  - Wishlist checkbox is always off and tapping it moves the item (`:21`).
  - Moved items get aisle "Wishlist", not in `AISLES` (`lists/store.ts:3,73`).
  - Wish link 'https://' alone shows "Link" (`lists/store.ts:56,94`). Links are not tappable.
  - Photo is the magic string 'sample' in seed (`lists/store.ts:57,73`).
  - No grouping by aisle though SCOPE says "Items by store or category". Rows list flat.
  - No edit. No priority sort on wishlist.
  - Seed: Milk, Bananas, Dishwash, Curd and three wishes (`lists/store.ts:54-59`).
  - The seg lives in persisted state (`lists/store.ts:53,62`), so the screen opens on the last tab. Acceptable but undocumented.
- Spec for real behaviour
  1. Empty copy stays from the artboard family: Shopping `Nothing to buy. Fridge full? Tap + when it is not.` when there never were items, and `All bought. Tap + for round two.` when every item is ticked. Wishlist `Nothing on the wishlist. Dream a little. Tap +.` Ticking a row springs the check and draws a strike through the title (`fx/Strike.tsx`), no motion when the phone asks for none.
  2. Shopping groups by aisle with `H2` headings (Dairy, Fruit, Veg, Home, Snacks, Other, plus user aisles). Ticked items sink to a "Bought" group at the bottom.
  3. A header action `Clear bought` appears when 1 or more are ticked. It soft-deletes them and shows Undo for 10 seconds.
  4. Delete: swipe left reveals `Delete`, no long press. Undo snackbar. Long press opens a sheet `Edit`, `Delete`.
  5. Row tap opens edit (ListAdd with `id`) on the row body. Checkbox taps tick. Two separate 44 targets.
  6. Wishlist rows: sorted High, Medium, Low then newest. Checkbox is replaced by a `Move to shopping` button (label, not a checkmark). Moving writes the item to Shopping with aisle `Other` and removes the wish only after the write succeeds. Undo snackbar.
  7. Link: valid `http(s)` URL shows `Link` and opens in the browser through `Linking`. Invalid or bare `https://` is dropped on save with an error.
  8. Photo uses real file copied into app storage. No 'sample'.
  9. Note below the list: Shopping `Tap to tick it off. Swipe to bin it.` and Wishlist `Tap when it’s treat yourself day.` (artboard copy) change Wishlist to `Tap Move to shopping on treat yourself day.` only if the owner approves (Open questions). Default keeps artboard text and the action label carries the meaning.
  10. Cross-feature: Refill radar "Remind" (supplies feature) calls `lists.addShop` with last price in the note. Quick Add keeps `aisle: 'Other'`. Stats expose `toBuy` and `wishes`.
  11. Offline: all local. Share the shopping list as text with a header action `Share` (system sheet), ticked items excluded.
  12. Accessibility: rows `checkbox` with label `"{name}, {aisle}, {qty}"` and state. Swipe has an accessible `Delete` custom action. Rows min 58 (already `minH={58}`).
  13. Edge: 500 items (virtualize), duplicate names (merge prompt `Milk is already on the list. Add another?`), long names wrap, qty 12 and decimals (qty is integer), emoji.
- Data model
  ```ts
  type Base = { id: string, createdAt: string, updatedAt: string, deletedAt: string | null }
  type ShopItem = Base & {
    name: string
    aisle: string
    qty: number
    note: string
    photo: string | null
    done: boolean
    doneAt: string | null
    source: 'manual' | 'quick' | 'wish' | 'supply'
  }
  type WishItem = Base & {
    name: string
    link: string
    priority: 'High' | 'Medium' | 'Low'
    note: string
    photo: string | null
    movedAt: string | null
  }
  ```
- Dependencies: `Linking`, `FlatList`, gesture handler (installed), Supplies feature (P2 link), Quick Add.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-Lists-01 | P1 | component | Fresh install | Open Shopping | Empty Note "Nothing to buy. Fridge full? Tap + when it is not." |
| DRIP-Lists-02 | P1 | component | All items ticked | Open | Note "All bought. Tap + for round two." |
| DRIP-Lists-03 | P1 | component | Items in Dairy and Home | Open | Two aisle headings |
| DRIP-Lists-04 | P1 | component | 1 item | Tap checkbox | Item moves to "Bought" |
| DRIP-Lists-05 | P1 | component | 2 ticked items | Tap "Clear bought" | Both hidden and Undo shows |
| DRIP-Lists-06 | P1 | component | After clear | Tap Undo | Both back, ticked |
| DRIP-Lists-07 | P1 | component | 1 item | Swipe left, Delete | Item hidden and Undo shows |
| DRIP-Lists-08 | P1 | component | 1 item | Long press | Sheet with Edit and Delete, no delete yet |
| DRIP-Lists-09 | P1 | component | 1 item | Tap row body | ListAdd opens with the item |
| DRIP-Lists-10 | P1 | component | Wishlist with Low, High | Open | High first |
| DRIP-Lists-11 | P1 | component | Wish row | Tap "Move to shopping" | Wish gone, shopping item with aisle "Other" |
| DRIP-Lists-12 | P1 | component | Wish row | Tap row body | Edit opens, no move |
| DRIP-Lists-13 | P1 | unit | Link "https://" | `cleanLink` runs | Returns empty and error |
| DRIP-Lists-14 | P1 | component | Valid link | Tap "Link" | `Linking.openURL` called |
| DRIP-Lists-15 | P1 | unit | Quick Add "milk" | `apply` runs | Item on Shopping with aisle "Other" |
| DRIP-Lists-16 | P1 | component | Add "Milk" when "Milk" exists | Save | Prompt "Milk is already on the list." |
| DRIP-Lists-17 | P1 | component | Screen reader | Focus row | Reads name, aisle, qty, state |
| DRIP-Lists-18 | P1 | component | 500 items | Scroll | Virtualized, under 500 ms first paint |
| DRIP-Lists-19 | P1 | component | Share tapped | Look | Text holds unticked items only |
| DRIP-Lists-20 | P1 | component | Font scale 2.0 | Render | No clipped rows |
| DRIP-Lists-21 | P2 | unit | Supply "Remind" | Calls `addShop` | Item has last price in note |
| DRIP-Lists-22 | P1 | e2e (Playwright) | Fresh app | Add Milk, tick, Clear bought, Undo | Milk returns ticked |

### ListAdd (`src/app/ListAdd.tsx`)

- Purpose: add an item to Shopping or Wishlist. Doubles as edit.
- Works today
  - Seg switches the form (`ListAdd.tsx:45-59`).
  - Save returns to Lists on the right seg (`:29-36`).
  - Photo via library (`:38-41`).
- Fake or broken today
  - Blank name silently does nothing (`:31`).
  - Qty cycles 1 to 12 (`:11,51`), priority and aisle cycle (`:54,56`).
  - No edit mode, though the CLAUDE.md artifact rules say add screens double as edit screens (SCOPE "Layout").
  - Link placeholder "Paste" but no paste button or validation (`:49`).
  - Photo only from library, not camera (`:39`).
  - Cancel with typed text loses it with no ask.
  - Photo uri from picker cache (`parts.tsx:36`).
- Spec for real behaviour
  1. Edit mode via `id`. Fields prefill. Title stays "Add to list", save button "Save".
  2. Blank name: inline error `Name it first.`, focus, no navigation.
  3. Qty is a stepper, 1 to 99. Aisle opens a sheet with the six aisles plus `New aisle` (text input). Priority is a 3 pill row.
  4. Link row has a `Paste` button reading the clipboard (Android 13 shows its own toast). Valid URL check on save with error `That link does not look right.`
  5. Photo row opens a sheet `Take photo`, `Choose photo`, `Remove`. Saved to app storage resized to 1200 px.
  6. Name suggestions: while typing, show up to 3 earlier item names (case-insensitive prefix) as chips under the field.
  7. Dirty cancel asks `Discard this item?`.
  8. Seg change keeps typed name. Fields that do not apply to the other seg are kept in state, not saved.
  9. Accessibility: name field label "Item", rows buttons with `"{title}, {value}"` (already `ValueRow`), error read on focus. Save 44.
  10. Edge: name 200 chars (cap 80), emoji, paste of a multi-line (take first line), double tap Save, keyboard overlap (scroll into view).
- Data model: `ShopItem`, `WishItem` as in Lists.
- Dependencies: `expo-clipboard` (installed), image manipulator, file-system.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-ListAdd-01 | P1 | component | Blank name | Tap Save | Error "Name it first." and no navigation |
| DRIP-ListAdd-02 | P1 | component | Name "Milk", Shopping | Save | Item added, back on Lists Shopping |
| DRIP-ListAdd-03 | P1 | component | Wishlist seg | Fill, Save | Wish added, back on Lists Wishlist |
| DRIP-ListAdd-04 | P1 | component | Edit mode with id | Open | Fields prefilled |
| DRIP-ListAdd-05 | P1 | unit | Edit then save | Store update | Same id, `updatedAt` changed |
| DRIP-ListAdd-06 | P1 | component | Qty 1 | Tap plus 120 times | Stops at 99 |
| DRIP-ListAdd-07 | P1 | component | New aisle "Pharmacy" | Save | Aisle saved and offered next time |
| DRIP-ListAdd-08 | P1 | component | Clipboard has "https://a.com" | Tap Paste | Link field set |
| DRIP-ListAdd-09 | P1 | component | Link "foo" | Save | Error "That link does not look right." |
| DRIP-ListAdd-10 | P1 | component | Clipboard multi-line | Paste | Only first line |
| DRIP-ListAdd-11 | P1 | component | Earlier item "Milk" | Type "mi" | Chip "Milk" shows |
| DRIP-ListAdd-12 | P1 | component | Typed text | Cancel | "Discard this item?" shows |
| DRIP-ListAdd-13 | P1 | component | Photo sheet | Choose Remove | Photo cleared |
| DRIP-ListAdd-14 | P1 | component | Name 200 chars | Type | Capped at 80 |
| DRIP-ListAdd-15 | P1 | component | Double tap Save | Look | One item |
| DRIP-ListAdd-16 | P1 | component | Screen reader | Save with error | Error is announced |
| DRIP-ListAdd-17 | P1 | e2e (Playwright) | Fresh app | Add "Milk" | Lists shows Milk |
| DRIP-ListAdd-18 | P1 | component | No name | Save | Buzz once, nothing saved, red "Name it first.", clears when typed |

### Packing (`src/app/Packing.tsx`)

- Purpose: packing checklist for the next trip.
- Works today
  - Picks the next trip not yet ended, else the latest (`Packing.tsx:24`).
  - Dates line "14 to 16 December, 2 nights" with plural handling (`:10-16`).
  - Tick and long press remove (`:37-42`).
  - Save as a template (`:43`, `lists/store.ts:79-84`).
  - Empty text `No trips yet.` (`:29`).
- Fake or broken today
  - No way to create a trip, add an item, edit dates or pick another trip. The only trip is the seeded Mumbai one (`lists/store.ts:35-48,60`).
  - Rows say "From your wardrobe", "In your vault", "From your medicine cabinet" as static text (`lists/store.ts:41-46`).
  - Long press deletes with no confirm or undo (`:40`).
  - Template save navigates to Lists and shows no confirmation (`:43`).
  - Templates are never read (`lists/store.ts:18,79-84`, grep: no consumer).
  - "No trips yet." has no action.
  - A trip that ended still shows when it is the only one.
  - Dates use `'...T00:00:00'` local strings with no zone (`lists/store.ts:38-39`).
- Spec for real behaviour
  1. Empty state: `No trips yet. Plan one.` with a button `New trip`. (Copy extends the existing "No trips yet." line.)
  2. `New trip` opens a sheet: place (text), from and to (real date pickers), optional ticket (list of vault documents of type Ticket, names shown only after unlock). Save creates a trip and a suggested list.
  3. Suggested list is built from trip length: `nights + 1` days. Underwear and socks `days` (cap 7 then "laundry"), tops `ceil(days / 2)`, bottoms `ceil(days / 3)`, shoes 1 plus 1 if a gym habit exists on trip days, charger, ID, ticket. Each suggestion has `source` (`wardrobe`, `vault`, `medicine`, `manual`) and a link id. Suggestions are previewed, the user unticks any they do not want before saving.
  4. Wardrobe links (P2): a "3 shirts" row links to chosen `Cloth` ids. Tapping the sub line opens a picker of clean pieces. Pieces that are in the laundry on the leave date show `In the wash` and a warning.
  5. Vault link (P2): a ticket row appears for tickets whose date falls in the trip. Ticking it does not unlock the vault. Tapping it opens Vault (which prompts unlock).
  6. Medicine link (P2): rows from the medicine cabinet appear only for "carry" flagged items, owned by the Glow group. Do not read medicine data here without that flag.
  7. Add item: a row `Add item` at the bottom opens an inline text field. Pressing Enter adds another.
  8. Delete: swipe with Undo. No long press.
  9. Trip picker: header sub is a tap target that opens a sheet of upcoming and past trips. Past trips can be duplicated or deleted.
  10. `Save as a template` saves, shows toast `Saved as a template`, stays on Packing. `New trip` sheet gets a `Start from a template` list.
  11. Packing percentage in the header sub when 1 or more items: `"{done} of {n} packed"`. Progress shown by the checks themselves, no new bar.
  12. Ping: optional `Pack the night before` at 8 pm on the day before `from` through ping kind `packing` (P1, D12). Cancelled when all ticked or the trip is deleted.
  13. Stats: `stats.trips.upcoming`, `stats.trips.unpacked`.
  14. Accessibility: rows `checkbox` with state, sub read as "from your wardrobe". Add item button 44.
  15. Edge: trip crossing year end, 1 day trip (0 nights reads "day trip"), return before departure (blocked with `Back is before you leave.`), time zone of destination (dates are calendar dates, stored as `YYYY-MM-DD`, not instants), leap day, 100 items, trip started yesterday and still on.
- Data model
  ```ts
  type Base = { id: string, createdAt: string, updatedAt: string, deletedAt: string | null }
  type PackItem = Base & {
    name: string
    sub: string
    done: boolean
    source: 'manual' | 'wardrobe' | 'vault' | 'medicine' | 'template'
    refIds: string[]
  }
  type Trip = Base & {
    place: string
    from: string
    to: string
    ticketDocId: string | null
    items: PackItem[]
    pingId: string | null
  }
  type Template = Base & {
    name: string
    items: { name: string, sub: string, source: PackItem['source'] }[]
  }
  ```
  `from` and `to` become `YYYY-MM-DD`.
- Dependencies: date picker, wardrobe selectors (P2), vault ticket selector `vault.ticketIdsBetween(from, to)` returning ids only (P2), `src/lib/notify` (P4 kind).
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-Packing-01 | P1 | component | No trips | Open | "No trips yet. Plan one." and "New trip" show |
| DRIP-Packing-02 | P1 | component | New trip sheet | Return before departure | Error "Back is before you leave." |
| DRIP-Packing-03 | P1 | unit | 3 nights, 4 days | `suggest()` runs | Tops 2, bottoms 2, underwear 4 |
| DRIP-Packing-04 | P1 | unit | 10 days | `suggest()` runs | Underwear capped at 7 and "laundry" line |
| DRIP-Packing-05 | P1 | component | Suggestions preview | Untick one, Save | Trip lacks that item |
| DRIP-Packing-06 | P1 | component | Trip with 2 of 5 ticked | Open | Sub reads "2 of 5 packed" |
| DRIP-Packing-07 | P1 | component | Item row | Tap | Ticks and persists |
| DRIP-Packing-08 | P1 | component | Item row | Swipe, Delete | Hidden with Undo |
| DRIP-Packing-09 | P1 | component | Trip open | Tap Add item, type "Hat", Enter | Row added and a new field opens |
| DRIP-Packing-10 | P1 | component | Template button | Tap | Toast "Saved as a template", still on Packing |
| DRIP-Packing-11 | P1 | unit | Same place saved twice | Save template | One template, newest wins |
| DRIP-Packing-12 | P1 | component | Templates exist | New trip | "Start from a template" lists them |
| DRIP-Packing-13 | P1 | unit | 0 nights | `tripDates` runs | Reads "day trip" |
| DRIP-Packing-14 | P1 | unit | 31 Dec to 2 Jan | `tripDates` runs | Spans months with both years omitted, 2 nights |
| DRIP-Packing-15 | P1 | unit | Trip dates as `YYYY-MM-DD` and DST change in between | `nights` runs | Returns calendar nights, not 24h blocks |
| DRIP-Packing-16 | P1 | component | 2 upcoming and 1 past trip | Tap header sub | Sheet lists 3, past ones marked |
| DRIP-Packing-17 | P1 | component | Trip ended yesterday, only trip | Open | Past trip shown with "Past trip" sub, empty state not shown |
| DRIP-Packing-18 | P2 | component | Jacket "in the wash" on leave day | Link piece | Warning "In the wash" shows |
| DRIP-Packing-19 | P2 | component | Ticket in vault in trip dates | New trip | Ticket row suggested, no doc name read while locked |
| DRIP-Packing-20 | P4 | unit | Ping on | Trip saved | Notification at 8 pm the day before |
| DRIP-Packing-21 | P4 | unit | All items ticked | Last tick | Ping cancelled |
| DRIP-Packing-22 | P1 | component | Screen reader | Focus row | Reads name, sub, state |
| DRIP-Packing-30 | P1 | component | Wardrobe has a tee (in the wash) and jeans, trip has a Hat | Tap From your drip, pick the tee, Add 1 | Trip gains "White tee" (source wardrobe, sub "In the wash", refIds set), reopening the sheet no longer lists the tee |
| DRIP-Packing-23 | P1 | e2e (Playwright) | Fresh app | New trip, Mumbai, 3 days, Save | List shows with suggestions |
| DRIP-Packing-24 | P1 | unit | Trip 16 to 18 December | `tripDates` runs | "December 16 to 18, 2 nights" |

### Vault (`src/app/Vault.tsx`)

- Purpose: keep identity documents, tickets and policies offline behind the phone's biometric check. Show the next flight as a boarding pass.
- Works today
  - Locked card with Unlock (`Vault.tsx:73-82`) and a prompt on mount (`:93-96`).
  - Boarding pass card for the next ticket (`:15-41,105`).
  - Document rows with expiry text, bold when soon (`:122-131`, `vault/store.ts:90-101`).
  - Viewer shows an image or a file name and opens non-images through `Linking` (`:44-71`).
  - Delete in the viewer asks a second tap (`:65`).
  - Export asks to unlock first (`:109-113`).
  - Lock state is session-only and not persisted (`vault/lock.ts:17`).
- Fake or broken today
  - See "Absurd" items 2 to 12, 16 to 19.
  - Documents are plain JSON in AsyncStorage (`src/lib/store.ts`).
  - Viewer uses RN `Modal` (`:50`), which on Android is a separate window, so a window-level screenshot block on the screen would not cover it.
  - `Linking.openURL(file.uri)` hands a raw file uri to other apps (`:62`).
  - The Backup card is shown while locked (`:135-139`) and its "Export now" re-prompts. The card is honest about local-only storage but the timestamp is not (item 3).
  - Locked card icon depends on a `method` guess that starts as `Fingerprint` before `detect` ran (`lock.ts:20`).
  - Delete removes the record and notification but leaves the file (`vault/store.ts:75-80`).
  - No search, no sort, no edit.
- Spec for real behaviour

  **A. States and layout**
  1. Empty first run: lock card is skipped when there are no documents. Show `Nothing in the vault.` and `Add your passport, licence or a ticket. Everything stays on this phone, encrypted.` with a button `Add a document` to DocAdd. The Backup card shows `Never backed up`.
  2. Locked: the card from today, copy `The vault is locked` and `Open it with your {fingerprint|face|screen lock}.` Unlock button 48 high. No names, counts or icons of documents on the locked state.
  3. Unlocked: boarding pass for the next future ticket with a route. Past tickets drop into the list with "Expired". List sorted: expiring within 30 days, then by expiry, then no date.
  4. Row trail uses `expiryText`: `"{n} days left"` when within 30, `"Renews in {Month}"` for Insurance and Bill, `"Until {year}"` otherwise, `"Expired"` when past. Month and year follow the device locale.
  5. Search field appears after 8 documents. Search runs over decrypted names held in memory only.

  **B. Encryption at rest**
  6. Threat model (write it in `docs/` as comments at the top of `src/features/vault/crypto.ts`): protect against (a) a lost or stolen phone read by file extraction or a rooted device, (b) adb backup and cloud backup copies, (c) other apps reading shared or cache storage, (d) forensic dumps of AsyncStorage. Not protected: malware with root at runtime while the vault is unlocked, a user who hands over an unlocked phone, accessibility services reading the screen. Say so in the Open questions and in the in-app help.
  7. Keys. A random 256 bit vault key `VK` is made with `expo-crypto` `getRandomBytes(32)` on first use. `VK` never touches disk in the clear. It is wrapped by an Android Keystore key through `expo-secure-store` (`setItemAsync('lokin.vault.vk', base64(VK), { keychainService: 'lokin.vault', requireAuthentication: false })` in P1). Hardware backed where the phone has it. `expo-secure-store` is already installed and in the plugin list (`app.json` plugins). `VK` is loaded into memory on unlock and zeroed (`fill(0)`) on lock.
  8. Hardening switch (P4, default off): `requireAuthentication: true` makes the Keystore key need a fresh biometric every read. Note the trade-off in the UI: enrolling a new fingerprint can invalidate that key and make the vault unreadable without an export file. Verify this in a spike before shipping it (Open questions).
  9. Files. Each document file is encrypted with AES-256-GCM, streamed in 64 KiB chunks. File format: `magic "LKV1"`, `version byte`, `12 byte file nonce prefix`, then chunks, each `chunk_index (4 bytes) || ciphertext || 16 byte tag`. Chunk nonce is `prefix(8 bytes) || counter(4 bytes)`. Additional authenticated data is `docId || chunkIndex || isLast`. This stops reorder, truncation and swapping between documents. Never reuse a nonce under one key. Output goes to `documentDirectory/vault/{docId}.lkv`. Plaintext source is deleted after the write verifies (decrypt first chunk and compare tag).
  10. Crypto library. Use `expo-crypto` AES-GCM if the SDK 58 build exposes streaming AES. If it does not, use `react-native-quick-crypto` (native, needs a dev build, fine for an APK) and fall back to `@noble/ciphers` (pure JS, audited) for tests and web. Decision recorded in the spike task V1. No hand-rolled crypto. Do not use AES-CBC or ECB.
  11. Metadata. The vault store stops using plain `AsyncStorage`. A `secureJsonStorage` adapter encrypts the whole JSON blob with `VK` (AES-GCM, fresh nonce per write) before `AsyncStorage.setItem`, key `lokin.vault`. Reads decrypt on hydrate. Hydration needs `VK`, so the vault store hydrates only after unlock (lazy), not at app start. Before unlock the store is empty and `stats.vault.*` reads from a small plain index `lokin.vault.index` holding only `{ id, expiresAt, type }` (no names, no numbers) so Stash and notifications can count without unlocking.
  12. Notification content is generic by default: title `A document needs you`, body `Open the vault to see which.` Setting "Show names in alerts" (default off) uses the name. Android channel `docs` uses `visibility: PRIVATE` so the lock screen shows the generic text.
  13. Backups. Set `android.allowBackup: false` in `app.json` (currently unset, so Android Auto Backup is on), and add a `dataExtractionRules` exclusion for `documentDirectory/vault`. The Keystore key does not leave the phone, so a restored blob would be useless and a leak vector.
  14. Delete. `remove` overwrites the file with random bytes once, then deletes it, cancels the notification, removes the index entry and writes `deletedAt`. Overwrite is best effort on flash storage and the Open questions note it. Delete asks `Delete {name}? This cannot be undone.` with Cancel and Delete (destructive style). Vault is the one place with no Undo, because Undo would require keeping the plaintext path alive.
  15. Migration. On first launch of the encrypting build, read any old plain `lokin.vault` JSON, re-encrypt it, copy any cached file into `vault/`, delete the old values and the cache copies. Run once, record `vaultVersion = 2`. If a cached file is already gone, keep the record with `file: null` and a row note `File missing. Add it again.`
  16. Corruption. A failed tag check shows `This file can't be opened. It may be damaged.` with `Delete` and `Restore from export`. Never crash. Log a non-sensitive error code.
  17. Web. The web build shows `The vault needs the Android app.` and a disabled Add. Nothing is written. Tests run the crypto module in Node with `@noble/ciphers`.

  **C. Screenshot and screen recording block**
  18. Install `expo-screen-capture`. A `useSecureScreen()` hook in `src/features/vault/secure.ts` calls `ScreenCapture.preventScreenCaptureAsync('vault')` in `useLayoutEffect` (so the flag is on before the first frame) and `allowScreenCaptureAsync('vault')` on unmount. On Android this sets `FLAG_SECURE`, which blanks screenshots, screen recording, the recents thumbnail and non-secure displays (cast, Miracast). Brief says features may not edit `src/lib`, so this hook lives in the vault feature. P4 moves it to `src/lib` for reuse by Notes lock and Emergency card.
  19. Applied on: Vault (locked and unlocked), DocAdd, the document viewer, the unlock card. Not applied on Things.
  20. Replace RN `Modal` in the viewer with an in-screen overlay (absolute `View` on the Vault screen) so the Activity window flag covers it. If a Modal is kept it must set the flag on its own window, which RN does not support. This is a required change.
  21. Setting `Block screenshots in the vault` in Settings, default on, with the plain note `Screenshots show a blank screen.` If turned off, ask once `Turn off screenshot block? Anyone who can see your screen can copy your documents.` Setting lives in `vault.settings` (encrypted) and is read before first render of the vault screens, default on if unreadable.
  22. Screenshot attempt feedback: `ScreenCapture.addScreenshotListener` (Android 14+) shows a toast `Screenshots are blocked in the vault.` where the OS reports one.
  23. Open in another app (PDF): confirm sheet `This opens the file in another app. Betterish can't block screenshots there.` Cancel, Open. The decrypted copy goes to `cacheDirectory/vault-tmp/{random}.pdf`, shared with a content uri (FileProvider, read grant), and is deleted on viewer close, on lock, and by a sweep on every app start.
  24. Accessibility services can still read the screen. State this in help text. Do not claim more than FLAG_SECURE does.

  **D. Auto-lock**
  25. Lock rules: the vault locks when (a) the app goes to the background after the grace period, (b) the screen turns off, (c) the user leaves the Vault or DocAdd screens after the grace period, (d) the idle timer fires, (e) the user taps `Lock now` in the header, (f) biometric enrollment changes, (g) the system clock moves backwards.
  26. Setting `Lock the vault` with choices: `Right away`, `After 1 minute` (default), `After 5 minutes`. `Right away` means the vault locks on background and on leaving the screen with no grace. Persisted in plain settings (not sensitive).
  27. Timer. Record `unlockedAt` and `lastActivityAt` (any touch inside the vault). The idle timer measures with a monotonic source (`performance.now()` deltas while foreground, `SystemClock.elapsedRealtime` via a tiny native call or a `Date.now()` pair with a guard: if `Date.now() < unlockedAt` then lock). On AppState `active` recompute: if time away exceeds the grace period, lock before painting any document.
  28. The first frame after resume never shows document content. Render the Locked card until the check passes (gate by `useVaultLock().open` and an `awaitingResume` flag).
  29. Memory. On lock: zero `VK`, drop the decrypted store from memory, revoke image data URIs, delete `vault-tmp`, clear any viewer state.
  30. Unlock. `authenticateAsync` with `promptMessage: 'Open the vault'`, `cancelLabel: 'Cancel'`, `disableDeviceFallback: false` (screen lock PIN allowed, same as today `lock.ts:39`). Result handling: success unlocks. `user_cancel` and `system_cancel` stay locked with no error. `lockout` shows `Too many tries. Try again in 30 seconds.` `lockout_permanent` shows `Use your screen lock to open it.` `not_enrolled`, `passcode_not_set`, `not_available` do not unlock. They show `Set a screen lock to use the vault.` and a button `Open settings` that fires `android.settings.SECURITY_SETTINGS`. Remove `lock.ts:42` behaviour.
  31. Failed attempts. After 5 failed biometric prompts in 10 minutes the vault requires the screen lock PIN only for the next unlock. Counter lives in memory plus a plain timestamp.
  32. The prompt fires once when the screen mounts. It does not loop. Cancelling leaves the locked card.
  33. App lock (`src/lib/gate.tsx`) is separate. App lock off still leaves the vault locked.

  **E. Export (the vault's backup)**
  34. Card copy: title `Backup`, right text `{n} days ago`, `Today` or `Never`. Sub line `Photos and documents live only on this phone.` becomes `Photos and documents live only on this phone. Export an encrypted copy.` Button `Export now`.
  35. Flow. Tap `Export now`. (1) Require a fresh unlock even if the vault is open (re-auth). (2) Sheet `Export the vault`, choice `Encrypted file (recommended)` or `List only, no files`. (3) For the encrypted file ask for an export password (twice, 10 characters minimum, strength meter, no hints). (4) Build the archive in `cacheDirectory/vault-export/`. (5) Save with the Android document tree picker (`StorageAccessFramework`) so the user picks the folder, or the share sheet. (6) Verify by re-reading the written file and decrypting its header and the first and last chunks. (7) On success set `lastBackup`, show `Saved. Keep your password safe. Betterish can't reset it.` (8) Delete the cache copy in a `finally`.
  36. Archive format `.betterishvault`: `magic "LKVX"`, `version 1`, KDF id, KDF params, 16 byte salt, then an AES-256-GCM stream (same chunking as files) of a TAR-like container: `manifest.json` (records, schema version, app version, export date, document count, a SHA-256 of each file) plus `files/{docId}`. KDF is scrypt (N=2^15, r=8, p=1) via `@noble/hashes` or Argon2id (memory 64 MiB, 3 passes, 1 lane) if a native build exists. Params are stored in the header so they can change later. Password never stored. Key derived once per export.
  37. P2 addition: the export password may be the account passphrase (the "recovery phrase", SCOPE Tech) by choice. Never both stored. Document files still never go to MongoDB.
  38. Size. Estimate before building: `{n} documents, about {mb} MB`. Over 500 MB shows `That's big. Export in parts?` Build streaming so memory stays under 50 MB. Show progress `Packing 3 of 12` with a Cancel that deletes the partial file.
  39. Plain list export (`vaultText`) keeps only name, type and expiry, with no document numbers and no file names. Add the header line `Betterish vault list. No files in here.` It never sets `lastBackup`.
  40. Restore (P3): Settings, Backup and restore (P4 task) and Vault header menu `Restore`. Pick a `.betterishvault`, ask for the password, show `{n} documents found`, per document `Keep both`, `Replace`, `Skip` on id clash, decrypt into the vault. Wrong password shows `That password doesn't match.` with no count of tries stored. A file with a newer version shows `Update Betterish to open this.`
  41. Reminder to back up: if `lastBackup` is `null` or older than 90 days and the vault holds 1 or more documents, show a Note under the Backup card `Back up your documents. A lost phone loses them.` No push.
  42. Failure: share cancelled, storage full, picker permission lost, process killed mid-export. Each leaves `lastBackup` untouched and deletes partial files at next start.

  **F. Everything else**
  43. Header: title "The vault", back "Stash", right plus (`Add document`, 44 target) and a `Lock now` text button when open (extra element on the artboard, needs sign-off, see Open questions). If rejected, the lock rules (25) still apply and the 3-dot menu is omitted.
  44. Tickets: the boarding pass card also shows seat or gate only when the user typed them (DocAdd fields `Seat`, `Note` are not on the artboard, so omit). Show `weekdayDayMonth` and `clock` in device locale and the ticket's own time zone is not modelled (Open questions).
  45. `CITY` lookup extends to the top 300 airports in `src/features/vault/airports.ts`. Unknown codes show the code only.
  46. Edge cases: 200 documents (virtualize, decrypt lazily), a 30 MB scan (stream, do not base64 the whole file), a name with 80 chars wraps, a doc without an expiry has no trail, leap day expiry (29 Feb renews on 28 Feb non-leap), time zone change (expiry compares calendar days), DST, a phone restored from backup with no Keystore key (vault shows `This vault belongs to another phone. Restore from an export.`), user clears app data (everything gone, warn in Settings help), a corrupted index.
  47. Accessibility: locked card focus lands on Unlock. Rows `button` with `"{name}, {expiry}"`. Boarding pass label `"Flight {from} to {to}, {weekday day month}, {time}"`. The viewer overlay traps focus and returns focus to the row on close. Close and Delete 48 high. No document content in `accessibilityLabel` besides name.
- Data model
  ```ts
  type Base = { id: string, createdAt: string, updatedAt: string, deletedAt: string | null }
  type VaultDoc = Base & {
    name: string
    type: 'ID' | 'Ticket' | 'Insurance' | 'Bill'
    expires: string | null
    remindMonths: 1 | 3 | 6
    file: VaultFile | null
    car: boolean
    route: { from: string, to: string } | null
    dismissedAt: string | null
  }
  type VaultFile = {
    path: string
    name: string
    mime: string
    bytes: number
    sha256: string
    pages: number | null
  }
  type VaultSettings = {
    autoLock: 'now' | '1m' | '5m'
    blockScreenshots: boolean
    showNamesInAlerts: boolean
    lastBackup: string | null
    lastBackupVerified: boolean
    version: 2
  }
  type VaultIndexEntry = { id: string, expiresAt: string | null, type: VaultDoc['type'] }
  ```
  `expires` for non-tickets is a `YYYY-MM-DD` date. For tickets it is a local date time with the zone offset (`2026-12-14T07:20:00+05:30`). `file.path` is relative to the vault folder.
- Dependencies: `expo-secure-store`, `expo-crypto`, `expo-local-authentication` (installed), `expo-screen-capture`, `expo-file-system`, `expo-sharing`, `expo-document-picker` (installed), `@noble/ciphers` and `@noble/hashes` (or `react-native-quick-crypto`), `react-native-pdf` or an intent for PDF, `expo-image-manipulator`. Android: remove `allowBackup`, add `dataExtractionRules`, FileProvider for temp PDF opens. Permissions: none new (USE_BIOMETRIC exists, `app.json`). Other features: Things (index), Home (car papers), Packing (ticket link), Settings (switches, owned elsewhere), Pings (`docs` kind, P4).
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-Vault-01 | P1 | component | No documents | Open | "Nothing in the vault." and "Add a document" show, no lock card |
| DRIP-Vault-02 | P1 | component | Docs exist, locked | Render | Locked card only, no document names anywhere in the tree |
| DRIP-Vault-03 | P1 | component | Never exported | Render | Backup right text "Never" |
| DRIP-Vault-04 | P1 | unit | `lastBackup` 6 days ago | `backupText` runs | "6 days ago" |
| DRIP-Vault-05 | P1 | unit | Fresh state | Create store | `lastBackup` is null |
| DRIP-Vault-06 | P1 | unit | 1 MB random bytes | `encryptFile` then `decryptFile` | Round trip equals input |
| DRIP-Vault-07 | P1 | unit | Encrypted file | Flip 1 byte in a chunk | `decryptFile` throws tag error |
| DRIP-Vault-08 | P1 | unit | Encrypted file | Truncate last chunk | `decryptFile` throws |
| DRIP-Vault-09 | P1 | unit | Two chunks | Swap them | `decryptFile` throws |
| DRIP-Vault-10 | P1 | unit | File for doc A | Decrypt with doc B id as AAD | Throws |
| DRIP-Vault-11 | P1 | unit | 10000 encryptions | Collect nonces | All unique |
| DRIP-Vault-12 | P1 | unit | Same plaintext twice | Encrypt | Ciphertexts differ |
| DRIP-Vault-13 | P1 | unit | Vault store with a doc | Read raw AsyncStorage | Value is not valid JSON and holds no plaintext name |
| DRIP-Vault-14 | P1 | unit | Wrong `VK` | Hydrate | Store stays empty and reports `unreadable` |
| DRIP-Vault-15 | P1 | unit | Old plain `lokin.vault` JSON with cache file | Run migration | Encrypted store holds docs, old key deleted, cache file deleted |
| DRIP-Vault-16 | P1 | unit | Cache file already gone | Run migration | Doc kept with `file` null |
| DRIP-Vault-17 | P1 | unit | Delete a doc | `remove` runs | File deleted, notification cancelled, index entry removed |
| DRIP-Vault-18 | P1 | component | Tap Delete | Look | Confirm "Delete {name}? This cannot be undone." |
| DRIP-Vault-19 | P1 | unit | Mount Vault | Check `preventScreenCaptureAsync` | Called with key "vault" before first paint |
| DRIP-Vault-20 | P1 | unit | Unmount Vault | Check | `allowScreenCaptureAsync` called |
| DRIP-Vault-21 | P1 | component | Viewer opens | Inspect tree | No RN `Modal` is used |
| DRIP-Vault-22 | P1 | component | Setting off | Mount | `preventScreenCaptureAsync` not called, confirm was shown once |
| DRIP-Vault-23 | P1 | e2e (Maestro) | Vault open | Take a screenshot with `adb screencap` | Image is black or the OS reports blocked |
| DRIP-Vault-24 | P1 | e2e (Maestro) | Vault open | Open recents | Thumbnail is blank |
| DRIP-Vault-25 | P1 | unit | Auth returns `not_enrolled` | `unlock()` runs | Stays locked, message "Set a screen lock to use the vault." |
| DRIP-Vault-26 | P1 | unit | Auth returns `passcode_not_set` | `unlock()` runs | Stays locked |
| DRIP-Vault-27 | P1 | unit | Auth returns `user_cancel` | `unlock()` runs | Stays locked, no error text |
| DRIP-Vault-28 | P1 | unit | Auth returns `lockout` | `unlock()` runs | Message "Too many tries. Try again in 30 seconds." |
| DRIP-Vault-29 | P1 | unit | Auth success | `unlock()` runs | `VK` loaded, store hydrated |
| DRIP-Vault-30 | P1 | unit | Setting 1 minute, unlocked | 61 seconds idle | Locks and `VK` is zeroed |
| DRIP-Vault-31 | P1 | unit | Setting 1 minute | Touch at 50 seconds | Timer resets |
| DRIP-Vault-32 | P1 | unit | Setting "Right away" | App goes to background | Locks immediately |
| DRIP-Vault-33 | P1 | unit | Setting 1 minute | Background 30 s then active | Still open |
| DRIP-Vault-34 | P1 | unit | Setting 1 minute | Background 90 s then active | Locked before first paint |
| DRIP-Vault-35 | P1 | unit | Unlocked | `Date.now()` moves back 1 hour | Locks |
| DRIP-Vault-36 | P1 | unit | Locked | Check memory | Decrypted docs dropped and `vault-tmp` empty |
| DRIP-Vault-37 | P1 | component | App resumes | First frame | Locked card, no document content |
| DRIP-Vault-38 | P1 | component | Screen off event | Receives | Locks |
| DRIP-Vault-39 | P1 | component | Leave Vault with "Right away" | Navigate to Things | Locks |
| DRIP-Vault-40 | P1 | component | Web build | Open | "The vault needs the Android app." and nothing stored |
| DRIP-Vault-41 | P1 | component | Doc notification | Build content | Title "A document needs you", no name |
| DRIP-Vault-42 | P1 | component | "Show names" on | Build content | Title has the name |
| DRIP-Vault-43 | P1 | unit | `expiryText` for 29 Feb 2028 on 1 Mar 2027 | Runs | "Renews in February" for Insurance |
| DRIP-Vault-44 | P1 | unit | Expiry yesterday | `expiryText` runs | "Expired" |
| DRIP-Vault-45 | P1 | unit | Expiry in 5 days across DST | `expiryText` runs | "5 days left" |
| DRIP-Vault-46 | P1 | component | 2 tickets, 1 past | Open | Boarding pass is the future one, past one in list as "Expired" |
| DRIP-Vault-47 | P1 | component | Name 80 chars, font 2.0 | Render | Wraps, no clipping |
| DRIP-Vault-48 | P1 | component | Screen reader | Focus locked card | Focus on Unlock |
| DRIP-Vault-49 | P1 | component | Viewer open | Screen reader | Focus trapped and returns to row on close |
| DRIP-Vault-50 | P1 | unit | `app.json` | Inspect | `android.allowBackup` is false |
| DRIP-Vault-51 | P1 | component | Corrupt file | Open | Message "This file can't be opened." with Delete |
| DRIP-Vault-52 | P1 | component | PDF doc | Tap "Open file" | Confirm sheet shows before open |
| DRIP-Vault-53 | P1 | unit | PDF opened then closed | Check cache | `vault-tmp` file deleted |
| DRIP-Vault-54 | P1 | unit | App start with leftover temp files | Sweep runs | Folder empty |
| DRIP-Vault-55 | P3 | unit | 3 docs and a password | `buildArchive` runs | Header has magic, KDF params and salt, no plaintext name |
| DRIP-Vault-56 | P3 | unit | Archive | `readArchive` with right password | Manifest and files match hashes |
| DRIP-Vault-57 | P3 | unit | Archive | Wrong password | Throws "That password doesn't match." |
| DRIP-Vault-58 | P3 | unit | Archive | Flip a byte | Throws |
| DRIP-Vault-59 | P3 | unit | Password of 9 chars | Export form | Rejects, needs 10 |
| DRIP-Vault-60 | P3 | unit | Mismatching confirm | Export form | Rejects |
| DRIP-Vault-61 | P3 | unit | Export succeeds | After verify | `lastBackup` set |
| DRIP-Vault-62 | P3 | unit | Verify fails | After write | `lastBackup` untouched and partial file deleted |
| DRIP-Vault-63 | P3 | unit | Share cancelled | After sheet | `lastBackup` untouched |
| DRIP-Vault-64 | P3 | unit | Process killed mid export | Next start | Partial file in cache deleted |
| DRIP-Vault-65 | P3 | unit | Vault open for 10 minutes | Tap Export | Re-auth required first |
| DRIP-Vault-66 | P3 | unit | List only export | `vaultText` runs | No file names, no numbers, no `lastBackup` change |
| DRIP-Vault-67 | P3 | unit | 600 MB of files | Estimate | Shows the "That's big" prompt |
| DRIP-Vault-68 | P3 | unit | 300 MB export | Build | Peak memory stays under 50 MB |
| DRIP-Vault-69 | P3 | component | Export in progress | Tap Cancel | Partial file deleted |
| DRIP-Vault-70 | P3 | component | `lastBackup` 100 days ago | Render | Note "Back up your documents." shows |
| DRIP-Vault-71 | P3 | unit | Archive with newer version | Restore | "Update Betterish to open this." |
| DRIP-Vault-72 | P3 | unit | Restore, id clash | Choose Keep both | Two documents with different ids |
| DRIP-Vault-73 | P3 | e2e (Maestro) | 2 docs with scans | Export, wipe app data, restore | Both documents open and match |
| DRIP-Vault-74 | P1 | e2e (Maestro) | New install, phone with no screen lock | Open Vault | "Set a screen lock to use the vault." |
| DRIP-Vault-75 | P1 | e2e (Maestro) | Add doc, background app 2 minutes | Return | Vault is locked |
| DRIP-Vault-76 | P4 | unit | Hardening on | Read `VK` | Keystore call uses `requireAuthentication: true` |
| DRIP-Vault-77 | P3 | unit | Phone restored from backup, no Keystore key | Open | "This vault belongs to another phone." |
| DRIP-Vault-78 | P1 | unit | Vault locked, names off | Stash builds the Handle this row | Titled by type ("ID document", "Insurance", "Bill") from the plain index, never the name |

### DocAdd (`src/app/DocAdd.tsx`)

- Purpose: add a document to the vault, scan or pick the file, set the type, expiry and reminder.
- Works today
  - Scan with the camera and Pick file for PDF or image (`DocAdd.tsx:51-62`).
  - Type pills (`:113`), expiry row (`:116`), remind row (`:124`).
  - Ticket names like `DEL to BOM` parse into a route (`:84`, `vault/store.ts:116-119`).
  - Save schedules a local notification when the date allows (`vault/store.ts:50-64,69-74`).
  - Preview of the image or file name (`:94-103`).
- Fake or broken today
  - Month and year steppers (`:18-34,117-123`), day overflow on month change (`:67`).
  - Default remind is 6 months for every type (`:47`).
  - Fake "Lock" row (`:125`).
  - Blank name becomes "Passport" (`:83`).
  - Scan is a plain camera shot named "Scan" (`:53`). No crop, no edge detection, no multi-page.
  - File stays in cache (`:53,56`).
  - Car detection by regex on the name (`:84`) sets the row to open Home.
  - No edit. No expiry-less documents UI (Expires `Add` is optional but the row says "Expires" for everything).
  - Permission denial for the camera shows an Alert and nothing else (`parts.tsx:22-29`).
  - No secure screen flag, so scans are screenshot-able on this form.
  - A new Ticket with no recognisable route renders as a plain row, no boarding pass (`vault/store.ts:104-108`), with no hint why.
  - Save is awaited, but a failure in `add` (notification) is swallowed and the user sees nothing (`vault/store.ts:61`).
- Spec for real behaviour
  1. Screen is secure (FLAG_SECURE) and requires the vault to be unlocked. Opening it locked triggers unlock first. Denied returns to Vault.
  2. Name required. Save with blank name shows `Give it a name.` and focuses the field. Placeholder stays "Passport". No default name. Name cap 60 chars.
  3. Type pills ID, Ticket, Insurance, Bill (artboard). Changing type resets defaults only if the user has not touched them.
  4. Expiry row label by type: ID and Insurance and Bill `Expires`, Ticket `Date`. For Ticket it is a date and time (two pickers: date then time, device clock format). For others a date picker with month and year spinner first and day optional (store the 1st when only month is known, flagged `dayKnown: false`). Real picker via `@react-native-community/datetimepicker`. Range: ID and Insurance 1 year back to 30 years ahead, Ticket today to 2 years ahead. Remove the steppers. `Clear` action removes the date.
  5. Remind row opens a sheet `1 month before`, `3 months before`, `6 months before` plus `1 week before` and `1 day before` for Ticket. Defaults: ID 6 months, Insurance 1 month, Bill 1 month, Ticket `1 day before`. If the reminder date is already past, show under the row `Too close for that. We'll remind you tomorrow at 9.` and schedule tomorrow 9:00 if the date itself is still in the future.
  6. The remind time is 9:00 local and follows the time zone at schedule time. A time zone change reschedules at next app open.
  7. `Lock` row becomes `Show names in alerts` with a switch, default off (decides the notification wording from the Vault spec, B12). The artboard row reads `Lock` and shows the method. Keep the label `Lock` and show the method value as today, then add a second row only after owner sign-off (Open questions). If not approved, remove the `onPress`-less row's false affordance by styling it as a plain info row (no chevron, already none).
  8. Scan: camera shot into app storage (resize 2000 px, JPEG 0.8), then encrypt into the vault and delete the plain file in `finally`. P3 replaces the camera with the ML Kit document scanner (edge detection, crop, multi-page into one PDF). `Scan` then offers `Add page`.
  9. Pick file: PDF or image only. Max 25 MB. Larger shows `That file is over 25 MB.` The picked file is copied into the vault (encrypted), the cache copy deleted. Name fills from the file name only when the name is empty, extension stripped.
  10. Camera denied: Alert `Camera is off` with `Open settings`. File pick needs no permission.
  11. Save pipeline: validate, encrypt file, write metadata, update index, schedule notification, navigate back to Vault. If any step fails, roll back the previous ones and show `Could not save. Nothing was added.` Save button disabled while running, shows a small progress for files over 5 MB.
  12. Ticket route is parsed from the name (`DEL to BOM`, `DEL-BOM`). If a Ticket has no route, show under Name `Add the route like DEL to BOM to get a boarding pass.` (instructional line, not a new control).
  13. Car papers: a `car` flag is no longer guessed from the name. Replace with an optional pill `Car paper` that appears for Insurance and Bill types. Home reads `car: true` docs. (Owner sign-off, Open questions.) Until approved, keep the regex but also show the matched state as a hint `Counts as a car paper.`
  14. Duplicate warning: a second document with the same type and expiry shows `You may already have this one.` but allows save.
  15. Dirty cancel asks `Discard this document?` and deletes the plaintext temp file.
  16. If the app backgrounds with a dirty form, the vault locks per the auto-lock setting and returns to the locked card, unsaved text is held in memory for the session and the scan stays in encrypted temp.
  17. Accessibility: preview region label `"Document preview"`, buttons 48, rows with `"{title}, {value}"`, error text announced. Pickers are the system ones, so accessible by default.
  18. Edge: expiry 29 Feb, expiry on the same day, a ticket in a different time zone (time entered is the user's local time. Open question), an ID expiring in 40 years, a name with only emoji, permission revoked while open, rotating the phone mid-pick, saving while offline (works), low storage.
- Data model: `VaultDoc`, `VaultFile`, `VaultIndexEntry` as in Vault.
- Dependencies: `@react-native-community/datetimepicker` (new), `expo-document-picker`, `expo-image-picker`, `expo-file-system`, `expo-screen-capture`, `expo-notifications` through `src/lib/notify`, ML Kit document scanner (P3 native module), vault crypto module.
- Acceptance tests

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| DRIP-DocAdd-01 | P1 | component | Vault locked | Open DocAdd | Unlock prompt first, denied returns to Vault |
| DRIP-DocAdd-02 | P1 | component | Blank name | Tap Save | Error "Give it a name.", nothing saved |
| DRIP-DocAdd-03 | P1 | component | Name 61 chars | Type | Capped at 60 |
| DRIP-DocAdd-04 | P1 | unit | Type ID, new form | Defaults | Remind 6 months |
| DRIP-DocAdd-05 | P1 | unit | Type Ticket | Defaults | Remind "1 day before" |
| DRIP-DocAdd-06 | P1 | component | Type Ticket | Open Date row | Date then time pickers, no steppers in the tree |
| DRIP-DocAdd-07 | P1 | component | Type ID | Open Expires | Date picker, range ok |
| DRIP-DocAdd-08 | P1 | component | Date set | Tap Clear | Row reads "Add" |
| DRIP-DocAdd-09 | P1 | unit | Expiry in 20 days, remind 1 month | `reminderDate()` runs | Returns tomorrow 9:00 |
| DRIP-DocAdd-10 | P1 | component | Reminder date past | Look | Line "Too close for that. We'll remind you tomorrow at 9." |
| DRIP-DocAdd-11 | P1 | unit | Expiry 29 Feb 2028 | Remind 1 month | Reminder 29 Jan 2028 9:00 |
| DRIP-DocAdd-12 | P1 | unit | Expiry 31 Mar, remind 1 month | `reminderDate()` runs | Returns 28 or 29 Feb, never March |
| DRIP-DocAdd-13 | P1 | unit | Time zone changes after save | App opens | Reminder rescheduled to 9:00 local |
| DRIP-DocAdd-14 | P1 | unit | Expiry past | Save | No notification scheduled, no crash |
| DRIP-DocAdd-15 | P1 | component | Camera granted | Tap Scan | Photo encrypted, plain file deleted |
| DRIP-DocAdd-16 | P1 | component | Camera denied | Tap Scan | Alert with "Open settings" |
| DRIP-DocAdd-17 | P1 | component | PDF of 30 MB | Pick | Message "That file is over 25 MB." |
| DRIP-DocAdd-18 | P1 | component | Picked "passport-scan.pdf", name empty | Pick | Name becomes "passport-scan" |
| DRIP-DocAdd-19 | P1 | component | Picked file, name set | Pick | Name unchanged |
| DRIP-DocAdd-20 | P1 | unit | Save with encryption throwing | `save()` runs | No doc, no index entry, message "Could not save. Nothing was added." |
| DRIP-DocAdd-21 | P1 | unit | Save with notification throwing | `save()` runs | Doc saved and a quiet Note "Reminder not set" |
| DRIP-DocAdd-22 | P1 | component | Saving a 10 MB file | Look | Save disabled with progress |
| DRIP-DocAdd-23 | P1 | component | Ticket name "Flight DEL to BOM" | Save | Route parsed, boarding pass on Vault |
| DRIP-DocAdd-24 | P1 | component | Ticket name "Trip" | Look | Hint "Add the route like DEL to BOM" |
| DRIP-DocAdd-25 | P1 | unit | Same type and expiry exists | Save | Warning line shows, save allowed |
| DRIP-DocAdd-26 | P1 | component | Dirty form | Cancel | "Discard this document?" and temp file deleted |
| DRIP-DocAdd-27 | P1 | component | Screen mount | Inspect | `preventScreenCaptureAsync` called |
| DRIP-DocAdd-28 | P1 | component | Screen reader | Focus error | Announced |
| DRIP-DocAdd-29 | P1 | component | Font scale 2.0 | Render | No overlap |
| DRIP-DocAdd-30 | P1 | component | Lock row | Render | No dead tappable affordance, or a working switch |
| DRIP-DocAdd-31 | P1 | e2e (Maestro) | New install with screen lock | Add passport scan with expiry via picker | Vault lists it, a notification is scheduled, file is not in cache |
| DRIP-DocAdd-32 | P1 | e2e (Playwright) | Web export | Open DocAdd | Shows "The vault needs the Android app." |
| DRIP-DocAdd-33 | P3 | e2e (Maestro) | ML Kit scanner | Scan 2 pages | One 2 page PDF saved encrypted |
| DRIP-DocAdd-34 | P3 | unit | 2 page scan | Build PDF | `pages` is 2 |
| DRIP-DocAdd-35 | P1 | component | No name | Save | Buzz once, nothing saved, red "Give it a name.", clears when typed |

---

## Cross-feature contracts

Reads from other groups
- `useGadgets.items.length` (Tech flex count, `stash.tsx:22`). Owner: gadgets. Flag: a count owned by another feature, computed inline in Things.
- `useSupplies.items` and `level(i).low` (Refill radar "low", `stash.tsx:23`). Owner: supplies. Flag: same.
- `useHome.chores.length + warranties.length` (Adulting, `stash.tsx:24`). Owner: home. Flag: same, and the sum has no meaning to the user (due items would).
- Calendar (P2): `calendar.events` by id for `Fit.eventId`.
- Habits (P1): a Gym habit on trip days feeds the shoe count in the packing suggestion via `stats.habits.onDate(date, 'gym')`.
- Glow medicine (P2): `medicine.carryList()` for packing rows, flagged items only.
- Settings: `settings.demo` (S1) to call `seed()` and `empty()` on `wardrobe`, `lists`, `vault`. App lock is separate from vault lock.

Writes to other groups
- Home: reads `VaultDoc` with `car: true` (Things routes them to `Home`, `stash.tsx:28`). The vault does not write to Home. Home must read through `stats.vault.carPapers()`.
- Inbox and Pings: document alerts use kind `vault`, laundry pings `wardrobe`, packing pings `packing`, all from P1 (D12). Planners register on the notify engine and the engine writes the Inbox item on delivery (D11, F7).
- Quick Add: `useLists.addShop` at `src/app/QuickAdd.tsx:47`. Contract: `addShop({ name, aisle, qty, note, source: 'quick' })`.
- Supplies "Remind" (P2): calls `lists.addShop({ source: 'supply', note: 'last paid {price}' })`.
- Recap and Brief (P1): wardrobe selectors `outfitsLogged(period)`, vault selector `docsExpiring(withinDays)` count only, no names.

Selectors exposed (names for `src/lib/stats.ts`)
- `stats.drip.pieces`, `stats.drip.inWash`, `stats.drip.leastWorn(n)`, `stats.drip.fitsLogged(from, to)`.
- `stats.lists.toBuy`, `stats.lists.wishes`.
- `stats.trips.upcoming`, `stats.trips.unpacked`, `stats.trips.next`.
- `stats.vault.docs`, `stats.vault.expiringSoon`, `stats.vault.expired`, `stats.vault.nextTicketDate`, `stats.vault.lastBackupAgeDays`. All read `lokin.vault.index` so they work while locked.

Places today where one screen shows a number owned by another feature
- Things shows gadgets, supplies and home counts (`stash.tsx:22-24`).
- Things "The vault" count uses the vault store directly with no unlock (`stash.tsx:19,48`).
- Packing rows claim wardrobe, vault and medicine sources without reading them (`lists/store.ts:41-46`).
- Wardrobe "Fit check" trail repeats `inWash` count that Outfit also computes (`Wardrobe.tsx:31`, `Outfit.tsx:24`). One selector fixes both.
- Home screen "Adulting" and Vault both own car papers (`vault/store.ts:26`, `stash.tsx:28`).
- Settings "6 on" and similar fixed counts are outside this group but follow the same pattern (REVIEW).

---

## Phase plan

Each task is under a day for one engineer. Tests listed are the ones the task turns green.

### P1 Make it real

1. Add `empty()` and `seed()` exports to `wardrobe`, `lists`, `vault` stores. Seed dates relative to today. `persisted()` init calls `empty()`. Tests: Things-01, Wardrobe-01, Lists-01, Vault-01, Vault-05.
2. Add the three stores' soft delete and the `createdAt`, `updatedAt`, `deletedAt` fields with a migration from version 1 (`persisted` has no `migrate` today, `src/lib/store.ts:9-17`). Tests: ClothItem-15, Wardrobe-07.
3. Move wears, lastWorn, fitChecks and times to derived selectors from `Wear` and `Fit`. Tests: ClothItem-03, Outfit-04, Wardrobe-03.
4. Stash selectors in `src/lib/stats.ts`. Things reads only selectors. Tests: Things-02 to Things-11.
5. Day math across DST and midnight rollover. Tests: Things-12, Things-13, Packing-15.
6. Photo pipeline `savePhoto()` (copy, resize, JPEG, app storage) and draft cleanup. Tests: ClothPhotos-05, -06, -09, -10.
7. ClothPhotos without samples, with disabled Next and the 4 cap message. Tests: ClothPhotos-01 to -04, -12, -14.
8. ClothAdd validation, sizes sheet, count stepper, no guessing, dirty back. Tests: ClothAdd-01 to -15, -18.
9. ClothItem fallback fix, Wore it today, laundry sheet, soft delete with Undo. Tests: ClothItem-01, -02, -06 to -16.
10. Outfit empty state, history sheet, edit and delete fit, Mark clean. Tests: Outfit-01 to -13.
11. FitAdd date picker, validation, per-type wash defaults, photo labels. Tests: FitAdd-01 to -19.
12. Lists aisle groups, Clear bought, swipe delete with Undo, wishlist Move action, link check. Tests: Lists-01 to -17.
13. ListAdd edit mode, validation, stepper, sheets, suggestions. Tests: ListAdd-01 to -16.
14. Packing: new trip sheet with real date pickers, add item, suggestions, swipe delete, template toast. Tests: Packing-01 to -17, -22.
15. Vault crypto module `src/features/vault/crypto.ts` with the chunked AES-GCM and vectors, plus the spike V1 (library choice). Tests: Vault-06 to -12.
16. Vault key in SecureStore, encrypted store adapter, lazy hydrate, plain index. Tests: Vault-13, -14, -29.
17. Migration of old plain vault and cache files. Tests: Vault-15, -16.
18. Secure delete and confirm. Tests: Vault-17, -18.
19. `useSecureScreen` hook, apply to Vault and DocAdd, replace the `Modal` viewer, `allowBackup: false`. Tests: Vault-19 to -22, -50, DocAdd-27, Vault-23, -24.
20. Lock rules and auto-lock settings with the monotonic timer and resume guard. Tests: Vault-30 to -39, -75.
21. Unlock result handling, no screen lock refusal, lockout copy, settings intent. Tests: Vault-25 to -28, -74.
22. Honest backup card: `lastBackup` null, "Never", list-only export rename. Tests: Vault-03, -04, -66.
23. Generic notification content, `docs` channel with private visibility, expiry text edge cases. Tests: Vault-41 to -45, DocAdd-09 to -14.
24. DocAdd rewrite: real pickers, name required, per-type defaults, file import into the vault, rollback. Tests: DocAdd-01 to -30.
25. Honest copy sweep: remove "Background removed", "Sample photos", "Backup 6 days ago". Tests: ClothPhotos-14, ClothAdd-18, Wardrobe-12.
26. Accessibility and 2.0 font pass over all 12 screens. Tests: every `Font scale` and `Screen reader` row.
27. Playwright web flows for the web-safe screens. Tests: Things-16, -17, ClothAdd-21, ClothItem-22, Outfit-17, FitAdd-20, Lists-22, ListAdd-17, Packing-23, Vault-40, DocAdd-32.
28. Maestro flows for camera, crypto, FLAG_SECURE and auto-lock. Tests: Vault-23, -24, -74, -75, DocAdd-31.

### P2 Accounts and squad

1. Per-record sync adapters for `Cloth`, `Fit`, `Wear`, `ShopItem`, `WishItem`, `Trip`, `Template`. Photos are not synced, only record text, per SCOPE "Photos stay on the phone". Tests to write first: sync round trip and last-write-wins per record (new IDs `DRIP-Sync-01` to `-05`, added with the sync layer).
2. Vault metadata sync, encrypted with the passphrase key, files never synced. Test: Vault metadata blob has no plaintext name on the wire.
3. Trip owns ticket by id. Tests: Packing-19.
4. Wardrobe links on packing rows with laundry warning. Tests: Packing-18.
5. Outfit `eventId` link to Calendar. Tests: Outfit-16.
6. Supplies Remind writes to Lists. Tests: Lists-21.
7. Shared shopping list with a squad member (read and tick), behind sign-in. Tests written with the squad API.

### P3 Phone data

1. Encrypted `.betterishvault` export: archive builder, streaming, password rules, KDF. Tests: Vault-55 to -62, -66 to -68.
2. SAF save and share, verify step, `lastBackup` only after verify, cancel handling. Tests: Vault-61 to -65, -69.
3. Restore flow with clash options and version check. Tests: Vault-56, -57, -71 to -73.
4. Backup nag after 90 days. Tests: Vault-70.
5. Vault on a new phone message when the Keystore key is missing. Tests: Vault-77.
6. ML Kit document scanner in DocAdd, multi-page PDF. Tests: DocAdd-33, -34.
7. Gallery grid and segmentation in ClothPhotos and the caption return. Tests: ClothPhotos-15, -16, ClothAdd-22.
8. Wardrobe PDF and ZIP export with `expo-print`, `expo-file-system`, `expo-sharing`. Tests: Wardrobe-13 to -16.
9. Airport table to 300 entries. Test: `cityName('LHR')` returns London, unknown returns the code.

### P4 Quality

1. Move `useSecureScreen` to `src/lib` and share with Notes lock and Emergency. Tests: Vault-19 re-run from the new path.
2. Laundry and packing planners on the notify engine (kinds `wardrobe` and `packing` exist from P1, D12). Tests: ClothItem-21, Packing-20, -21.
3. Merge helpers: `dates.ts` into one `src/lib/time.ts`, `takePhoto`, `pickPhotos`, `tick` and `shareText` into `src/lib`. Tests: all existing pass unchanged.
4. Vault hardening switch with `requireAuthentication`. Tests: Vault-76.
5. Unit test suites for the pure logic: `expiryText`, `daysUntil`, `suggest`, `timesWorn`, `wardrobeText`, `parseRoute`. Tests: the unit rows above, run in CI.
6. Performance: virtualize Wardrobe, Outfit, Lists, Vault. Tests: Outfit-14, Lists-18.
7. Error boundary per screen with the retry Note. Tests: Things-14.
8. JSON backup and restore for non-vault stores from Settings (REVIEW P4), including this group's records without photos.

---

## Open questions

1. Do we add three things to the artboards: a `Lock now` button on Vault, a `Wore it today` button on ClothItem and a `Car paper` pill on DocAdd? CLAUDE.md says the artboard wins and copy is final.
2. Does the vault need a second factor beyond the phone screen lock, such as its own PIN? Today it reuses the device credential.
3. Is `requireAuthentication: true` worth the risk that a new fingerprint can lock the user out of their own vault? Default is off in this spec. Pick before P4.
4. Export password: one per export, or the account passphrase from P2 by default?
5. Should document names appear on Stash and in alerts if the user opts in? Spec default is hidden.
6. Is a lost vault acceptable when the phone is lost and no export exists? SCOPE says no phone and no phrase means no recovery. Confirm that applies to files too.
7. Which time zone does a ticket time use, the user's or the departure airport's? Spec uses the user's local time.
8. Does Packing stay inside Stash, or move to Today as a trip feature when Calendar flights exist?
9. Should wishlist ticking keep moving the item to Shopping, or should it become a "bought" state with price record (SCOPE: prices are records, no budgeting)?
10. Do we keep Indian category defaults (aisles, car PUC, Mumbai demo data) in the demo seed, or localise the demo by device region?
