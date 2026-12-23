# Start: sign-in, onboarding, app shell, settings, pings, inbox, quick add, widget

Group id: `START`. Screens: Login, Setup, Passphrase, First, Settings, Pings, Inbox, QuickAdd, Widget. Shell: `_layout`, `Gate`, `TabHeader`, `TabBar`, notification tap routing, `settings` store, demo switch, onboarding flow.

## Summary

This group is the front door and the plumbing. It signs a person in, asks for permissions, shows a recovery phrase, lands them on a first day, and then owns Settings, Pings, the notification Inbox, Quick add and the widget preview. It also owns the shell every other screen sits in: the lock gate, the tab header, the tab bar and the notification tap router.

Today the front door is a stage set. Login creates a local record from a typed name. Fingerprint unlock signs in a person who never signed up. Setup toggles are saved choices with no effect. The recovery phrase protects nothing because nothing is encrypted or synced. First day creates no habits. Settings shows "Synced 2 min ago" for a sync that does not exist, and "6 on" for alarms it never counts. The Inbox ships Rohan's birthday and a Davidoff refill as your notifications. Quick add files a reminder that never rings. Quiet hours can be read but never changed or enforced. The Widget screen is a preview that nothing links to and no real widget exists.

P1 makes the first run empty and honest, adds real onboarding and one demo switch. P2 makes sign-in, sync and the phrase real. P3 adds contacts, the Android widget and system-level permission flows. P4 adds tests, ping kinds, accessibility, backup and error handling.

## Binding decisions (review, 10 Dec 2026)

The lead review settled shared questions across all specs. `docs/specs/README.md` (decisions D1 to D41) and `docs/specs/P1-FOUNDATIONS.md` (sections F1 to F14) win over this file where they differ. Open product questions and their defaults are in `docs/specs/QUESTIONS.md`. What changes for this spec:

- Pings is generated from `PING_ROWS` and toggles call `reconcile()` (F6). No `cancelKind`, `rescheduleKind`, `src/lib/pings.ts` or `lib/schedule.ts` exist.
- Inbox items have the F7 shape (`key`, `fireAt`, `receivedAt`, `readAt`) and only the engine writes delivered pings (D19).
- `SettingsData` is F2. `signedIn` is derived from `mode` (D25). `lockAfterSec` replaces `lockAfterMs`. App lock defaults off (D29).
- `wipeAll()` is `eraseThisPhone()` in `src/lib/erase.ts` (D27). The typed word is "delete", trimmed, any case.
- Export ships in P1 as JSON without media (D28).
- Widget water step uses `waterStep()` from Water: 750 ml gives 188 ml, "¼ bottle" (D40).
- Stats are `useStat` ids from F5.1 (`inbox.unread`, `habits.doneToday`, `shell.tabDots`). No event bus (D37).
- The Gate hydration cap is 2 s (D33). Notification routing lives in `src/lib/notify/open.ts`.

## Absurd or funny today

Each item: what the user sees, why it is a problem, the fix, the phase.

1. **A stranger's name is yours.** A fresh install has `name: 'Raghhav'` (`src/lib/settings.ts:17`). Login even uses it as the placeholder (`src/app/Login.tsx:65`). The avatar and the Settings row say "R" and "Raghhav" until you type over them, and the default survives `deleteAll` (`Settings.tsx:37`). Problem: a new user opens someone else's phone. Fix: `name: ''`, no placeholder name, ask in onboarding. P1.
2. **"Unlock with fingerprint" signs you in without an account.** On a fresh install, tapping it with any enrolled finger sets `signedIn: true` and goes to `/` (`Login.tsx:45-48`). You skip Setup, skip the phrase and land on seeded Today as Raghhav. Problem: it is a login bypass, and it appears before any account exists. Fix: show it only when an account exists and `settings.onboarded` is true. P1.
3. **"Continue with Google" is not Google.** It asks you to type a name and an email, then trusts you (`Login.tsx:25-37`). Problem: a label that promises an identity provider and delivers a text box. Fix: P1 rename to "Start on this phone" with honest copy, P2 real Google sign-in. P1, P2.
4. **"Encrypted on this phone before it syncs."** Shown on Login (`Login.tsx:76`). Nothing is encrypted. Stores persist as plain JSON in AsyncStorage (`src/lib/store.ts:11-15`). Nothing syncs. Fix: remove until P2 ships encryption. P1.
5. **Sign out says "Your data stays encrypted on this phone."** (`Settings.tsx:80`). Same lie, and sign out only flips `signedIn` (`Settings.tsx:60-63`). The next person to open Login sees your name prefilled (`Login.tsx:21-22`). Fix: honest copy, and Login must not prefill after sign out unless the account is remembered on purpose. P1.
6. **The recovery phrase protects nothing.** 8 random words are saved in SecureStore (`phrase.ts:34-47`). No key is derived from them and no data is uploaded. The screen says "Lose your phone and this phrase, and your data is gone" (`Passphrase.tsx:54`) which implies the phrase restores data. It cannot. On web the phrase sits in plain AsyncStorage (`phrase.ts:35-40`). Fix: P1 hide the phrase step until P2 and say "Not needed yet" in Settings, P2 derive the key. P1, P2.
7. **Setup toggles that do nothing.** Contacts says "Pick people to import" and is "a saved choice only" (`perms.ts:30-31, 46-47`). Exact alarms, battery and usage default to ON (`auth/store.ts:17`) before anyone was asked. Turning on "App usage" opens a Settings page for a screen-time feature that shows sample data. Fix: defaults reflect real OS state, copy matches what exists. P1, P3.
8. **Setup's Continue goes to the recovery phrase, even from Settings.** Settings > Permissions opens Setup (`Settings.tsx:90`), but Continue always runs `go('Passphrase')` (`Setup.tsx:26`) and its back link says "Back to Login" (`Setup.tsx:30`). A signed-in person changing the battery switch lands on "Save your recovery phrase". Fix: `from` param, Continue becomes "Done" and returns to Settings. P1.
9. **First day creates nothing.** "My morning" and "My evening" both route to Main (`First.tsx:18-19`) and add no habits. Tapping them just shows the same empty-ish Today. Main also still seeds 5 habits with a 24 day streak (`habits/store.ts:15-57`), so First is unreachable in a sense: nothing sends you to a blank Today. Fix: starters create habits, Main redirects to First while there are no habits. P1.
10. **"My evening: Read, journal, sleep" ships habits that do not exist.** There is no journal habit or sleep habit in `HabitIcon` seeds (`habits/store.ts:16-20`). Fix: the starter copy must list exactly the habits it creates. P1.
11. **The inbox is Rohan's and Davidoff's.** `useInbox` initialises `items: seed` (`lib/inbox.ts:28-37`): "Rohan turns 27 at midnight", "Davidoff Cool Water ... Bought 3 Oct for 2,450", "Vitamin D taken", "Your week: 5 of 7 days on fire". The bell shows "4" for a person who has done nothing. Fix: empty seed, real items from delivered pings. P1.
12. **Real notifications never reach the inbox.** Only Supplies pushes to the inbox, and it does so when you set the reminder, not when it rings (`supplies/store.ts:126`). No listener calls `useInbox.push` on delivery (`_layout.tsx:41`). Pings says "Missed one? Everything lands in Notifications too." (`Pings.tsx:38`). It does not. Fix: record every delivered notification. P1.
13. **Inbox "when" is a frozen string.** `when: 'now'` stays "now" forever (`inbox.ts:28, supplies/store.ts:126`), and `earlier` is a seed flag that never flips at midnight (`inbox.ts:16`). Fix: store `receivedAt`, format at render, group by local day. P1.
14. **Tapping an inbox row can open the wrong thing.** Rows call `go(it.to)` with no id (`Inbox.tsx:29`). SupplyItem with no id falls back to the lowest-level item (`supplies/store.ts:141`), so the "Davidoff" row opens whichever supply is lowest. Fix: carry `params` in the item and the notification data. P1.
15. **Notification taps are lost on a cold start.** Only `addNotificationResponseReceivedListener` is used (`_layout.tsx:41`). A tap that launches the app never fires it. Fix: also read `getLastNotificationResponse` once. P1.
16. **A notification can open a screen that does not exist.** `to` is any string and goes straight to `go()` (`_layout.tsx:42-43`). A stale id after an update gives an unmatched-route screen. Fix: validate against a route table, fall back to Inbox. P1.
17. **Quiet hours cannot be changed or enforced.** Pings shows "10 pm to 6 am" and says "Medicine and wishes still ring" (`Pings.tsx:35`). No code writes `quietFrom` or `quietTo` and no scheduler reads them (grep: only `Pings.tsx`, `Alarms.tsx`, `settings.ts`). The row opens `AlarmEdit` with no alarm (`Pings.tsx:35`), while Alarms links its own "Quiet hours" row back to Pings (`Alarms.tsx:38`). You can circle forever. Fix: a real quiet-hours editor, enforced in one scheduling helper. P1.
18. **Ping copy disagrees with the code.** Water says "Every 2 hours, 9 am to 9 pm" (`Pings.tsx:13`), the seeded water alarm runs every 90 minutes until 8 pm (`alarms/store.ts:63`: gap 90, until 1200). Fix: derive the sub line from the alarm. P1.
19. **Turning a ping off does not stop the ping.** `toggle` flips a flag (`notify.ts:12`), and kinds are checked only when something is scheduled (`notify.ts:43`, `alarms/schedule.ts:69`). Already scheduled notifications keep ringing, and turning the kind back on does not reschedule. Fix: toggle cancels or restores by kind. P1.
20. **One switch silences unrelated things.** Task reminders and calendar reminders use the `squad` kind (`alarms/schedule.ts:98`, `calendar/remind.ts:8`). Turning off "Squad check-ins" kills your dentist reminder. Gadget, car and home reuse `refill` (REVIEW.md). Fix: ping kinds per feature. P4.
21. **Settings counts are typed in.** "6 on" for Wake-up calls is a literal (`Settings.tsx:83`). Settings > Kids "profile" count is real but the seed adds a child, Mira, to every account (`account/store.ts:29-36`). Fix: count from stores, seed kids only in demo. P1.
22. **"Sync: Synced 2 min ago" is a fiction.** `syncedAt: Date.now() - 2 * MIN` at first run (`account/store.ts:27`), nothing ever updates it and the row has no action (`Settings.tsx:79`). "Export and restore: Last tested 6 days ago" is the same trick (`account/store.ts:28`) and links to Vault, which is not a backup (`Settings.tsx:88`). Fix: honest states "Not syncing yet" and "Never backed up". P1, P2, P4.
23. **"Delete account and data" does not delete your data.** `deleteAll` removes AsyncStorage keys then resets 4 of 36 stores in memory (`Settings.tsx:29-38`). Habits, notes, vault, gym and the rest stay in memory, and persist again on their next write. Scheduled notifications are not cancelled, so the "deleted" user still gets pinged. Photos and audio copied by pickers stay on disk. There is no account to delete. Fix: one wipe routine that resets every registered store, cancels all notifications and removes files. P1.
24. **Delete asks twice with no timeout and no typed word.** First tap arms it, second tap wipes (`Settings.tsx:65-69`). The armed state never disarms, so a later stray tap deletes everything. Fix: a confirm sheet with a typed word, auto disarm. P1.
25. **App lock is on by default before you chose it.** `appLock: true` (`settings.ts:20`). Toggling it on prompts the fingerprint (`Settings.tsx:51-56`), and then the Gate prompts a second time because its effect reruns (`gate.tsx:46-56`). Fix: default off, ask in onboarding, one prompt. P1.
26. **App lock silently opens when biometrics are not enrolled.** `if (!has) return setLocked(false)` (`gate.tsx:38`). Remove your fingerprint and the lock is gone, without a message. It also ignores device PIN and pattern. Fix: use the enrolled level, allow device credential, and tell the user. P1.
27. **Turning on app lock with no fingerprint does nothing and says nothing.** `if (!ok) return;` (`Settings.tsx:53`). Fix: show a plain message. P1.
28. **You see Today for a flash before Login.** The Gate renders children first, then redirects in an effect (`gate.tsx:28-31, 59-61`). A signed-out user briefly sees seeded Today. Fix: render nothing or a splash until the route is decided. P1.
29. **Quit mid-onboarding and you skip it.** Only `signedIn` exists (`settings.ts:8`). Sign in, kill the app on Setup, reopen and you land on Main without the phrase or First. Fix: `onboarding.step` persisted, Gate routes to the unfinished step. P1.
30. **The Widget screen is unreachable and not a widget.** No `go('Widget')` exists anywhere in `src` (grep). It shows a preview titled "Home screen widgets" (`Widget.tsx:33`) with working buttons, and no Android widget exists (REVIEW.md). The copy "Day is lit. You ate." appears when there are no habits at all (`Widget.tsx:37`) because `next` is undefined for an empty list. "0 of 0" shows as a title (`Widget.tsx:35`). Fix: reach it from Settings as "Home screen widget" with honest copy until P3, fix empty states. P1, P3.
31. **Widget "Tonight" shows only the first birthday.** Two birthdays tomorrow show one (`Widget.tsx:50`). Fix: "Maya and 2 more". P1.
32. **Quick add says "Reminders" and never reminds.** `saveReminder` is called with `notifIds: []` and nothing schedules a notification (`QuickAdd.tsx:54`). "remind me to call mum at 5 pm" sits silently in a list. Fix: go through the shared reminder scheduler. P1.
33. **Quick add loses a name it cannot match.** "spoke to Sam" with no Sam in Squad files a note "Spoke to Sam" (`QuickAdd.tsx:40-45`) and tells you nothing. "gym done" with no gym habit becomes a note titled "gym done" (`parse.ts:55-61`). Fix: preview shows the true destination and an add-person or add-habit offer. P1.
34. **Quick add hardcodes sample phrases.** "spoke to Asha" is a chip for every user (`QuickAdd.tsx:23`), and "gym done" only works if you have a Gym habit. Fix: build chips from your own people and habits, or show generic forms. P1.
35. **Quick add has no feedback and no undo.** Save clears the field and jumps to Today (`QuickAdd.tsx:69-74`) with no toast. A wrong "drank 5000 ml" is added with no cap (`parse.ts:31-36`, `water/store.ts:36`). Fix: toast with Undo, sane caps. P1.
36. **Quick add "Type or say it".** The sub line promises voice (`QuickAdd.tsx:77`). There is no mic button. Fix: "Type it. We file it." or add keyboard dictation hint. P1.
37. **The avatar breaks on real names.** `name.slice(0, 1).toUpperCase()` (`ui/screen.tsx:86`, `Settings.tsx:75`) shows half an emoji for "🙂 Sam" and an empty circle for an empty name. Fix: `Array.from(name.trim())[0]` with a person glyph fallback. P1.
38. **Bell badge has no cap.** `String(unread)` in an 18 px pill (`ui/screen.tsx:80`). 120 unread overflows. The a11y label says "0 new" with no unread (`screen.tsx:75`). Fix: "99+" and "Notifications". P1.
39. **The tab bar labels are 11 pt.** (`ui/screen.tsx:117`). Hard to read for many people and ignores font scale limits. Fix: 12 pt minimum, scale cap. P4.
40. **Tab bar covers inputs.** It is absolutely positioned (`screen.tsx:107`) and stays visible with the keyboard open on tab screens that have fields (Squad search, Glow food). Fix: hide while the keyboard is open. P4.
41. **Settings is a pushed screen with a Today tab bar.** `Screen tab="today"` (`Settings.tsx:74`) with a back link. Tab shows Today as active while you are in Settings. Fix: no tab bar on Settings, or neutral state. P1.
42. **"Language: English" row does nothing.** `Row first title="Language" trail="English"` has no handler (`Settings.tsx:93`). Fix: remove until localisation exists. P1.
43. **Times are strings.** `'10:00 pm'` in settings and `briefTime: '7:00 am'` (`settings.ts:22-23`, `account/store.ts:26`). `parseTime` silently falls back to 9:00 on bad input (`notify.ts:29`). Fix: minutes after midnight. P1.
44. **Sample photos, prices and currency.** The Inbox sample shows "2,450" as plain digits (`inbox.ts:30`). Fix: Intl currency when a price is real. P1.
45. **Passphrase screen has no Show or Hide and no screenshot guard.** Eight words on screen in recents. Fix: `FLAG_SECURE` on this screen and a hidden-by-default option. P4.
46. **Permissions rows look granted when they are not.** `notifications: true` default (`auth/store.ts:17`), but the OS may say denied. A returning user sees a switch ON that does nothing. Fix: read the OS state on focus. P1.
47. **Passphrase "I saved it" is an honour system.** One tap marks `phraseSaved` (`Passphrase.tsx:34-37`). Fix: P2 ask for 2 random words before it counts. P2.
48. **`uid()` is `Math.random`.** (`lib/store.ts:19`). Collides across devices in P2. Fix: `newId()`, a UUID v4 from `expo-crypto` `randomUUID()` (D5). P1.

## Screens

### Login (`src/app/Login.tsx`)
- Purpose: first screen of a signed-out app. Start an account or unlock the existing one.
- Works today:
  - Artboard copy matches: "Betterish", "Your whole life, a little better. Ish.", "Continue with Google", "Unlock with fingerprint" (`Login.tsx:57-74`).
  - Name is required before the account is made (`Login.tsx:34`). Keyboard avoids buttons (`Login.tsx:52`). Logo has an a11y label (`Login.tsx:54`).
  - Biometric prompt is skipped safely on web and when hardware or enrollment is missing (`Login.tsx:41-43`).
  - Redirects signed-out users here from any screen outside `OPEN` (`gate.tsx:11, 30`).
- Fake or broken today:
  - Account is local: name and email typed by hand, `signedIn: true` (`Login.tsx:32-37`). Email is never validated.
  - Placeholder "Raghhav" (`Login.tsx:65`). Name and email prefilled from the previous user (`Login.tsx:21-22`).
  - Fingerprint unlock sets `signedIn` with no account check and goes to `/` (`Login.tsx:45-48`).
  - "Encrypted on this phone before it syncs." is false (`Login.tsx:76`).
  - Both buttons show to everyone in every state. The "start" step then reveals fields in place, shifting the layout (`Login.tsx:53, 61-72`).
  - Sign-in goes to Setup every time, even for a returning user (`Login.tsx:36`).
  - No Try with sample data switch, as REVIEW.md S1 requires. No loading state, no offline state.
- Spec for real behaviour:
  1. State machine with three modes: `new` (no account on device), `returning` (account exists and `onboarded`), `signedOut` (signed out but account remembered). `new` shows "Start on this phone" and the sample data switch. `returning` and `signedOut` show "Unlock with fingerprint" first and "Use another account" second. Unlock is hidden when no account exists.
  2. P1 start flow: one button "Start on this phone". Next screen asks name only (no email). Name trimmed, at least 1 character and no upper limit, no control characters, emoji allowed. Error copy: "Add a name to start." Saves `settings.name`, sets `settings.mode = 'local'` and `settings.createdAt`, sets `onboarding.step = 'wake'`, routes to Onboard (see Onboarding flow).
  3. P2 start flow: button "Continue with Google" uses `@react-native-google-signin/google-signin`. Name, email and photo come from the Google profile. Cancel returns to Login with no error. Network failure shows "Could not reach Google. Try again or start on this phone." Start on this phone stays available as a local-only account that can link Google later.
  4. Sample data switch: a text link under the buttons "Try with sample data" on `new` mode. It sets `settings.demo = true`, calls `applyDemo(true)`, sets `onboarded = true`, `signedIn = true`, name to "Sample", and routes to `/`. Demo mode shows a persistent chip "Sample data" in Settings only, not on every screen.
  5. Fingerprint: uses `LocalAuthentication.authenticateAsync` with device credential fallback allowed. Success sets `signedIn = true` and routes to `/` only if `onboarded`, otherwise routes to the saved onboarding step. Cancel shows nothing. Lockout shows "Too many tries. Try again in 30 seconds." Not enrolled shows "Set up a fingerprint or PIN in your phone settings first."
  6. Remove the false encryption line. P1 footer: "Your data stays on this phone." P2 footer: "Encrypted on this phone before it syncs." only after encryption ships.
  7. Offline: P1 fully offline. P2 Google sign-in needs network, show the offline message and keep the local option.
  8. Accessibility: both buttons 54 pt, role button, labels equal visible text. Name field label "Name", `autoComplete="name"`, `textContentType="name"`. Error is announced with `accessibilityLiveRegion="polite"`. Focus order: mark, title, tagline, fields, primary, secondary, footer. Keyboard Done submits.
  9. Edge cases: a 200 character name is kept whole. Right-to-left names render. Pasted name with newline is flattened. Sign-in twice quickly is guarded by a `busy` flag. Biometric prompt interrupted by a phone call resolves as cancel.
  10. Never prefill name from a previous user after sign out unless `rememberAccount` is true, which the user chooses on sign out.
- Data model:
```ts
type Account = {
  id: string
  name: string
  email: string | null
  googleSub: string | null
  mode: 'local' | 'google'
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
```
- Dependencies: `expo-local-authentication`, `expo-router`, `@/lib/settings`, `@/lib/demo` (new), P2 `@react-native-google-signin/google-signin`, Android OAuth client, `useSettings`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Login-01 | P1 | unit | Fresh `useSettings` | Read `name` | It is the empty string |
| START-Login-02 | P1 | component | No account on device | Render Login | "Unlock with fingerprint" is not rendered, "Start on this phone" is |
| START-Login-20 | P1 | component | First launch | Render Login | One line lists what the app holds (habits, birthdays, water, meds, notes, reminders) |
| START-Login-03 | P1 | component | Name field empty | Tap Start | "Add a name to start." shows, no state change |
| START-Login-04 | P1 | component | Name is "  Sam  " | Submit | `settings.name` is "Sam", `onboarding.step` is `wake` |
| START-Login-05 | P1 | unit | Name of 41 characters | Validate | Result is valid, no length limit |
| START-Login-06 | P1 | e2e (Playwright) | Fresh storage | Open `/` | Login shows with no Today flash, and the first frame is not Today |
| START-Login-07 | P1 | e2e (Playwright) | Fresh storage | Tap "Try with sample data" | Today shows the sample habits and `settings.demo` is true |
| START-Login-08 | P1 | e2e (Maestro) | Account exists, biometrics enrolled | Tap Unlock and approve | Today opens |
| START-Login-09 | P1 | component | Account exists, `onboarded` false | Unlock succeeds | Routes to saved onboarding step, not `/` |
| START-Login-10 | P1 | component | Biometrics not enrolled | Tap Unlock | "Set up a fingerprint or PIN in your phone settings first." shows |
| START-Login-11 | P1 | component | Signed out with `rememberAccount` false | Render Login | Name field is empty |
| START-Login-12 | P1 | component | Any state | Render | No text contains "Encrypted" in P1 |
| START-Login-13 | P1 | component | Screen reader on | Focus buttons | Each has role button and a label equal to its text and height at least 54 |
| START-Login-14 | P2 | component | Google mock returns profile | Tap Continue with Google | Name, email, `googleSub` set, mode is `google` |
| START-Login-15 | P2 | component | Google cancels | Tap Continue with Google | Back on Login, no error text |
| START-Login-16 | P2 | component | Network down | Tap Continue with Google | Offline message shows and local option remains |
| START-Login-17 | P1 | unit | Double tap Start in 50 ms | Handler runs | Account is created once |

### Setup (`src/app/Setup.tsx`)
- Purpose: ask for the permissions the app can use, one switch each. Also opened from Settings > Permissions.
- Works today:
  - Six rows match the artboard titles and subs (`perms.ts:8-15`, artboard `Setup.dc.html`).
  - Notifications request runs on Continue when on (`Setup.tsx:21-27`). Exact alarms uses `requestExactAlarmPermissionsAsync` (`perms.ts:38-39`). Location uses foreground permission (`perms.ts:42-43`). Battery and usage open the system page (`perms.ts:40-41, 44-45`).
  - Failure to request returns false rather than crashing (`perms.ts:49-52`).
- Fake or broken today:
  - Contacts returns `true` with no request (`perms.ts:46-47`). Usage and battery return `true` after only opening a page, with no way to know whether the user enabled them.
  - Defaults `notifications`, `exactAlarms`, `battery` true (`auth/store.ts:17`) regardless of OS state. Switch state is never reconciled with the OS after the first set (`Setup.tsx:11-19`).
  - Continue always routes to Passphrase and back link is always Login (`Setup.tsx:26, 30`), including when opened from Settings.
  - Denied permissions leave the switch OFF with no explanation and no path to system settings (`Setup.tsx:18`).
  - "Betterish works without the last three." (`Setup.tsx:33`) is fine for contacts, location, usage, but exact alarms and notifications are what the app needs, and the copy says nothing about that.
  - Location in the manifest is foreground only. The map promise of background sharing needs a second permission and is not requested.
  - Permission state lives in `useAuth.perms` and is persisted, so it drifts from the OS.
- Spec for real behaviour:
  1. Switch state is derived from the OS on mount and on app resume, not persisted. `useAuth.perms` becomes a cache with `checkedAt`. A switch ON means the OS grants it.
  2. Flipping a switch ON requests it. Granted keeps it ON. Denied returns it to OFF and shows an inline line under the row: "Blocked. Open phone settings to allow it." with a link row "Open settings" (`Linking.openSettings`). "Don't ask again" is detected by `canAskAgain === false`.
  3. Flipping ON for battery and usage opens the system page. On return (AppState active) re-check. Android has `isIgnoringBatteryOptimizations` via a small Expo module (P3) and Usage Access via `AppOpsManager` (P3). Until P3, these two rows say "Opens phone settings" as the sub and show no state.
  4. Flipping OFF a granted permission cannot revoke it. The switch OFF then means "do not use it". Row sub on OFF: "Turn it off in phone settings to fully stop it." where applicable. Notifications OFF cancels no notifications but gates new ones.
  5. Contacts: P1 row is hidden because it does nothing. P3 uses `expo-contacts` `requestPermissionsAsync`. Location in P2 asks foreground first, then background in a second step on Map when the user starts sharing, with Android's required explanation sheet.
  6. Continue from onboarding goes to the next onboarding step. Opened from Settings (`?from=Settings`), the button reads "Done" and returns to Settings, and the back link reads "Settings". Back never loses switch state.
  7. Notifications denied on Android 13 or later blocks all pings. Show a banner at top: "Notifications are off. Pings cannot reach you." with "Open settings".
  8. Exact alarms on Android 14 may be denied by default. When denied, the engine schedules inexact triggers (D17), and the midnight wish row shows "Might arrive a few minutes late." P4 adds the fallback message required by REVIEW.md.
  9. Loading: rows show a skeleton for up to 300 ms while OS state is read. Error: a thrown request shows "That did not work. Try again."
  10. Accessibility: each row is one `switch` element with label "Notifications, on" style state. Row height 56 minimum. Inline messages are live regions.
  11. Web: notifications, contacts, location, usage and battery rows are hidden, and the screen shows "Permissions are for the phone app." Continue works.
  12. Edge cases: user revokes in system settings while the screen is open (resume re-checks). Android 12 and lower have no POST_NOTIFICATIONS prompt and treat as granted. Device with no battery optimisation page falls back to `openSettings`.
- Data model:
```ts
type PermKey = 'notifications' | 'exactAlarms' | 'battery' | 'contacts' | 'location' | 'usage'
type PermState = {
  key: PermKey
  status: 'granted' | 'denied' | 'blocked' | 'unknown'
  wanted: boolean
  checkedAt: number
}
type PermsCache = {
  id: string
  perms: Record<PermKey, PermState>
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
```
- Dependencies: `expo-notifications`, `expo-location`, `expo-contacts` (P3), Expo module for usage access and battery (P3), `Linking`, `AppState`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Setup-01 | P1 | unit | OS returns granted for notifications | `readPerms()` | `notifications.status` is `granted` and not read from persisted store |
| START-Setup-02 | P1 | component | OS denies request | Flip Notifications ON | Switch returns OFF and "Blocked. Open phone settings to allow it." shows |
| START-Setup-03 | P1 | component | `canAskAgain` false | Flip ON | "Open settings" row calls `Linking.openSettings` |
| START-Setup-04 | P1 | component | Opened with `from=Settings` | Render | Button reads "Done", back link reads "Settings" |
| START-Setup-05 | P1 | component | Opened from onboarding | Tap Continue | Routes to next onboarding step, not Passphrase |
| START-Setup-06 | P1 | component | Contacts row, P1 | Render | Contacts row is not rendered |
| START-Setup-07 | P1 | component | Notifications denied | Render | Banner "Notifications are off. Pings cannot reach you." shows |
| START-Setup-08 | P1 | component | Request throws | Flip ON | Switch OFF and "That did not work. Try again." shows |
| START-Setup-09 | P1 | component | App returns from background after user granted in settings | AppState active | Switch is ON without a tap |
| START-Setup-10 | P1 | component | Screen reader | Focus a row | Announces name and state, height at least 56 |
| START-Setup-11 | P1 | e2e (Playwright) | Web export | Open Setup | "Permissions are for the phone app." shows and Continue works |
| START-Setup-12 | P3 | e2e (Maestro) | Fresh install on Android 14 | Flip Contacts ON and allow | Switch ON and OS shows granted |
| START-Setup-13 | P3 | e2e (Maestro) | Battery row | Flip ON, allow in system page, return | Switch ON |
| START-Setup-14 | P4 | component | Exact alarm denied | Open Pings | "Might arrive a few minutes late." shows under Midnight wishes |

### Passphrase (`src/app/Passphrase.tsx`)
- Purpose: show the recovery phrase once and make the user save it.
- Works today:
  - Loads or creates 8 words, 64 bits, in SecureStore (`phrase.ts:27-47`). Words come from `Crypto.getRandomBytes` (`phrase.ts:30`).
  - Copy button with "Copied" for 2 s (`Passphrase.tsx:29-32, 23-27`). I saved it is disabled until words load (`Passphrase.tsx:42`).
  - Reachable from Settings with `from` so back returns there (`Passphrase.tsx:36-37`, `Settings.tsx:89`).
  - Words have an a11y label (`Passphrase.tsx:44`).
- Fake or broken today:
  - The phrase is unused. No key derivation, no upload, no restore flow, so "It brings your data back on a new phone." (`Passphrase.tsx:41`) is false.
  - Opening Passphrase from Settings generates a phrase if none exists, which silently makes a second identity if SecureStore was cleared.
  - Copy puts the phrase in the system clipboard with no expiry (`Passphrase.tsx:30`).
  - Web stores the phrase in plain AsyncStorage (`auth/store.ts:11`, `phrase.ts:35-40`).
  - `loadPhrase().catch(() => setWords([]))` leaves a blank card and a disabled button with no message (`Passphrase.tsx:20`).
  - Entropy: 8 words from 256 gives 64 bits. That is thin for protecting a key that guards a life archive. Words list has duplicates risk across ranges (`phrase.ts:9-24` includes 'quiet' and others, no check that 256 are unique).
  - No way to enter a phrase on a new phone.
  - Artboard shows "Sample words." in the design as a note, which must not ship (`Passphrase.dc.html`), and the code correctly omits it.
- Spec for real behaviour:
  1. P1: hide Passphrase from onboarding. Settings row "Recovery phrase" shows trail "Not needed yet" and opens a sheet "Your phrase will protect cloud sync when it arrives." No phrase is generated until P2.
  2. P2: phrase is 12 words from a 2048 word list (BIP39 English), 128 bits, generated on first sign-in with sync. A key is derived with scrypt or Argon2id (salt random, stored with the account) and held in SecureStore. The key encrypts record payloads before upload (see Cross-feature contracts).
  3. P2 onboarding step: show the phrase, then "Check it": ask for 3 random word positions (for example 2, 7, 11). Only a correct answer sets `phraseSaved`. Copy: "Type words 2, 7 and 11." Wrong answer: "Not quite. Check your paper copy."
  4. P2 restore: on a new phone, Login after Google shows "Enter your recovery phrase". 12 word inputs with suggestions, paste support, whitespace and case tolerant. Wrong phrase: "That phrase does not match this account." After 5 tries wait 30 seconds. Restore downloads encrypted records and decrypts them.
  5. Copy action: clipboard cleared after 60 s where the OS allows (`Clipboard.setStringAsync('')` on timer when the app is foreground), and Android sensitive flag via `expo-clipboard` option. Copy label "Copy", then "Copied".
  6. Screen is hidden from recents and screenshots: `FLAG_SECURE` on Android while mounted (via Expo module or `expo-screen-capture`).
  7. Words are hidden behind "Show phrase" when the screen opens from Settings, and require app lock auth if enabled.
  8. Loading shows a skeleton. Error from SecureStore shows "Could not read your phrase. Try again." with a Retry button. Never auto-create a new phrase when an account has `phraseSaved` true. Regeneration needs an explicit "Make a new phrase" with a warning that old backups will not open.
  9. Web: no phrase, because there is no secure store. The route shows "The recovery phrase lives on your phone."
  10. Accessibility: the card is one element with label "Recovery phrase, 12 words" and a "Read words" button, because reading words aloud by default leaks them. Word number and word are separate for sighted layout. Targets 44 pt. Copy and I saved it are 54 pt.
  11. Edge cases: two quick taps on "I saved it". Rotation. Backgrounding mid-screen. Phone with no secure hardware (Expo SecureStore still works, warn once). Phrase containing a word list duplicate in positions (uniqueness unit test over the list).
- Data model:
```ts
type RecoveryKey = {
  id: string
  accountId: string
  saltB64: string
  kdf: 'argon2id' | 'scrypt'
  verifiedAt: number | null
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
```
The phrase itself never leaves SecureStore and is never in a persisted store.
- Dependencies: `expo-secure-store`, `expo-crypto`, `expo-clipboard`, `expo-screen-capture` (P2), a BIP39 list, an Argon2 or scrypt library (`react-native-quick-crypto` or `@noble/hashes`).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Passphrase-01 | P1 | component | Onboarding, P1 | Finish wake step | Passphrase is not in the flow |
| START-Passphrase-02 | P1 | component | Settings, P1 | Render Recovery phrase row | Trail reads "Not needed yet" and no phrase is generated |
| START-Passphrase-03 | P1 | unit | Word list | Check uniqueness | All words unique |
| START-Passphrase-04 | P2 | unit | `generatePhrase()` | Call 1000 times | Each has 12 words from the 2048 list and the entropy is 128 bits |
| START-Passphrase-05 | P2 | unit | Phrase and salt | `deriveKey` twice | Same key. Different salt gives a different key |
| START-Passphrase-06 | P2 | component | Phrase shown | Answer check with right words | `verifiedAt` set |
| START-Passphrase-07 | P2 | component | Phrase shown | Answer check with a wrong word | "Not quite. Check your paper copy." and `verifiedAt` stays null |
| START-Passphrase-08 | P2 | component | SecureStore throws | Render | "Could not read your phrase. Try again." and Retry button |
| START-Passphrase-09 | P2 | unit | Account has `verifiedAt` and SecureStore empty | `loadPhrase()` | Throws, does not generate a new phrase |
| START-Passphrase-10 | P2 | e2e (Maestro) | Android | Open screen | Screenshot is blocked (`FLAG_SECURE`) |
| START-Passphrase-11 | P2 | component | Copy pressed | 60 s pass | Clipboard is cleared |
| START-Passphrase-12 | P2 | component | Restore, wrong phrase 5 times | Submit again | 30 second wait message shows |
| START-Passphrase-13 | P2 | e2e (Maestro) | Account with records, new install | Enter correct phrase | Records appear after decrypt |
| START-Passphrase-14 | P4 | component | Screen reader | Focus card | One element, label "Recovery phrase, 12 words", words not read until Read words |

### First (`src/app/First.tsx`)
- Purpose: the first-run Today. Starts a routine in one tap.
- Works today:
  - Copy matches the artboard (`First.tsx:11-22`, `First.dc.html`).
  - "Add a habit" opens Routine (`First.tsx:14`). "Add your first birthday" opens PersonAdd (`First.tsx:22`).
- Fake or broken today:
  - Starter rows go to Main and create nothing (`First.tsx:18-19`).
  - Nothing sends a new user to First except Passphrase (`Passphrase.tsx:37`). Main always shows the seeded routine, so First is a dead end shown once.
  - No way back to First after leaving it, and it is not a tab root, so `Screen tab="today"` shows Today active on a page that is not Today (`First.tsx:10`).
  - "My morning: Wake, paath pooja, gym" is an assumption about culture and lifestyle. "My evening: Read, journal, sleep" lists habits the app cannot create.
  - Not themed to what onboarding already knows (wake time, picked habits).
- Spec for real behaviour:
  1. First is not a route to visit. It is the empty state of Main. When `habits.length === 0` and `onboarded`, `index.tsx` renders the First content in place. Keep `src/app/First.tsx` as the artboard component exported for reuse, and Main imports it.
  2. If onboarding already created habits, First never shows. If the user deletes every habit later, First shows again with the same copy. Header sub "Day one. No pressure." becomes "Nothing planned yet" after the first day. Date compare uses `settings.createdAt` and local day.
  3. Starters create real habits with real defaults. "My morning" creates Wake up (at `settings.wakeMinutes`), Move (gym name "Gym" is changeable), Read. Copy is generated from the habits the starter will create: "Wake, move, read". "My evening" creates Read, Journal (links to Journal), Wind down (bedtime). Names come from a starter table, not hardcoded in the screen.
  4. Starter rows show a confirm sheet: "Add 3 habits: Wake up, Gym, Read." Buttons "Add them" and "Cancel". After adding, the row shows a check and Main shows the habits with no streak (zero flames) and a toast "3 habits added. Undo".
  5. Starters skip habits that already exist by name (case insensitive).
  6. "Add your first birthday" opens PersonAdd with `from=First`. After save returns to Today and the row disappears when `people.length > 0`. In P3 the row becomes "Import birthdays from contacts" when permission is available.
  7. Water: a third row "Set your water goal" opens Water when `water.goalSetByUser` is false.
  8. Starter habits schedule their reminders through the shared alarm helper only when notifications are granted. If denied, the toast adds "Pings are off."
  9. Zero state numbers: streak chip shows 0 and the flame is unlit. No milestone fires for 0.
  10. Accessibility: each row is a link or button with a label that says what happens ("Add 3 habits: Wake up, Gym, Read"). Hero button 54 pt. Heading roles on title.
  11. Edge cases: user taps the same starter twice (idempotent), offline (works), midnight during the sheet (habit `since` uses the day when confirmed), small screens (wrap).
- Data model: reads `Habit` and `Person` owned by other groups. Owns:
```ts
type Starter = {
  id: 'morning' | 'evening'
  title: string
  habits: { key: string, name: string, minutes: number | null, days: boolean[] }[]
}
```
Starters are static data, so no sync fields. Created habits carry their own `id`, `createdAt`, `updatedAt`, `deletedAt` from the Habits group.
- Dependencies: `habits` store (`add`), `alarms` (reminder per habit), `squad`, Journal route, `settings.wakeMinutes`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-First-01 | P1 | component | Onboarded, 0 habits | Render Main | First content shows in place of the habit card |
| START-First-02 | P1 | component | Onboarded, 1 habit | Render Main | First content is hidden |
| START-First-03 | P1 | component | 0 habits | Tap "My morning" and confirm | Three habits exist and Main lists them |
| START-First-04 | P1 | unit | Habit "Read" exists | Apply evening starter | No duplicate "Read" is added |
| START-First-05 | P1 | component | Starter added | Tap Undo in toast | Habits are removed and scheduled notifications cancelled |
| START-First-06 | P1 | component | Wake time 7:15 | Apply morning starter | Wake up habit time is 435 |
| START-First-07 | P1 | component | Notifications denied | Apply starter | Toast includes "Pings are off." |
| START-First-08 | P1 | component | 0 people | Render | "Add your first birthday" row shows. With 1 person it is hidden |
| START-First-09 | P1 | unit | Starter table | Check copy | Row sub equals the joined names of the habits it creates |
| START-First-10 | P1 | component | Empty Today | Read streak chip | Shows 0 and the flame is unlit, no Celebrate opens |
| START-First-11 | P1 | e2e (Playwright) | Fresh storage, finish onboarding with no habits | Land on Today | First content shows with the artboard text |
| START-First-12 | P1 | component | Screen reader | Focus starter row | Label lists the habits created |
| START-First-13 | P3 | component | Contacts granted | Render | Row reads "Import birthdays from contacts" |

### Settings (`src/app/Settings.tsx`)
- Purpose: account, pings, lock, sync status, sign out, permissions, appearance, delete.
- Works today:
  - Appearance Pills write `settings.appearance` and the theme reads it (`Settings.tsx:94-98`, `theme/index.tsx:4`).
  - Travel time toggle writes the account store (`Settings.tsx:84`). Kids count is derived (`Settings.tsx:71, 85`).
  - Pings count is derived from `usePings` (`Settings.tsx:45, 77`).
  - Recovery phrase row shows Saved or Not saved (`Settings.tsx:89`).
  - Delete wipes AsyncStorage keys with the `lokin.` prefix and the phrase (`Settings.tsx:29-33`).
- Fake or broken today:
  - Sync row: `ago(syncedAt)` from a seeded fake time, no action (`Settings.tsx:79`, `account/store.ts:27`).
  - Export and restore: `ago(exportTestedAt)` fake and links to Vault (`Settings.tsx:88`).
  - Wake-up calls trail "6 on" is a literal (`Settings.tsx:83`).
  - Language row is inert (`Settings.tsx:93`).
  - Sign out copy lies (`Settings.tsx:80`) and does not confirm. Sign out keeps scheduled notifications and in-memory stores.
  - `deleteAll` resets only squad, account, auth, pings, settings (`Settings.tsx:33-37`). Cancels no notifications and removes no files. "Delete account" has no account to delete.
  - Delete confirm is an armed state with no timeout (`Settings.tsx:65-69`).
  - App lock toggle: double prompt, silent failure, default on (see Absurd 25 to 27).
  - Avatar initial uses `slice(0, 1)` (`Settings.tsx:75`). Name is not editable anywhere. Email is only displayed.
  - Quiet hours is not reachable from Settings. Daily brief time is only editable in Brief.
  - Kids profile count shows a seeded child (`account/store.ts:29`).
  - Shows tab bar for Today (`Settings.tsx:74`).
  - Rows with both `to` and `onPress` (Sign out, Recovery phrase) depend on `Group` precedence, so behaviour is unclear (`Settings.tsx:80, 89`).
  - No demo switch, no "Clear sample data", no export, no About, no version, no feedback, no licence list.
- Spec for real behaviour:
  1. Sections in order. Account: avatar, name, email (editable name sheet). Pings and sound: Pings, Quiet hours, Wake-up calls. Privacy: App lock, Recovery phrase, Permissions. Data: Sync, Export and restore, Sample data, Delete. App: Appearance, Time format, First day of week, Home screen widget, About.
  2. Name: tap row opens a sheet with a field, any length, Save. Updates avatar and greetings at once.
  3. Pings row trail: `N on` from `usePings` where N counts kinds on. Zero shows "All off". Wake-up calls trail: count of alarms with `on` from `useAlarms`. Zero alarms shows "None".
  4. Quiet hours row: trail "10 pm to 6 am" from `settings.quietFromMin` and `quietToMin`. Opens the new QuietHours sheet with two real time pickers (`@react-native-community/datetimepicker`), a switch "Medicine and wishes still ring" and an Off state. Wraps midnight. Same minute for both means off.
  5. App lock: toggling ON checks enrolled level (`getEnrolledLevelAsync`), prompts once, sets `appLock`. The Gate must not prompt again on that change. Not enrolled: "Set up a fingerprint or PIN in your phone settings first." Toggling OFF prompts once. Web: row hidden.
  6. Sync (P1): sub "Not syncing yet", trail "Off". Tapping explains "Sync arrives with accounts. Your data is on this phone only." P2: states Synced HH:MM, Syncing, Offline, Failed with Retry and last error. Time is `lastSyncAt` written by the sync engine only.
  7. Export and restore (D28). P1: the row opens a sheet with one action "Export everything" that writes `registry.snapshotAll()` as `betterish-export-YYYY-MM-DD.json` and opens the share sheet (`expo-sharing`). Media files are not in the P1 file, and the sheet says so: "Photos and recordings are not in this file yet." Trail reads "Never" or "Last export 3 days ago" from `exportState.lastAt`. P4 adds media, restore with `expo-document-picker`, a version check and a dry run summary "Found 214 records. Replace what is on this phone?".
  8. Sample data row: P1 shows "Sample data" with a switch bound to `settings.demo`. ON is allowed only if all stores are empty, else the row sub reads "Clear your data first." and the switch is disabled. OFF opens a confirm: "Remove sample data? This clears every screen. Your own data is untouched." This is only offered when `demo` is true. On confirm calls `applyDemo(false)` which wipes (see Demo switch).
  9. Sign out: confirm sheet "Sign out of Betterish? Your data stays on this phone." Buttons "Sign out", "Cancel". On confirm sets `signedIn: false`, locks, keeps stores, routes to Login in `signedOut` mode. Notifications stay scheduled. P2 also stops sync and clears tokens.
  10. Delete: opens a sheet "Delete everything" listing what goes (habits, notes, vault, photos kept by Betterish, scheduled pings, phrase), asks to type "delete" (trimmed, any case), with a Cancel. On confirm run `eraseThisPhone()` (`src/lib/erase.ts`, P1-FOUNDATIONS F1): reset every registered store to `empty()`, remove all `lokin.` AsyncStorage keys, `Notifications.cancelAllScheduledNotificationsAsync()`, delete app-owned files in `documentDirectory/betterish`, delete SecureStore keys, reset settings to defaults with `signedIn: false`, then route to Login. P2 also calls `DELETE /account` and shows "Your cloud copy is gone" or an error with Retry. If the cloud call fails local wipe still runs and the error is shown.
  11. Language row removed until localisation. Time format row: "Match phone", "12 hour", "24 hour". Used by every time formatter.
  12. Appearance row is inline Pills as today. Tapping a pill applies at once. Persist across restart.
  13. Home screen widget row opens Widget (P1 preview, P3 shows install steps).
  14. About: version from `expo-constants`, build, "Open source licences", "Send feedback" (mail intent). Version tap 7 times shows debug tools in dev only.
  15. Remove the bottom tab bar from Settings. Back link "Today".
  16. Rows with both `to` and `onPress` are not allowed. Lint rule in `Group` type: either `to` or `onPress`.
  17. Empty and long data: a 40 character name wraps, never truncates. Email with 60 characters wraps.
  18. Offline: all P1 settings work. P2 sync row shows Offline.
  19. Accessibility: rows are buttons with labels like "App lock, on". Switches announce state. Danger rows have role button and a hint "Opens a confirmation". Targets at least 50 high.
  20. Edge cases: appearance change while locked, delete while offline, delete during a sync, name with emoji, sign out then back in as the same account, two taps on a destructive confirm.
- Data model:
```ts
type SettingsRecord = {
  id: 'settings'
  name: string
  email: string | null
  accountId: string | null
  signedIn: boolean
  onboarded: boolean
  demo: boolean
  appLock: boolean
  appearance: 'system' | 'light' | 'dark'
  timeFormat: 'system' | '12h' | '24h'
  weekStart: 'system' | 'mon' | 'sun'
  quietFromMin: number
  quietToMin: number
  quietOn: boolean
  wakeMinutes: number | null
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
```
- Dependencies: `expo-local-authentication`, `expo-constants`, `@react-native-community/datetimepicker`, `expo-sharing`, `expo-document-picker`, `expo-file-system`, `@/lib/demo`, `@/lib/erase` (new), `useAlarms`, `usePings`, P2 API client.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Settings-01 | P1 | component | 3 alarms on | Render | Wake-up calls trail is "3 on". With none it is "None" |
| START-Settings-02 | P1 | component | 4 ping kinds on | Render | Pings trail is "4 on" |
| START-Settings-03 | P1 | component | Fresh store | Render | No row shows "Raghhav", "Mira" or a sync time |
| START-Settings-04 | P1 | component | Edit name to "Sam 🙂" | Save | Row shows "Sam 🙂", avatar shows "S" |
| START-Settings-05 | P1 | component | Name empty | Render avatar | A person glyph shows, not an empty circle |
| START-Settings-06 | P1 | component | Enrolled biometrics | Toggle App lock ON | Prompt called once and `appLock` true, and Gate does not prompt again |
| START-Settings-07 | P1 | component | Not enrolled | Toggle App lock ON | Message shows and `appLock` stays false |
| START-Settings-30 | P1 | component | No account on this phone | Render | No Sign out row; Erase this phone stays |
| START-Settings-08 | P1 | component | Sign out (signed in) | Tap | Confirm sheet shows. Cancel changes nothing |
| START-Settings-09 | P1 | component | Sign out confirmed | Done | `signedIn` false, stores unchanged, route is Login |
| START-Settings-10 | P1 | unit | Stores with data and scheduled pings | `eraseThisPhone()` | Every registered store equals `empty()`, cancel-all called, AsyncStorage has no `lokin.` key |
| START-Settings-11 | P1 | component | Delete sheet | Type "delet", then " Delete " | Button disabled for "delet", enabled for " Delete " (trimmed, case-insensitive) |
| START-Settings-12 | P1 | component | Delete sheet open 60 s | Wait | Sheet is closed and disarmed |
| START-Settings-13 | P1 | component | Demo true | Toggle off and confirm | All stores empty and `demo` false |
| START-Settings-14 | P1 | component | User data present, demo false | Render Sample data row | Switch is disabled with "Clear your data first." |
| START-Settings-15 | P1 | component | Quiet hours sheet | Pick 11 pm to 7 am | `quietFromMin` 1380 and `quietToMin` 420 |
| START-Settings-16 | P1 | component | Time format 24 hour | Render Pings trail | Shows "22:00 to 06:00" |
| START-Settings-17 | P1 | component | Settings screen | Render | No tab bar and back link reads "Today" |
| START-Settings-18 | P1 | component | Any Group row | Type check | A row with both `to` and `onPress` fails type check |
| START-Settings-19 | P1 | e2e (Playwright) | Switch appearance to Dark | Reload | Dark theme persists |
| START-Settings-20 | P1 | component | Sync row P1 | Render | Sub "Not syncing yet", trail "Off", no relative time |
| START-Settings-21 | P2 | component | Sync fails | Render | "Failed" with Retry and last error time |
| START-Settings-22 | P2 | e2e (Maestro) | Signed in with cloud data | Delete everything | Cloud delete called and local wipe done, Login shows |
| START-Settings-23 | P1 | component | Export sheet | Tap "Export everything" | Share sheet called with a JSON file holding `manifest.schema` and one key per registered store, and the trail reads "Last export just now" |
| START-Settings-24 | P4 | component | Restore file with newer version | Pick | "This backup is from a newer Betterish. Update the app first." |
| START-Settings-25 | P1 | component | Screen reader | Focus App lock | Label "App lock, on" and state announced |

### Pings (`src/app/Pings.tsx`)
- Purpose: choose which kinds of notification are allowed.
- Works today:
  - Ten rows match the artboard (`Pings.tsx:9-20`, `Pings.dc.html`). Switches write `usePings.on` (`Pings.tsx:33`, `notify.ts:12`).
  - New scheduling checks the switch (`notify.ts:43`, `alarms/schedule.ts:69`, `squad/logic.ts:123`, `calendar/remind.ts:17`, `home/device.ts:49`, `recap/schedule.ts:14`).
  - Daily brief trail reads `briefTime` (`Pings.tsx:30, 36`).
- Fake or broken today:
  - Toggling does not cancel or restore scheduled pings (Absurd 19).
  - Quiet hours row goes to `AlarmEdit` and shows values nothing can edit or enforce (`Pings.tsx:35`).
  - Subs are static and can disagree with the real schedule (water, streak 9 pm, cards 8 am) (`Pings.tsx:13-19`, `alarms/store.ts:63`).
  - Only 10 kinds. Gadget, car, home and calendar share `refill` and `squad` (Absurd 20).
  - `cards` defaults OFF while the sub says "Word drop at 8 am" (`notify.ts:11`, `Pings.tsx:19`).
  - No OS permission awareness. All switches look fine with notifications blocked.
  - "Daily brief: One summary instead of many" has no effect on the other pings. Turning it on does not batch them.
  - Recap scheduling runs only when Report is opened (`Report.tsx:54`, `recap/schedule.ts:11-14`), so "The recap" ON never rings for someone who never opens Report.
  - `short()` strips ":00" from any time, so "10:00 pm" becomes "10 pm" but "6:00 am" becomes "6 am" and "12:00 am" "12 am" which is fine, while "10:00" 24h strings break (`Pings.tsx:23`).
  - Sub text 15 and the Toggles rows are fine, but the Note is the only help text.
- Spec for real behaviour:
  1. The Pings screen is generated from `PING_ROWS` in `src/lib/notify/kinds.ts` (P1-FOUNDATIONS F6). It keeps the ten artboard rows. Each row switches a set of kinds (D12). Per-item reminders (alarms, task reminders, event reminders) have their own switches and are not on this screen.
  2. Toggling a row writes `usePings.on[kind]` for each kind in the row, then calls `reconcile('pings')`. The engine cancels every request of a kind that is off and restores them when it is back on. No feature keeps notification ids. No `cancelKind` or `reschedule` callbacks exist.
  3. Subs are computed: Water "Every 90 minutes, 9 am to 8 pm" from the water reminder settings (`useStat('water.reminderLine')`). Streak "9 pm if something is left" from the saver alarm minutes. Flash cards "Word drop at 8 am" from `words.dropMin`. Zero scheduled shows the static line plus "Not set yet".
  4. Defaults: every kind ON except `cards` and `words`, which turn on when the user turns on Word drop or adds a deck. A new user has nothing to ping about, so nothing rings, but the switches show ON.
  5. Kinds are fine grained from P1 (D12). Gadget, car and home pings never ride `refill`. Migration v2 of `pings` maps old values: `streak` to `habit`, `refill` to `refill`, `gadget`, `car`, `home`, `vault`, `squad` to `squad` and `calendar`, `cards` to `cards` and `words`.
  6. Quiet hours row opens the `QuietHours` sheet (see Settings). The engine enforces the window for every request (D13): `bypass` kinds ring, everything else in the window folds into one summary at quiet end, "{n} things while you were away."
  7. Daily brief: when `pings.briefOn`, digest kinds (D14) are not scheduled alone and are counted in the morning Brief ping. Row sub reads "One summary instead of many" when off and "Batching low supplies, car, cards and more" when on. Brief time is a `TimeField`.
  8. If OS notification permission is not granted, show the Setup banner at top and disable switches with sub "Allow notifications first".
  9. Recap scheduling is the recap planner's job (LEARN, D18). It re-plans on launch and on toggle through the engine, not on opening Report.
  10. Loading: rows render from `PING_ROWS` at once. A failed reconcile shows a toast "Could not update pings. Try again." The switch keeps the user's choice and the engine retries on the next trigger.
  11. Empty state: not applicable, but when a kind has nothing scheduled the sub adds "Nothing scheduled yet".
  12. Time zone and DST: the engine follows the phone zone when `settings.travelTime` is on, else `settings.homeTz` (D35). A DST jump never doubles a ping. A time in the skipped hour fires at the next valid instant.
  13. Accessibility: each row is a switch with label "Water pings, on". Quiet hours row label "Quiet hours, 10 pm to 6 am, opens editor". Targets 56.
  14. Offline: all local.
- Data model: `PingKind`, `PingsData` and `PING_ROWS` as defined in P1-FOUNDATIONS F6. This screen owns no other record.
- Dependencies: `expo-notifications` (`getAllScheduledNotificationsAsync`, `cancelScheduledNotificationAsync`), `@react-native-community/datetimepicker`, every feature that schedules, Settings quiet hours.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Pings-01 | P1 | unit | Planners return 3 `water` and 2 `sip` requests | Water off, `reconcile()` | The 3 water keys are cancelled, the 2 sip keys stay |
| START-Pings-02 | P1 | component | Water ON | Toggle OFF | `on.water` is false, `reconcile` called once, switch is OFF |
| START-Pings-03 | P1 | component | Water OFF with a water planner | Toggle ON | After reconcile the OS fake holds the water requests again |
| START-Pings-04 | P1 | component | `reconcile` rejects | Toggle OFF | Toast "Could not update pings. Try again." and `on.water` stays false |
| START-Pings-05 | P1 | unit | Water alarm gap 90 until 1200 | Compute sub | "Every 90 minutes, 9 am to 8 pm" |
| START-Pings-06 | P1 | unit | Quiet 22:00 to 06:00, `water` request at 23:30 | `plan()` | No 23:30 trigger and the 06:00 summary counts it |
| START-Pings-07 | P1 | unit | Same with kind `medicine` | `plan()` | Trigger stays at 23:30 |
| START-Pings-08 | P1 | unit | `quietFromMin` equals `quietToMin` | `inQuiet()` for every minute | Always false |
| START-Pings-09 | P1 | unit | DST spring forward, ping at 02:30 local | Next trigger | Fires once at the next valid time |
| START-Pings-10 | P1 | component | Notifications denied at OS | Render | Banner shows and switches disabled with "Allow notifications first" |
| START-Pings-11 | P1 | component | Quiet hours row | Tap | QuietHours sheet opens, not AlarmEdit |
| START-Pings-12 | P1 | unit | Launch with recap ON and an empty OS schedule | `reconcile()` twice | Two recap requests scheduled once, the second run schedules nothing |
| START-Pings-13 | P1 | component | Daily brief ON | Render | Sub reads "Batching low supplies, car, cards and more" |
| START-Pings-14 | P1 | component | Screen reader | Focus Water | "Water pings, on" |
| START-Pings-15 | P1 | unit | v1 pings with `refill` OFF | Migrate to v2 | `refill`, `gadget`, `car`, `home`, `vault` are OFF |
| START-Pings-16 | P1 | unit | v1 pings with `squad` OFF and `streak` ON | Migrate to v2 | `squad` and `calendar` OFF, `habit` ON |
| START-Pings-17 | P1 | unit | Gadget and supply planners | `on.refill` false only | Gadget requests stay scheduled |

### Inbox (`src/app/Inbox.tsx`)
- Purpose: one list of every ping with unread dots, Mark all read, and a way into Pings.
- Works today:
  - Today and Earlier sections, row with icon per kind, title, when, body, unread dot (`Inbox.tsx:24-60`).
  - Tapping marks read and navigates (`Inbox.tsx:29`). Mark all read (`Inbox.tsx:54`, `inbox.ts:39`). Sub "N new" or "All caught up" (`Inbox.tsx:54`).
  - Bell in TabHeader shows the unread count (`ui/screen.tsx:68, 75-82`).
  - Icon map covers all 10 kinds (`Inbox.tsx:11-22`).
- Fake or broken today:
  - Seeded with six sample items (`inbox.ts:27-37`).
  - Only Supplies writes to it, at schedule time (`supplies/store.ts:126`). No delivery listener.
  - `when` and `earlier` are static (`inbox.ts:11, 16`).
  - Rows navigate without params (`Inbox.tsx:29`, `inbox.ts:30`).
  - No empty state text. With zero items the screen shows only the "Pick what pings you" row (`Inbox.tsx:55-59`).
  - No swipe to delete, no clear all, no cap. Items grow forever in AsyncStorage.
  - Unread dot has an a11y label "New" but the row has no combined label (`Inbox.tsx:41`). Row role is `link`.
  - Mark all read is a `TextBtn` with unknown hit size, sits in the back row.
  - Trail "N on" counts kinds on, so is fine, but the `gear` icon cast `'gear' as IconName` hints at a missing icon check (`Inbox.tsx:59`).
  - `push` signature omits `read` but does not accept `params`, `receivedAt`, `deliveredAt` (`inbox.ts:22`).
  - Tapping from the lock screen or Android notification does not mark the inbox item read, so the bell still counts it.
  - Missed recap behaviour in SCOPE ("opens full screen next launch, once") needs `deliveredAt` (REVIEW.md P4).
- Spec for real behaviour:
  1. The notify engine writes Inbox items (F7). Sources: delivery while running (`addNotificationReceivedListener`), the tray at launch (`getPresentedNotificationsAsync`), and the ledger backfill for fire times that passed while the app was closed. Items merge by `key@fireAt`. Each scheduled notification carries `data: { key, kind, to, params, fireAt }`.
  2. Item shape holds `receivedAt` (ms). Render time is relative: "now" under 1 minute, "9:40 pm" today, "Yesterday", "Sun", "12 Dec". Groups are local-day buckets: Today, Yesterday, Earlier this week, Earlier. Midnight rollover regroups without a restart (timer at next local midnight and on app resume).
  3. Tapping a row marks it read, then opens `to` with `params`. If the target record is gone (deleted supply), show a toast "That item is gone." and stay on Inbox.
  4. Empty state: one centred block with the line "Quiet in here. Pings you get show up here. For now it is just you." and a button "Pick what pings you" to Pings. The Today and Earlier headers are hidden. Header sub reads "Nothing yet".
  5. Mark all read is a 44 pt target and disabled when no unread. It announces "All marked read".
  6. Swipe a row left to delete with Undo toast (5 s). Overflow menu "Clear all" with confirm "Clear all notifications?". Deleted items use `deletedAt` (soft delete), purged after 30 days.
  7. Cap: 200 items, oldest beyond cap are purged. Screen uses `FlatList` with windowing once over 50 items.
  8. The bell count equals `unread` from one stat `inbox.unread` (`useStat`). Opening the Inbox does not auto mark read.
  9. Dedup: one item per `key@fireAt`. A repeating daily makes one item per fire.
  10. Recap missed rule: a delivered recap notification not opened sets `recap.missedAt`. On next launch, if `missedAt` is set and not seen, open Report full screen once, then clear.
  11. Items for disabled kinds are kept but new ones are not created when the kind is OFF.
  12. Accessibility: row is one button with label "Water check, 4:00 pm, 1.2 of 3 litres. Unread." Unread dot is decorative (`accessibilityElementsHidden`). Targets 64 high. Section titles are headings.
  13. Long titles wrap and never truncate. 100 items scroll smoothly (FlatList).
  14. Web: the listener is not available, so only items pushed by the app appear.
  15. Offline: local only.
- Data model:
```ts
type InboxItem = {
  id: string
  key: string
  fireAt: number
  kind: PingKind
  title: string
  body: string
  to: string
  params?: Record<string, string>
  receivedAt: number
  readAt: number | null
  openedAt: number | null
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
```
- Dependencies: `expo-notifications`, `@/lib/routes` route table, `@/lib/stats` (`inbox.unread`), Report (missed recap), `FlatList`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Inbox-01 | P1 | unit | Fresh `useInbox` | Read `items` | Empty array |
| START-Inbox-02 | P1 | component | Empty inbox | Render | "Quiet in here. Pings you get show up here. For now it is just you." and a "Pick what pings you" button |
| START-Inbox-03 | P1 | unit | Delivered notification event with data | Listener runs | One item with `receivedAt` set and unread |
| START-Inbox-04 | P1 | unit | Same `key` and `fireAt` from the listener and the tray | Both run | One item |
| START-Inbox-05 | P1 | unit | Item received yesterday 23:50 | Group at 00:10 | Item is in "Yesterday" |
| START-Inbox-06 | P1 | unit | Item received 30 s ago | Format | "now" |
| START-Inbox-07 | P1 | component | Item with params `{ id: 'x' }` | Tap | `go(to, params)` called and item read |
| START-Inbox-08 | P1 | component | Target record deleted | Tap | Toast "That item is gone." and still on Inbox |
| START-Inbox-09 | P1 | component | 2 unread | Tap Mark all read | Bell count 0, sub "All caught up" |
| START-Inbox-10 | P1 | component | 0 unread | Render | Mark all read disabled |
| START-Inbox-11 | P1 | component | Swipe delete | Tap Undo within 5 s | Item restored |
| START-Inbox-12 | P1 | unit | 205 items | Add one | 200 remain, oldest gone |
| START-Inbox-13 | P1 | unit | Kind `water` OFF | Water notification delivered | No item created |
| START-Inbox-14 | P1 | component | Screen reader | Focus unread row | Label includes title, time, body and "Unread" |
| START-Inbox-15 | P1 | e2e (Playwright) | Push an item via a test hook | Open `/Inbox` | Row visible, tap routes |
| START-Inbox-16 | P1 | e2e (Maestro) | Android, daily ping fires with app closed | Open app, open Inbox | Item present |
| START-Inbox-17 | P4 | unit | Recap delivered and not opened | Next launch | Report opens full screen once, then not again |

### QuickAdd (`src/app/QuickAdd.tsx`)
- Purpose: type a phrase, the app files it where it belongs.
- Works today:
  - Parser handles water (ml, l, glasses, bottles), spoke to, ate in/out, buy, idea, remind me to ... at ..., habit done, else note (`parse.ts:26-62`).
  - Live "Goes to" line (`QuickAdd.tsx:83`, `parse.ts:65-76`).
  - Habit tick skips if already done (`QuickAdd.tsx:48`). Reminder rolls to tomorrow when the time passed (`QuickAdd.tsx:50-55`).
  - Tapping a phrase fills the field (`QuickAdd.tsx:88`). Copy matches the artboard.
- Fake or broken today:
  - The reminder never schedules a notification (`QuickAdd.tsx:54`, Absurd 32).
  - Unmatched person or habit becomes a note with no warning (Absurd 33).
  - Sample chips name Asha (`QuickAdd.tsx:23`). Parse tests: none.
  - No toast or undo after Save, then jumps to Today (`QuickAdd.tsx:69-74`).
  - No caps: "drank 99999 ml". A decimal litre "0.5 l" works but "half a litre" falls to a note.
  - `food` overwrites an existing meal in the current slot (`glow/store.ts:56-62`, `QuickAdd.tsx:46`) without telling.
  - `slotNow()` picks a slot from the clock, with no check for midnight or custom meal times (`QuickAdd.tsx:46`).
  - Habit name match uses `startsWith` so "g done" matches Gym (`parse.ts:58`). English only, no other locales or number words beyond one to three.
  - Time parse accepts "at 25" as 1 am via `% 24` (`parse.ts:20-21`) and has no 24 hour "at 17:30" check beyond `clock`.
  - Multiline field: Enter inserts a newline and there is no keyboard submit, so the Save button is the only path (`QuickAdd.tsx:80`).
  - `autoFocus` with the tab bar visible, so the keyboard covers the Save button on small phones (`QuickAdd.tsx:77`, `ui/screen.tsx:137`).
  - Title says "Spill it" with sub "Type or say it" and no mic.
- Spec for real behaviour:
  1. Grammar lives in `src/features/today/parse.ts` and is a pure function with a table of 60 or more phrases in tests, EN only in P1. Output `Intent` plus `confidence: 'exact' | 'fuzzy'`.
  2. "Goes to" line states the real outcome. Unmatched person: "Notes (no Sam in Squad)" with a secondary action "Add Sam to Squad". Unmatched habit: "Notes (no habit called gym)" with "Add habit". Existing meal in slot: "Food, replaces lunch".
  3. Water: accepts ml, l, litre, glass, bottle, "half a litre", "a glass". Cap per entry 3000 ml. Over cap shows "That is a lot. Max 3 L at a time." and disables Save. Zero or negative is rejected.
  4. Remind: parses "at 5", "at 5pm", "at 17:30", "tomorrow", "in 30 minutes", "in 2 hours". Hours above 23 or minutes above 59 reject with "That time does not exist." No time means a default 9:00 with the goes-to line "Reminders, tomorrow 9:00 am". Save writes a reminder that the Tasks planner schedules through the notify engine (honours Pings reminders kind, quiet hours and notification permission) and stores `notifIds`. If permission is denied, saves the reminder and shows a toast "Saved. Pings are off, so it will not ring."
  5. Squad: matches by first name, case insensitive and accent insensitive. Two Sams opens a picker sheet. Match calls `spoke(id)`.
  6. Habit: exact name, short name or unique prefix of at least 3 characters.
  7. Save shows a toast with the destination and Undo ("Added to Water. Undo") and stays on QuickAdd when opened from the plus on Today, then returns to Today after 1 s. Undo reverses the exact write: water `undo`, shopping remove, note soft delete, reminder remove and cancel, habit untick, spoke restore previous `lastSpoke`.
  8. Chips are built from the user's data: first person in Squad, first habit, first shopping stores, with generic fallbacks when empty ("spoke to Mum" shows only if a person named Mum exists, otherwise "spoke to [name]" as a pattern hint row).
  9. Keyboard: `returnKeyType="done"`, `blurOnSubmit`, `onSubmitEditing` saves. Multiline off. Tab bar hidden while keyboard open (shell rule).
  10. Header sub reads "Type it. We file it." until voice exists. P3: a mic button using `expo-speech-recognition` is optional and is not in scope. Keyboard dictation works because the field is a normal input.
  11. Empty state: empty field shows "Goes to: Type something" as today and Save disabled.
  12. Offline: all local. Errors: a thrown store write shows "Could not save. Try again." and keeps the text.
  13. Accessibility: field label "What happened?", result line is a live region announcing changes, chips are buttons with 44 pt height, Save 54 pt. Focus order: field, goes-to, Save, chips.
  14. Edge cases: 1000 character note (kept, title truncated to 80 in the list only), emoji, apostrophes, "AT 5 PM" case, pasted newlines flattened, midnight between preview and Save (date is computed at Save), DST day for "tomorrow 9 am", leap day 29 Feb as a reminder date, other locales with decimal comma ("1,5 l").
- Data model: owns no records. Writes to Water, Squad, Glow meals, Lists, Habits, Notes, Tasks. Owns the parse result:
```ts
type QuickIntent =
  | { kind: 'water', ml: number }
  | { kind: 'squad', name: string, personId: string | null }
  | { kind: 'food', place: 'Eating out' | 'Eating in' | 'Other', food: string, replaces: boolean }
  | { kind: 'shopping', item: string }
  | { kind: 'habit', habitId: string }
  | { kind: 'idea', text: string }
  | { kind: 'remind', text: string, at: number, defaulted: boolean }
  | { kind: 'note', text: string, reason: 'plain' | 'no-person' | 'no-habit' }
type QuickUndo = { intent: QuickIntent, undo: () => void, expiresAt: number }
```
- Dependencies: `useWater`, `useSquad`, `useGlow`, `useLists`, `useHabits`, `useNotes`, `useTasks`, notify engine `src/lib/notify`, toast component (new in `src/ui`), `expo-notifications`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-QuickAdd-01 | P1 | unit | Phrase table of 60 phrases | `parse()` | Every phrase gives the expected intent |
| START-QuickAdd-02 | P1 | unit | "drank 99999 ml" | `parse()` and validate | Over cap, Save buzzes, saves nothing and the line says why |
| START-QuickAdd-03 | P1 | unit | "drank 0 ml" | Validate | Rejected |
| START-QuickAdd-04 | P1 | unit | "remind me to call mum at 25" | `parse()` | Error "That time does not exist." |
| START-QuickAdd-05 | P1 | unit | "remind me to stretch in 30 minutes" | `parse()` at 10:00 | `at` is 10:30 |
| START-QuickAdd-06 | P1 | component | Notifications granted | Save a reminder | After reconcile the ledger holds one `task:<id>:` key at the parsed time |
| START-QuickAdd-07 | P1 | component | Notifications denied | Save a reminder | Reminder saved and toast "Saved. Pings are off, so it will not ring." |
| START-QuickAdd-08 | P1 | component | No person named Sam | Type "spoke to Sam" | Goes to reads "Notes (no Sam in Squad)" and "Add Sam to Squad" shows |
| START-QuickAdd-09 | P1 | component | Two people named Sam | Save "spoke to Sam" | Picker sheet opens |
| START-QuickAdd-10 | P1 | component | Meal exists in the slot | Type "ate out, pizza" | Goes to reads "Food, replaces lunch" |
| START-QuickAdd-11 | P1 | component | Save water | Tap Undo within 5 s | Water total returns to the previous value |
| START-QuickAdd-12 | P1 | component | Save a reminder | Tap Undo | Reminder removed and notifications cancelled |
| START-QuickAdd-13 | P1 | component | Fresh store, no people | Render | No chip contains "Asha" |
| START-QuickAdd-14 | P1 | component | Person "Mum" exists | Render | Chip "spoke to Mum" shows |
| START-QuickAdd-15 | P1 | component | Field focused | Press keyboard Done | Saves the intent |
| START-QuickAdd-16 | P1 | component | Habit "Gym" | Type "g done" | Not matched (prefix under 3 characters), goes to Notes |
| START-QuickAdd-17 | P1 | unit | "drank 1,5 l" in a comma locale | `parse()` | 1500 ml |
| START-QuickAdd-18 | P1 | component | Store write throws | Save | "Could not save. Try again." and text kept |
| START-QuickAdd-19 | P1 | component | Screen reader | Type a phrase | Goes-to line is announced |
| START-QuickAdd-20 | P1 | unit | Phrase before midnight, Save after | Save | Reminder date uses the Save moment |
| START-QuickAdd-21 | P1 | e2e (Playwright) | Empty app | Type "drank 500 ml", Save | Water shows 0.5 L and toast shows Undo |
| START-QuickAdd-22 | P1 | e2e (Maestro) | Android | Type "remind me to stretch in 2 minutes" and wait | Notification arrives and lands in Inbox |
| START-QuickAdd-40 | P1 | component | Field empty | Press Save | Buzzes once, nothing filed, red "Type something first.", gone once typed |
| START-QuickAdd-41 | P1 | component | "call the plumber" | Save as a task | One task, no note, toast "Added to Tasks." |
| START-QuickAdd-42 | P1 | component | "drank 500 ml" | Render | No Save as a task |

### Widget (`src/app/Widget.tsx`)
- Purpose: preview of the home screen widgets (Next habit with Done, Water step, Tonight's birthday).
- Works today:
  - Live data from habits, water and squad (`Widget.tsx:18-29`). Done ticks the next habit without a celebration (`Widget.tsx:38`). Water step is a quarter bottle or one glass (`Widget.tsx:28-29, 44`).
  - Taps open Main, Water, Midnight (`Widget.tsx:36, 43, 50`).
- Fake or broken today:
  - Not reachable from any screen (grep). No Android widget exists.
  - Title "Home screen widgets" reads as if they are installed (`Widget.tsx:33`). Artboard title is "Home screen widget".
  - Empty habit list says "All done" and "Day is lit. You ate." (`Widget.tsx:36-37`) and "0 of 0" (`Widget.tsx:35`).
  - Water step for Bottle is `bottle / 4`, so a 750 ml bottle gives 188 ml and the label still says "¼ bottle" (`Widget.tsx:28-29`).
  - Tonight shows one name only (`Widget.tsx:50`) and uses a smart quote "’s birthday" that does not handle names ending in s.
  - Done does not use a rest-day or mode check beyond `scheduledOn`, and does not undo. Cards use `onPress` on `T` rather than buttons, so no 44 pt targets and wrong roles (`Widget.tsx:36, 43, 50`).
  - Background `c.sea` is a design colour only (`Widget.tsx:32`).
  - Does not refresh at midnight: `now` is computed on render only (`Widget.tsx:23`).
- Spec for real behaviour:
  1. P1: Reach it from Settings > "Home screen widget". Title "Home screen widget" (artboard). A line at the top: "Preview. The real widget comes later." Remove it in P3.
  2. Empty states: no habits shows "Nothing planned" with the sub "Add a habit in Today" and Done hidden. All habits ticked shows "All done" with sub "Day is lit." only when `dayState` is lit, else "All done for now". Remove "You ate."
  3. Counter reads `done of planned` from `useStat('habits.doneToday')` and `useStat('habits.plannedToday')`, not recomputed here.
  4. Water step comes from the one helper `waterStep()` owned by Water (GLOW-X-01): bottle mode adds `Math.round(bottle / 4)` ml with the label "¼ bottle", glass mode adds one glass with the label "1 glass". Widget, Glow and QuickAdd call the same helper.
  5. Tonight: first birthday plus "and N more". Uses locale possessive helper (`names ending in s` gets "Charles'"). Empty shows "Nothing tonight".
  6. Cards are buttons with 44 pt minimum height. Titles are headings.
  7. Midnight: recompute at local midnight with a timer and on resume.
  8. P3 real widget with `react-native-android-widget`: sizes 2x2 (Next + Done) and 4x2 (Next, Water, Tonight). Taps run headless tasks that call `tickHabit` and `water.add` and then update the widget, with a `WidgetBridge` that reads store snapshots from AsyncStorage (headless JS cannot use React state). Updates on every relevant store change (throttled to 1 per 5 s) and at midnight via `updatePeriodMillis` 30 minutes. Dark and light follow system.
  9. Widget Done on a habit that was ticked from the app in the last second does not double toggle: Done sets, never toggles.
  10. Offline: all local. Accessibility: widget views have content descriptions, "Next habit Office 10 am, Done button".
  11. Edge cases: 0 habits, 30 habits (shows first unticked), long names wrap to 2 lines then ellipsis (widget exception, the app itself never truncates), modes that pause habits, day boundary, time zone change.
- Data model: reads Habits, Water, Squad. Owns the widget snapshot:
```ts
type WidgetSnapshot = {
  id: 'widget'
  day: string
  next: { habitId: string, name: string, minutes: number | null } | null
  done: number
  planned: number
  waterMl: number
  waterGoalMl: number
  waterStepMl: number
  tonight: string[]
  createdAt: number
  updatedAt: number
  deletedAt: number | null
}
```
- Dependencies: P1 none new. P3 `react-native-android-widget`, config plugin, headless task registration, `@/lib/stats`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Widget-01 | P1 | component | Settings screen | Render | A "Home screen widget" row opens Widget |
| START-Widget-02 | P1 | component | 0 habits | Render | "Nothing planned", Done hidden, no "0 of 0" |
| START-Widget-03 | P1 | component | All ticked, day lit | Render | "All done" and "Day is lit." with no "You ate." |
| START-Widget-04 | P1 | unit | Bottle 750 ml | `waterStep()` | 188 ml and label "¼ bottle" (same value as GLOW-X-01) |
| START-Widget-05 | P1 | unit | Glass mode, glass 250 ml | `waterStep()` | 250 ml and label "1 glass" |
| START-Widget-06 | P1 | component | 3 birthdays tomorrow | Render | "Maya’s birthday and 2 more" style line |
| START-Widget-07 | P1 | unit | Name "Charles" | `possessive()` | "Charles’" |
| START-Widget-08 | P1 | component | Habit Next | Tap Done | Habit ticked and no Celebrate route opens |
| START-Widget-09 | P1 | component | Screen reader | Focus Done | Role button, height at least 44 |
| START-Widget-10 | P1 | component | Clock passes midnight | Timer fires | `done` and `next` recompute |
| START-Widget-11 | P3 | e2e (Maestro) | Android home screen with widget added | Tap Done | Habit ticked in app and widget updates within 5 s |
| START-Widget-12 | P3 | unit | Done pressed twice quickly | Handler runs | Habit ends ticked, not toggled off |

## App shell and plumbing

### Root layout, Gate and redirects (`src/app/_layout.tsx`, `src/lib/gate.tsx`)
- Purpose: load fonts, hide the splash, route signed-out users to Login, lock the app, route notification taps.
- Works today:
  - Fonts loaded before render, splash hidden after (`_layout.tsx:31-36, 48`).
  - Tab roots switch without animation (`_layout.tsx:19, 26`).
  - Gate waits for settings hydration (`gate.tsx:21, 26, 58`). Redirects signed-out users to Login except Login, Setup, Passphrase (`gate.tsx:11, 28-31`).
  - Lock overlay on launch and on resume when `appLock` and signed in (`gate.tsx:46-56, 62-70`). Overlay has an Unlock button and role (`gate.tsx:66`).
  - Notification tap routes to `data.to` (`_layout.tsx:39-46`).
- Fake or broken today:
  - First frame shows children before redirect (Absurd 28). Splash hides on fonts only, not on store hydration, so every feature store may show its initial state first. With empty init this becomes an empty flash, with seed init a seed flash.
  - No `onboarded` flag (Absurd 29). A signed-in user opening `/Login` stays there.
  - Locked state starts true on native even with the lock off (`gate.tsx:22`) and flips in an effect. Lock bypass when not enrolled (Absurd 26). Double prompt (Absurd 25).
  - On `background` sets locked, but Android reports `inactive`/`background` when the biometric sheet opens in some versions, which can loop the prompt. No grace period setting. No lock after N minutes, only on any background.
  - Recents screenshot shows content because the overlay is added only after the background event.
  - Gate depends on `useSegments()` and `router.replace` in an effect, with no guard against redirect loops.
  - Notification tap only through the live listener (Absurd 15, 16). Does not mark inbox read. Not gated on sign in or lock. No error boundary at the root, so a thrown render shows a red screen in dev and a crash in release.
  - No `Linking` deep link handling for `betterish://` beyond the default router.
  - `shouldSetBadge: true` is set (`notify.ts:16`) but the badge is never cleared or computed.
- Spec for real behaviour:
  1. Boot sequence: fonts and settings and the stores needed for the first route are hydrated before the splash hides. A `useBoot()` hook waits for `settings` and for the stores of the destination route (a registry of `hydrated()` per store, with a 2 s cap, after which it renders anyway and logs).
  2. Route decision is a pure function `decideRoute(settings, segments)` returning `Login`, an onboarding step, or `null`. Table:
     - `!signedIn` and route not in OPEN returns `/Login`.
     - `signedIn && !onboarded` and route not in `[Onboard, Setup, Login-with-resume]` returns the saved step route.
     - `signedIn && onboarded` and route in `[Login, Onboard]` returns `/`.
  3. Nothing from `children` renders until `decideRoute` has run once, so no flash.
  4. Lock: `locked` is initialised from `settings.appLock && signedIn` after hydration, so the overlay covers the first frame. A `lockAfterSec` setting (Immediately, 1 min, 5 min, default Immediately) uses the time spent in background. The overlay also covers the app in the recents switcher: set it on `inactive` too, ignoring the 600 ms window while the OS biometric sheet is open (a `busy` ref already exists and is reused).
  5. Unlock uses `authenticateAsync({ promptMessage: 'Unlock Betterish', disableDeviceFallback: false })`. If `getEnrolledLevelAsync()` is `NONE`, the Gate shows "Set up a screen lock in your phone settings to use app lock." with Open settings and a "Turn off app lock" button that requires the user to confirm. It never opens silently.
  6. After 5 failed attempts the system locks out. The overlay shows the system message.
  7. Notification routing in `src/lib/notify/open.ts` (P1-FOUNDATIONS F6): `openFromNotification(data)` validates `to` against `ROUTES` from `routes.ts`, passes `params`, marks the Inbox item read, and if the user is signed out or locked stores the intent in a `pendingOpen` ref which runs after unlock. Cold start: on mount call `Notifications.getLastNotificationResponse()` once and handle it, guarded by response id to avoid repeats.
  8. Unknown `to` goes to Inbox. A target that needs an id and has none goes to the list screen, not "lowest item".
  9. Root error boundary (`ErrorBoundary` export in `_layout.tsx`) shows "Something broke. Your data is safe." with Retry and "Copy details". P4 adds crash reporting opt-in.
  10. Badge: set from `inbox.unread` on every inbox change and cleared at 0 (`Notifications.setBadgeCountAsync`).
  11. Deep links: `betterish://Water`, `betterish://Person?id=` accepted only for the route table and only when unlocked.
  12. Accessibility: lock overlay title is a header, Unlock is 54 pt and gets focus on show. Status bar adapts to theme (already).
  13. Time zone and clock: Gate re-evaluates day-based UI on resume with `AppState` and a midnight timer in the shared `useDayKey()` hook (`src/lib/time.ts`, F3), replacing per-screen `todayKey()` snapshots.
  14. Web: no lock, no notifications, no splash wait for fonts beyond the check. Playwright runs on web export.
- Data model: Gate reads `SettingsRecord`. Adds `LockPrefs` inside settings:
```ts
type LockPrefs = {
  appLock: boolean
  lockAfterSec: 0 | 60 | 300
  lastBackgroundAt: number | null
}
type PendingOpen = { to: string, params?: Record<string, string>, responseId: string, at: number }
```
- Dependencies: `expo-router`, `expo-notifications`, `expo-local-authentication`, `expo-splash-screen`, `AppState`, `@/lib/routes`, store hydration registry (`@/lib/store`).
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Gate-01 | P1 | unit | `signedIn` false, segment `index` | `decideRoute` | `/Login` |
| START-Gate-02 | P1 | unit | `signedIn` true, `onboarded` false, step `habits` | `decideRoute` at `index` | `/Onboard` with step `habits` |
| START-Gate-03 | P1 | unit | `signedIn` true, `onboarded` true, segment `Login` | `decideRoute` | `/` |
| START-Gate-04 | P1 | unit | Signed out, segment `Setup` | `decideRoute` | `null` |
| START-Gate-05 | P1 | e2e (Playwright) | Fresh storage | Navigate to `/Water` | Login shows, Water never renders |
| START-Gate-06 | P1 | component | Settings not hydrated | Render Gate | Children not rendered |
| START-Gate-07 | P1 | component | appLock on, native | First render | Overlay is present on the first frame |
| START-Gate-08 | P1 | component | No enrolment | Launch with appLock on | "Set up a screen lock in your phone settings to use app lock." shows, app stays locked |
| START-Gate-09 | P1 | component | Unlock succeeds | Resume | Overlay removed and no second prompt |
| START-Gate-10 | P1 | component | App lock turned on in Settings | Gate effect runs | `authenticateAsync` called 0 times from Gate |
| START-Gate-11 | P1 | component | `lockAfterSec` 300, background 2 min | Resume | Not locked |
| START-Gate-12 | P1 | component | `lockAfterSec` 300, background 6 min | Resume | Locked |
| START-Gate-13 | P1 | unit | Data `{ to: 'Nope' }` | `openFromNotification` | Routes to Inbox |
| START-Gate-14 | P1 | unit | Data `{ to: 'SupplyItem' }` with no id | `openFromNotification` | Routes to Supplies list |
| START-Gate-15 | P1 | unit | Last response exists at launch | Mount | Handled once, second mount ignores same id |
| START-Gate-16 | P1 | component | Tap while locked | Unlock later | Target opens after unlock |
| START-Gate-17 | P1 | component | Tap while signed out | Sign in finishes | Pending open is dropped, user lands on onboarding or Today, never an unauthorised screen |
| START-Gate-18 | P1 | unit | Inbox item for the response | `openFromNotification` | Item is marked read |
| START-Gate-19 | P1 | component | Render throws in a child | Render | "Something broke. Your data is safe." and Retry shows |
| START-Gate-20 | P1 | unit | 3 unread items | Inbox changes | `setBadgeCountAsync(3)`, then 0 on mark all read |
| START-Gate-21 | P1 | unit | `getBootStores()` hydrated after 3 s | Boot | Renders at 2 s cap |
| START-Gate-22 | P1 | e2e (Maestro) | Android, tap a Water ping from killed state | Launch | Water opens after unlock |
| START-Gate-23 | P1 | unit | Clock crosses midnight | `useDayKey()` | Value changes without restart |
| START-Gate-40 | P2 | unit | The app was started by tapping a notification, or not, or the system cannot say | `launchedFromNotification()` | True, false, false. The shell reads it from `@/lib/notify`, never from expo-notifications |

### TabHeader and TabBar (`src/ui/screen.tsx`)
- Purpose: the shared header on the five tab roots and the floating pill tab bar.
- Works today:
  - Logo, optional middle slot, bell with count, avatar to Settings, then title row (`screen.tsx:66-98`). Bell and avatar are 44 pt (`screen.tsx:76, 85`). Logo is 44 high (`screen.tsx:55`).
  - Tab bar: 5 tabs, 52 high, pill style, lime active, roles `tablist` and `tab` with selected state (`screen.tsx:103-124`). Bottom spacing handles insets (`screen.tsx:107`).
  - Screen reserves 112 px at the bottom when a tab bar shows (`screen.tsx:137`).
- Fake or broken today:
  - Avatar initial uses `slice` (Absurd 37). Bell count has no cap and a bad label (Absurd 38).
  - Tab labels 11 pt (Absurd 39). Tab bar over keyboard (Absurd 40). Settings shows Today as active (Absurd 41).
  - Logo tap on Main does nothing visible. Logo is a link to Main but has no role (`screen.tsx:55`).
  - Badge on tabs: none. Squad tab never shows a birthday dot, Glow never a due dose.
  - Tab bar does not remember scroll position, and `go(t.root)` uses `navigate` so stack depth resets, which is fine.
  - `Screen` content may collide with a bar on tablets or landscape, and the bar fixed 14 px inset is not capped in width, so on a tablet it spans 1000 px.
  - Bell pressed state has no visual feedback. No haptics.
  - Name in the header is read from settings, but the demo flag is not visible anywhere.
- Spec for real behaviour:
  1. `Avatar` initial from `Array.from(name.trim())[0]?.toUpperCase()` with the person glyph fallback. If a photo exists (P2 Google photo) show it.
  2. Bell: `useStat('inbox.unread')`, label "Notifications" with ", N new" only when N above 0, text "99+" above 99. Tap opens Inbox. Long press nothing.
  3. Tab bar labels 12 pt, a11y label "Today, tab 1 of 5", selected state exposed. Targets full height 52 and width 20% of the bar.
  4. Tab bar hides with the keyboard on Android and iOS (`Keyboard` events) with a 150 ms slide, and returns on dismiss.
  5. Max width 520 centred on wide screens. Landscape is not supported (orientation lock exists in `app.json`).
  6. Dots on tabs from selectors: Squad shows a dot when a birthday is within 1 day or a call is overdue, Glow when a dose is due, Brain when cards are due, Stash when a supply is low or car part due. Dots are decorative with the label adding "has updates". Controlled by `useStat('shell.tabDots')`, which reads the owning features' stats. Dots are P1 because the stats layer is P1.
  7. Settings: `Screen` without `tab`. Pushed screens that belong to a tab (Person under Squad) may pass `tab` to keep the bar and it highlights its owner.
  8. Logo press on Main scrolls to top.
  9. Press feedback: opacity 0.7 on bell and avatar and tabs.
  10. Accessibility: header region has `accessibilityRole="header"` on the title. The bell and avatar come after the title in reading order for screen readers (visual order is unchanged) so the page title is read first.
  11. Font scale: tab bar labels cap at 1.3 scale, title wraps.
- Data model: none. Reads `inbox.unread`, `shell.tabDots`, `settings.name`.
- Dependencies: `@/lib/stats`, `Keyboard`, `react-native-safe-area-context`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-TabHeader-01 | P1 | unit | Name "🙂 Sam" | `initialOf()` | "🙂" |
| START-TabHeader-02 | P1 | unit | Name "" | `initialOf()` | Person glyph, not empty |
| START-TabHeader-03 | P1 | component | 120 unread | Render bell | Text "99+", label "Notifications, 120 new" |
| START-TabHeader-04 | P1 | component | 0 unread | Render bell | Label "Notifications", no badge |
| START-TabHeader-05 | P1 | component | Fresh app | Render | Bell shows no badge |
| START-TabHeader-06 | P1 | component | Tab bar | Render | Label font size 12 or more, each tab labelled "Today, tab 1 of 5" |
| START-TabHeader-07 | P1 | component | Keyboard opens | Event | Tab bar is hidden, returns on dismiss |
| START-TabHeader-08 | P1 | component | Settings | Render | No tab bar |
| START-TabHeader-09 | P1 | component | Squad: a birthday tomorrow | Render | Squad tab dot shows |
| START-TabHeader-10 | P1 | component | Screen 900 wide | Render | Bar width is 520 |
| START-TabHeader-11 | P1 | component | Screen reader | Read order | Title first, then bell, then avatar |
| START-TabHeader-12 | P1 | component | Tap tab | Press | `go(root)` called and active state changes |
| START-TabHeader-13 | P1 | e2e (Playwright) | Web export | Tab through the header | Focus order logo, bell, avatar |

### Settings store (`src/lib/settings.ts`) and `persisted()` (`src/lib/store.ts`)
- Purpose: the one place for the person, appearance, lock and quiet hours, and the factory every store uses.
- Works today:
  - Settings persisted under `lokin.settings` (`settings.ts:16`, `store.ts:12`). Appearance flows into the theme (`theme/index.tsx:4`).
  - `persisted` names every store `lokin.<feature>` and uses AsyncStorage JSON (`store.ts:9-17`).
- Fake or broken today:
  - Defaults carry a stranger's name and `appLock: true` (`settings.ts:17, 20`).
  - Missing fields: `onboarded`, `demo`, `accountId`, `wakeMinutes`, timestamps, time format. `quietFrom` and `quietTo` are strings with no setter (`settings.ts:11-12`).
  - `set: (p) => set(p)` accepts any partial with no validation (`settings.ts:24`).
  - `persisted` has `version: 1` and no `migrate`, no `partialize`, no `onRehydrateStorage`, no hydration registry (`store.ts:14`). A corrupt JSON throws on startup and the store silently uses initial state, then overwrites the bad data.
  - 36 stores write on every change with no debounce. `uid()` is `Math.random` (`store.ts:19`).
  - No `empty()` or `seed()` (Demo switch). Every store ships seed as initial state (for example `habits/store.ts:74`, `inbox.ts:38`, `account/store.ts:24-40`, `recap/store.ts:14-37`).
  - Stores carry no `createdAt`, `updatedAt`, `deletedAt` on records (P2 needs them). Notes use `deletedAt` already (`index.tsx:62` filters `n.deletedAt`).
- Spec for real behaviour:
  1. New signature and registry exactly as P1-FOUNDATIONS F1: `persisted(name, { version, empty, seed, migrations, local, actions })`. `empty()` returns the initial data without functions. `seed(now)` returns the demo data. The factory registers each store in `src/lib/registry.ts` and exposes `hydrated()`.
  2. Settings fields as the `SettingsRecord` above. Defaults: `name ''`, `mode 'none'` (so signed in is false), `onboarded false`, `demo false`, `appLock false`, `appearance 'system'`, `timeFormat 'system'`, `quietFromMin 1320`, `quietToMin 360`, `quietOn true`.
  3. `set()` validates: name max 40, minutes 0 to 1439, enum values. Invalid input throws in dev and is ignored with a log in release.
  4. Migration `version: 2`: converts `quietFrom` and `quietTo` strings to minutes with `parseTime`, keeps `appLock` as is for existing users, sets `onboarded` true when `signedIn` was true, and clears the name when it is the untouched seed value (`name === 'Raghhav'` and `email === ''`). Every other store drops v1 seed records that the user never changed (D6). Shows a one-time card on Today "This looks like sample data. Clear it?" with Clear and Keep.
  5. Corrupt storage: `onRehydrateStorage` catches a JSON error, copies the raw string to `lokin.<name>.corrupt.<ts>`, starts from `empty()`, and sets `settings.lastError = 'store:<name>'`. Settings shows "A saved section could not be read. A copy is kept for backup." P4 adds restore from the copy.
  6. Write debounce 300 ms per store with a flush on `AppState` background.
  7. `newId()` returns a UUID v4 from `expo-crypto` `randomUUID()` (D5). `uid()` is removed.
  8. Every record type in every store gets `createdAt`, `updatedAt`, `deletedAt` through `create()`, `touch()` and `remove()` from `src/lib/record.ts` (P1, D4). Soft delete only.
  9. Time helpers: `formatTime(min)` in `src/lib/format.ts` and `parseClock(text)` in `src/lib/time.ts` (F3, F4). Replaces the string times in settings, account, alarms.
  10. Locale: read `Localization.getLocales()` for 12 or 24 hour, first day of week, decimal separator and currency. No hardcoded Indian formats such as "2,450" (`inbox.ts:30`). Currency prices use `Intl.NumberFormat` with the stored currency code.
- Data model: `SettingsRecord` (see Settings). Registry types:
```ts
type StoreEntry = {
  name: string
  empty: () => object
  seed?: () => object
  hydrated: () => boolean
  reset: (to: 'empty' | 'seed') => void
}
```
- Dependencies: `zustand/middleware`, `@react-native-async-storage/async-storage`, `expo-crypto`, `expo-localization` (new), `expo-file-system`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Store-01 | P1 | unit | Fresh install | Read settings | `name ''`, `appLock false`, `onboarded false`, `demo false` |
| START-Store-02 | P1 | unit | v1 state `{ quietFrom: '10:00 pm', quietTo: '6:00 am' }` | Migrate | `quietFromMin 1320`, `quietToMin 360` |
| START-Store-03 | P1 | unit | v1 state `signedIn true` | Migrate | `onboarded true` |
| START-Store-04 | P1 | unit | v1 state with name "Raghhav" and no email | Migrate | `name` is '' and `demo` is false |
| START-Store-05 | P1 | unit | `set({ name: 'x'.repeat(500) })` | Call | Kept whole, no upper limit |
| START-Store-06 | P1 | unit | `set({ quietFromMin: 1500 })` | Call | Rejected |
| START-Store-07 | P1 | unit | AsyncStorage returns invalid JSON | Rehydrate | State is `empty()`, raw copy saved under `.corrupt.`, `lastError` set |
| START-Store-08 | P1 | unit | Five rapid writes in 100 ms | Wait 400 ms | One AsyncStorage write |
| START-Store-09 | P1 | unit | Store with pending write | Background event | Flushed at once |
| START-Store-10 | P1 | unit | Registry | List | 100 percent of stores export `empty()` |
| START-Store-11 | P1 | unit | `newId()` called 10000 times | Check | No duplicates and each matches the UUID v4 pattern |
| START-Store-12 | P1 | unit | Locale `en-US` and `de-DE`, 1320 | `formatTime` with `timeFormat 'system'` | "10:00 pm" and "22:00" |
| START-Store-13 | P1 | unit | `{ minor: 245000, currency: 'INR' }` in `en-IN`, `{ minor: 245000, currency: 'USD' }` in `en-US` | `formatMoney` | "₹2,450" and "$2,450" (whole amounts drop .00) |
| START-Store-15 | P1 | unit | `touch(record, now)` | Call on update | `updatedAt` equals `now` and `createdAt` stays |

### Onboarding flow (new route `src/app/Onboard.tsx`, artboard `Onboard.dc.html` to be drawn)
- Purpose: get a real person to a useful Today in under two minutes. Name, wake time, starter habits, water goal, birthdays, app lock, permissions.
- Works today: none of it exists. Login, Setup, Passphrase and First exist as separate screens. REVIEW.md S2 defines the steps.
- Fake or broken today:
  - Setup asks only for permissions. Nothing asks for wake time, water goal or birthdays (REVIEW.md "First run does nothing").
  - Defaults write habits, alarms, water goal of 2.5 L and 1.25 L already drunk (`habits/store.ts:74`, `water/store.ts:33-37`) before the user chooses.
  - There is no step state, so quitting loses place (Absurd 29).
- Spec for real behaviour:
  1. Order: Login (name) then `Onboard` steps `wake`, `habits`, `water`, `birthdays`, `lock`, then Setup (permissions), then Today. P2 inserts `Passphrase` and Google link after `lock`.
  2. One route `Onboard` with a `step` param and a progress dots header ("2 of 5"). Each step has Next and Back. Answers save on Next. Back keeps answers. Skip is on every step except name.
  3. Wake: real time picker (`@react-native-community/datetimepicker`, 12 or 24 hour by locale), default 6:30 am. Saves `settings.wakeMinutes`. Helper copy "Your alarm and your first habit use this."
  4. Habits: chips Wake up, Pooja, Gym, Read, Water, plus "Add your own" with a text field. Pick 1 to 3, default none selected. Pick 0 allowed ("Skip" goes to First). Copy: "Pick up to 3. More next week. No burnout era." Over 3 disables other chips with "Three is plenty for now."
  5. Water: goal stepper 1.5 to 4 L in 0.25 L steps, default 2.5 L (`SCOPE` says goal in litres). Copy "Your daily goal. Change it any time." Saves `water.goal`. Bottle or glass size is set later on Water.
  6. Birthdays: P1 buttons "Add a birthday" (PersonAdd, returns here) and "Skip". P3 adds "Import from contacts" which requests `READ_CONTACTS`, lets the user tick people with a birthday and imports name, birthday and phone. Denied shows "No problem. Add them by hand later."
  7. Lock: "Lock Betterish with your fingerprint?" Turn on prompts once. If not enrolled, the row explains and skips. Default off.
  8. Finish: one `finishOnboarding()` transaction: create the picked habits with `since = today`, schedule the wake alarm and the streak saver through the shared scheduler (only when notifications are granted), set `water.goal`, set `onboarded true`, `onboarding.step null`, route to `/`. Idempotent: running twice creates no duplicates.
  9. Result: Today lists the chosen habits with zero streaks. No celebrate. If none chosen, First content shows.
  10. Resume: the Gate sends a signed-in, not onboarded user to the saved step. Killing the app mid-way keeps answers in `settings.onboarding = { step, answers }`.
  11. Accessibility: each step title is a header. Time picker has a text alternative field. Chips are checkboxes with state. Next is 54 pt. Focus lands on the step title on change.
  12. Edge cases: wake time at 12:00 am to 3:59 am (accepted, warns "That is very early"), custom habit name empty (ignored), duplicate names (merged), goal change after habits, leap day irrelevant, time zone change mid-onboarding (times are wall clock), landscape (locked portrait), back from Setup returns to the last step.
- Data model:
```ts
type OnboardingState = {
  step: 'name' | 'wake' | 'habits' | 'water' | 'birthdays' | 'lock' | 'perms' | null
  answers: {
    wakeMinutes: number | null
    habitKeys: string[]
    customHabits: string[]
    waterGoalMl: number | null
    wantsLock: boolean | null
  }
  startedAt: number
  finishedAt: number | null
}
```
Stored inside `SettingsRecord` so it syncs with the account. Created habits use the Habits group record.
- Dependencies: `@react-native-community/datetimepicker` (new, P1), `habits` store, `alarms` scheduler, `water` store, `squad` PersonAdd, `expo-contacts` (P3), `expo-local-authentication`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Onb-01 | P1 | component | Login name saved | Land | Step `wake` shows with "1 of 4" style progress; the step also holds the water goal |
| START-Onb-02 | P1 | component | Wake step | Pick 7:15 and Next | `wakeMinutes` 435 and step `habits` |
| START-Onb-03 | P1 | component | Habits step | Pick 4 chips | The fourth is disabled with "Three is plenty for now." |
| START-Onb-04 | P1 | component | Habits step | Add custom "Stretch" | Habit key saved and chip shows selected |
| START-Onb-05 | P1 | component | Step `wake` (water stepper) | Raise past 4 L | Stepper stops at 4 L |
| START-Onb-06 | P1 | component | Any step | Back then Next | Earlier answers are kept |
| START-Onb-07 | P1 | unit | Answers: wake 435, habits Wake and Gym, goal 3000 | `finishOnboarding()` | 2 habits exist, wake habit time 435, `water.goal` 3000, `onboarded` true |
| START-Onb-08 | P1 | unit | Same answers | `finishOnboarding()` twice | Still 2 habits |
| START-Onb-09 | P1 | unit | Notifications granted | `finishOnboarding()` | Wake alarm and streak saver scheduled with right minutes |
| START-Onb-10 | P1 | unit | Notifications denied | `finishOnboarding()` | Habits created, nothing scheduled, no throw |
| START-Onb-11 | P1 | unit | Habits chosen 0 | `finishOnboarding()` | No habits and Today shows First content |
| START-Onb-12 | P1 | component | Kill app at `habits` | Relaunch | Gate opens `habits` with saved answers |
| START-Onb-13 | P1 | component | Lock step, enrolled | Turn on | Prompt once, `appLock` true |
| START-Onb-14 | P1 | component | Lock step, not enrolled | Render | Explanation shows and Next works with lock off |
| START-Onb-15 | P1 | component | Wake 2:00 am | Next | Warning "That is very early" shows, can continue |
| START-Onb-16 | P1 | e2e (Playwright) | Fresh storage | Walk all steps with 2 habits | Today shows 2 habits with 0 streak and no Rohan, Asha, Kabir |
| START-Onb-17 | P1 | e2e (Maestro) | Fresh install, Android | Walk all steps and grant notifications | Wake alarm appears in Alarms with the chosen time |
| START-Onb-21 | P1 | component | Wake step | Next with nothing touched | Keeps 6:30 and the 2.5 L goal in one tap |
| START-Onb-18 | P1 | component | Screen reader | Change step | Focus lands on the step title |
| START-Onb-19 | P3 | e2e (Maestro) | Contacts granted with 3 birthdays | Import | 3 people saved with birthdays |
| START-Onb-20 | P3 | component | Contacts denied | Tap Import | "No problem. Add them by hand later." shows |

### Demo switch: `settings.demo`, `seed()`, `empty()` (`src/lib/demo.ts`, P1-FOUNDATIONS F2)
- Purpose: sample data only on request, never by default.
- Works today: nothing. Every store ships its artboard sample as first-run state. Examples: `habits/store.ts:15-57`, `squad/store.ts:69`, `inbox.ts:27-37`, `account/store.ts:24-40`, `recap/store.ts:14-37`, `water/store.ts:33-37` (`ml: 1250`). 36 stores in all (`src/features/*/store.ts` and `lib`).
- Fake or broken today:
  - CLAUDE.md says "Ship them as the first-run seed" and REVIEW.md calls that rule wrong. The sample is the user's data.
  - Seeds include time-dependent hacks, such as Rohan's birthday always tomorrow (`squad/store.ts`, comment above `useSquad`) and a 90 day habit history (`habits/store.ts:24-57`), so the artboards read right every day.
  - `deleteAll` cannot clear them in memory (Absurd 23). No store has a reset.
- Spec for real behaviour:
  1. Each store file exports `empty()` and `seed()` and registers both with `persisted()`. The factory's initial state is `empty()`. `seed()` keeps the same artboard sample data and time hacks. The CLAUDE.md rule "ship samples as the first-run seed" is replaced by "ship samples behind `seed()`".
  2. `settings.demo: boolean`, default false. `applyDemo(true)` requires every store to be pristine (`isEmpty()` per store, a deep equals with `empty()`). If any store is not pristine it returns `{ ok: false, reason: 'has-data' }` and the UI shows "Clear your data first." When ok, it writes `seed()` to every store and sets `demo true`.
  3. `applyDemo(false)` shows the confirm "Remove sample data? This clears every screen. Your own data is untouched." Wait. In demo mode there is no own data by rule 2, but the user may have added entries on top of the sample. The confirm reads "Remove sample data? Anything you added while trying it goes too." On confirm it runs `eraseThisPhone()` (see Settings), keeps `signedIn`, name and onboarding state, and sets `demo false`, then shows the empty Today with First content.
  4. Entry points: Login "Try with sample data" and Settings > Sample data switch. A "Sample data" chip shows in Settings only. Do not mark every screen.
  5. Demo scheduling: seeds that create scheduled notifications (alarms, medicine) do not schedule them. Demo is silent. When demo is on and the user adds their own alarm it schedules normally.
  6. Time hacks in `seed()` use relative dates so demos always look current. These helpers are tested.
  7. `seed(now)` must be pure and deterministic given `now`, so tests can freeze time.
  8. Sync: in P2 demo data never uploads. A demo account is local only, and `applyDemo(false)` cleans up.
  9. Migration for installs of `apk-141bb7b` and earlier: see Settings store requirement 4.
  10. Screenshots and store listing builds use demo mode through a build flag `EXPO_PUBLIC_DEMO=1` that sets `demo true` at first launch.
  11. A CI test asserts that every store in the registry returns the same JSON from two calls to `empty()` and that `seed()` is not equal to `empty()`.
  12. Accessibility and copy: the Settings row sub reads "Fake people and numbers to look around". Gen Z tone is fine but plain: title "Sample data".
- Data model: flag lives in `SettingsRecord.demo`. Registry as in the Settings store section.
- Dependencies: every store, `@/lib/store` registry, `@/lib/erase`, `expo-notifications`.
- Acceptance tests:

| ID | Phase | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Demo-01 | P1 | unit | Fresh install | Read every store | Each equals its `empty()` |
| START-Demo-02 | P1 | unit | Registry | Check | Every registered store has `empty` and `seed`, and `seed()` is not deep-equal `empty()` |
| START-Demo-03 | P1 | unit | All stores empty | `applyDemo(true)` | Each store equals its `seed()` and `demo` is true |
| START-Demo-04 | P1 | unit | Habits store has 1 user habit | `applyDemo(true)` | Returns `has-data` and nothing changes |
| START-Demo-05 | P1 | unit | Demo on | `applyDemo(false)` | Every store equals `empty()`, `signedIn` and `name` are unchanged |
| START-Demo-06 | P1 | unit | Frozen time 2026-12-10 | `seed()` of squad | Rohan's birthday is 2026-12-11 |
| START-Demo-07 | P1 | unit | Frozen time 2027-02-28 | `seed()` of squad | Birthday date is 2027-03-01 (leap-safe and rollover) |
| START-Demo-08 | P1 | unit | Demo on, seed has alarms | `applyDemo(true)` | No notification is scheduled |
| START-Demo-09 | P1 | component | Demo on | Render Settings | Sample data row shows a chip and a working switch |
| START-Demo-10 | P1 | component | Demo on | Toggle off | Confirm text "Remove sample data? Anything you added while trying it goes too." |
| START-Demo-11 | P1 | e2e (Playwright) | Fresh storage | "Try with sample data" then Settings off and confirm | Empty Today with First content |
| START-Demo-12 | P1 | e2e (Playwright) | Fresh storage | Open Today | No seeded name appears: Raghhav, Asha, Kabir, Rohan, Mira, Davidoff |
| START-Demo-13 | P1 | e2e (Playwright) | Demo on | Open each tab | The artboard numbers show (24 day streak, 4 gadgets) |
| START-Demo-14 | P1 | unit | Built with `EXPO_PUBLIC_DEMO=1` | First launch | `demo` is true and stores are seeded |
| START-Demo-15 | P2 | unit | Demo on and signed in | Sync runs | No record uploads |

## Cross-feature contracts

What this group reads and writes. Each item names the owner.

Reads from other groups:
- `useHabits` (`habits`, `isDone`, `scheduledOn`, `tickHabit`) for Widget, QuickAdd, First, Onboarding. Owner: Today and Routine group.
- `useWater` (`add`, `undo`, `goal`, `mode`, `bottle`, `glass`) for Widget, QuickAdd, Onboarding. Owner: Glow group.
- `useSquad` (`people`, `spoke`, `add`) for QuickAdd, Widget Tonight, First. Owner: Squad group.
- `useGlow.setMeal`, `slotNow` for QuickAdd food. Owner: Glow group.
- `useLists.addShop`, `useNotes.create/update`, `useTasks.saveReminder` for QuickAdd. Owners: Stash, Notes, Tasks.
- `useAlarms` for the Settings "Wake-up calls" count and for the onboarding wake alarm. Owner: Alarms.
- `useAccount` (`kids`, `travelTime`, `briefTime`, `syncedAt`, `exportTestedAt`) for Settings and Pings. Owner: this group for the first four, Kids group for `kids`.
- `useRecap` for `scheduleRecaps` and the missed recap rule. Owner: Report group.
- `useSupplies` pushes to the inbox today. Owner: Stash group.

Writes to other groups:
- Onboarding creates habits, an alarm, a streak saver and `water.goal`.
- QuickAdd writes to Water, Squad, Glow, Lists, Habits, Notes, Tasks.
- Delete and Demo write to every store through the registry.

Names to add (stats layer in `src/lib/stats.ts`, REVIEW.md S3):
- `inbox.unread`, `pings.onCount`, `alarms.onCount`, `habits.doneToday`, `habits.plannedToday`, `squad.tonightBirthdays`, `shell.tabDots`, `kids.count` (canonical ids, P1-FOUNDATIONS F5).
- No event bus (D37). The notify engine and stats subscribe to stores directly.

Numbers shown here that another feature owns today:
- Settings "6 on" (`Settings.tsx:83`) belongs to Alarms. Literal.
- Settings Kids profile count (`Settings.tsx:71`) belongs to Kids. Read directly from the account store, so it is OK, but the seed fills it.
- Settings Pings "N on" and Inbox "N on" (`Settings.tsx:45`, `Inbox.tsx:52`) duplicate the same computation, and Pings counts kinds, not what is scheduled.
- Widget "done of planned" (`Widget.tsx:25-26`) duplicates Main (`index.tsx:62-63`). Two screens compute habit progress separately.
- Widget Tonight (`Widget.tsx:22`, `today/next.ts:33`) duplicates Midnight's birthday logic.
- Bell count (`ui/screen.tsx:68`) reads inbox, which only Supplies feeds.
- Settings sync time (`Settings.tsx:79`) shows a Sync fact that no Sync owns.
- Pings subs (`Pings.tsx:13-19`) restate schedules owned by Alarms, Words and Recap.
- Inbox seed text restates Manifest, Squad, Supplies, Water, Recap and Medicine numbers (`inbox.ts:28-33`).

## Phase plan

Each task is under a day. Tests listed make the task pass.

### P1 Make it real
1. Add `empty()` and `seed()` to the `persisted()` factory and registry, with `hydrated()`. Tests: START-Store-10, START-Demo-02.
2. Move every store's current initial state into `seed()` and write `empty()` (36 stores, split across several tasks of about 6 stores each). Tests: START-Demo-01, START-Demo-06, START-Demo-07.
3. Settings store v2: fields, validation, minutes, migration, corrupt guard. Tests: START-Store-01 to 07.
4. Debounced writes and flush on background. Tests: START-Store-08, START-Store-09.
5. `src/lib/time.ts` and `expo-localization` formatters. Tests: START-Store-12, START-Store-13.
6. `newId()` (UUID v4) and the `create`, `touch`, `remove` record helpers. Tests: START-Store-11.
7. `applyDemo`, `eraseThisPhone` (reset stores, cancel notifications, files, SecureStore). Tests: START-Demo-03 to 08, START-Settings-10.
8. Settings screen rewrite: sections, name sheet, honest sync and export rows, sample data row, delete sheet, sign out confirm, no tab bar, remove Language. Tests: START-Settings-01 to 05, 08 to 14, 17, 18, 20, 25.
9. App lock: single prompt, enrolled level, messages, `lockAfterSec`. Tests: START-Settings-06, 07, START-Gate-07 to 12.
10. `decideRoute` and Gate rewrite with `onboarded` and no-flash render. Tests: START-Gate-01 to 06.
11. Boot hydration wait with 2 s cap. Tests: START-Gate-21.
12. Login rewrite: modes, name step, sample data link, honest copy, fingerprint rules. Tests: START-Login-01 to 13, 17.
13. Add `@react-native-community/datetimepicker` and a shared `TimeField`. Tests: START-Onb-02.
14. Onboard route and artboard: steps, persisted state, resume. Tests: START-Onb-01 to 06, 12 to 15, 18.
15. `finishOnboarding()` transaction. Tests: START-Onb-07 to 11.
16. Setup rewrite: OS-derived state, denied handling, `from` param, web fallback. Tests: START-Setup-01 to 11.
17. First as Main's empty state, starters create habits, undo. Tests: START-First-01 to 12.
18. Hide the Passphrase step and show "Not needed yet" in Settings. Tests: START-Passphrase-01 to 03.
19. `lib/pings.ts` registry with `cancelKind` and `rescheduleKind`. Tests: START-Pings-01 to 04.
20. Computed Pings subs and OS permission banner. Tests: START-Pings-05, 10, 13, 14.
21. Pings screen on the notify engine: `PING_ROWS`, toggle then reconcile, QuietHours sheet. The engine itself is P1-FOUNDATIONS F6. Tests: START-Pings-01 to 09.
22. QuietHours sheet and Pings row link. Tests: START-Pings-11, START-Settings-15, 16.
23. Recap scheduling at launch. Tests: START-Pings-12.
24. Inbox store v2 with `receivedAt`, params, soft delete, cap. Tests: START-Inbox-01, 06, 12.
25. Notification delivered listener and dedup, cold start read of presented notifications. Tests: START-Inbox-03, 04, 13, 16.
26. Inbox screen: day grouping with midnight timer, empty state, swipe delete with Undo, mark all read state. Tests: START-Inbox-02, 05, 09 to 11, 14, 15.
27. `openFromNotification` with route table validation, pending open, last response, mark read. Tests: START-Gate-13 to 18, START-Inbox-07, 08.
28. Root ErrorBoundary and badge sync. Tests: START-Gate-19, 20.
29. Shared clock hook (`useToday`) with midnight timer. Tests: START-Gate-23, START-Widget-10.
30. TabHeader and TabBar fixes: initial, badge cap, label size, keyboard hide, max width, read order, tab dots. Tests: START-TabHeader-01 to 13.
31. QuickAdd parser upgrades and caps, pure-function table. Tests: START-QuickAdd-01 to 05, 17, 20.
32. QuickAdd save through the shared reminder scheduler. Tests: START-QuickAdd-06, 07.
33. QuickAdd honest destination line, person and habit pickers, add-person and add-habit offers. Tests: START-QuickAdd-08 to 10, 16.
34. Toast with Undo component and QuickAdd undo actions. Tests: START-QuickAdd-11, 12, 18.
35. QuickAdd chips from user data, keyboard Done, accessibility. Tests: START-QuickAdd-13 to 15, 19.
36. Playwright and Maestro flows for the first run. Tests: START-Login-06, 07, START-Onb-16, 17, START-First-11, START-Demo-11 to 13, START-QuickAdd-21, 22.
37. Widget preview fixes and Settings link. Tests: START-Widget-01 to 09.
38. Remove false copy: "Encrypted ...", sign-out line, "Type or say it", "You ate." Tests: START-Login-12, START-QuickAdd-19.
39. Update CLAUDE.md rule on seeds and add a CI grep for seeded names in non-demo code paths. Tests: START-Demo-12.

### P2 Accounts and squad
1. Google sign-in with offline and cancel handling. Tests: START-Login-14 to 16.
2. Account record and account linking from a local account. Tests: START-Login-14.
3. 12 word phrase, KDF, `RecoveryKey` record. Tests: START-Passphrase-04, 05.
4. Passphrase screen: check, restore, errors, screen capture block, clipboard clear. Tests: START-Passphrase-06 to 13.
5. Sync status row and states. Tests: START-Settings-21.
6. Delete account endpoint and flow. Tests: START-Settings-22.
7. Demo never uploads. Tests: START-Demo-15.
8. Onboarding inserts phrase and Google link steps. Tests: extend START-Onb-16.

### P3 Phone data
1. `expo-contacts` permission and import in Setup and onboarding. Tests: START-Setup-12, START-Onb-19, 20, START-First-13.
2. Expo module for battery optimisation and Usage Access state. Tests: START-Setup-13.
3. `react-native-android-widget` with 2x2 and 4x2 and headless tasks. Tests: START-Widget-11, 12.
4. Widget install help in Settings, remove the preview line.

### P4 Quality
1. Ping kinds per feature and migration. Tests: START-Pings-15 to 17.
2. Exact alarm fallback line. Tests: START-Setup-14.
3. Backup JSON export and restore with version check. Tests: START-Settings-23, 24.
4. Recap missed rule via `deliveredAt`. Tests: START-Inbox-17.
5. Accessibility pass: Passphrase reading order, hit sizes, font scale. Tests: START-Passphrase-14.
6. Unit tests for `decideRoute`, parse table, quiet hours, DST. Already listed, run in CI.
7. Perf: FlatList windowing for the inbox, store write budget.
8. Crash reporting opt-in in the ErrorBoundary.

## Open questions

1. Should the first onboarding step ask for a name only, or also offer Google right away in P1 (needs the OAuth client earlier)?
2. Starter habits list: keep "Pooja" and "Paath pooja" as a default chip for everyone, or show it only for an Indian locale or let the user add it? Same for the "Ekadashi" starter fasts.
3. Demo mode rule: is "only when all stores are empty" acceptable, or should demo live in a separate namespace so a user can peek without losing data?
4. Quiet hours: should the exceptions (medicine and wishes) be user editable, and may alarm-style pings ever be silenced?
5. Lock grace: is "Immediately" the right default for `lockAfterSec`, given the biometric sheet can bounce the app to background?
6. Do we ship a recovery phrase at all if sync is optional? A user who never signs in has nothing to recover.
7. Widget: do we ship the real Android widget in the first public build, or only the in-app preview?
8. Should Inbox items for recap and refill be kept when the underlying record is deleted, or removed too?
9. Should "Delete account and data" be one action, or split into "Clear this phone" and "Delete cloud account" once P2 exists?
10. Does the design team draw the new Onboard, QuietHours, Backup and confirm sheets, since artboards win over the scope doc?

## Themes (11 Dec 2026)

Settings, Make it yours, Theme. Five themes: Bodega (default), Matcha, Blueprint, Bubblegum, Newsprint. Each has a light and a dark palette and its own six hero colours. Appearance (Match phone, Light, Dark) still picks light or dark inside the theme. Picking a theme saves it on this phone and remounts the screens.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| UI-Theme-01 | P1 | unit | The theme list | Read | Five themes, Bodega first, every token present |
| UI-Theme-02 | P1 | unit | Every theme, light and dark | Contrast measured | Ink 7:1, sub and tint 4.5:1 on paper and card |
| UI-Theme-03 | P1 | unit | Every hero colour | Contrast with dark text | 4.5:1 or more |
| UI-Theme-04 | P1 | unit | Unknown theme name | Resolved | Bodega |
| UI-Theme-05 | P1 | unit | A theme applied | Hero colours read | They match the theme |
| UI-Theme-10 | P1 | component | Settings | Theme opened | Five choices, current one marked |
| UI-Theme-11 | P1 | component | Theme sheet | Matcha picked | Saved, marked, hero colours swapped |
| UI-Theme-12 | P1 | component | Settings saved before themes | App draws | Bodega |

## Tour and ping check (11 Dec 2026)

**Tour.** A six page tour opens once, right after setup, on top of Today. Pages: Today, Squad, Glow, Brain, Stash, Make it yours. Swipe or tap Next. Skip leaves at any point. Settings, "Take the tour" opens it again.

**Ping check.** Pings has a section "Not getting pings?". It shows whether notifications are allowed, whether exact alarms are allowed, and when the next ping is due. "Send a test ping" schedules one ping 5 seconds out. Water pings now use the Reminders channel, since the quiet channel never pops up. With the app open, water, habit, sip, gym, calendar and zen pings show a banner without sound.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Tour-01 | P1 | unit | Tour content | Read | Seven pages: welcome, five tabs, settings |
| START-Tour-04 | P1 | unit | Tour content | Read | No page says there is no cloud (sign-in exists) |
| START-Tour-02 | P1 | unit | Each page | Checked | Short title, body, feature rows that each open a real screen |
| START-Tour-03 | P1 | unit | All pages | Read | Every tab root and the main tools are covered |
| START-Tour-10 | P1 | component | Tour | Opened | Step 1 of 7, Next and Skip, no Back |
| START-Tour-11 | P1 | component | Tour | Next to the end | Last button leaves |
| START-Tour-12 | P1 | component | Tour | Skip | Leaves |
| START-Tour-13 | P1 | component | Tour | Swipe lands on page 3 | Progress shows step 3 |
| START-Tour-20 | P1 | component | Tour not seen | Opened, a feature row tapped | Marked seen, that screen opens |
| START-Tour-21 | P1 | component | Signed in, tour not seen, no sample data | Today opens | The tour opens once; never again once seen |
| SEARCH-Rank-01 | P1 | unit | Items with accents and capitals | Search | Case and accents are ignored |
| SEARCH-Rank-02 | P1 | unit | "gam" | Ranked | The start of a word beats the middle of one |
| SEARCH-Rank-03 | P1 | unit | Title and body matches | Ranked | A title match beats a body match |
| SEARCH-Rank-04 | P1 | unit | Same match, different age | Ranked | Newer first |
| SEARCH-Rank-05 | P1 | unit | New mid-word, old word-start | Ranked | Recency never beats a better match |
| SEARCH-Rank-06 | P1 | unit | Two word query | Ranked | Every word must match, in any order |
| SEARCH-Rank-07 | P1 | unit | An exact title | Ranked | It is on top |
| SEARCH-Rank-08 | P1 | unit | Matches of two kinds | Ranked | Grouped by kind, strongest group first, counts are totals |
| SEARCH-Rank-09 | P1 | unit | Twelve matches in one group | Ranked | Five show, "Show all 12" shows the rest |
| SEARCH-Rank-10 | P1 | unit | A title and a query | Highlight | The matched part is bold, ignoring case and accents |
| SEARCH-Rank-11 | P1 | unit | Seven opened results | Recents kept | Last six, newest first, each once |
| SEARCH-Screen-01 | P1 | component | Empty search | Opened | Recent, Jump to chips; a chip opens its screen |
| SEARCH-Screen-02 | P1 | component | Typing | 60 ms, then 130 ms | Nothing at 60 ms, grouped results with counts after |
| SEARCH-Screen-03 | P1 | component | A person result | Tapped | Person opens with the id and it becomes a recent |
| SEARCH-Screen-04 | P1 | component | Seven matches | Show all 7 | The group expands |
| SEARCH-Screen-05 | P1 | component | No match | Typed | A dry line and "Add it instead" opens Quick add with the text |
| SEARCH-Screen-06 | P1 | component | "water", "theme", "pings" | Typed | The screens are found |
| SEARCH-Collect-01 | P1 | component | A locked note, a binned note, an open note | Collected | Only the open note; locked title and text never appear |
| SEARCH-Collect-02 | P1 | component | A deleted person | Collected | Not found |
| SEARCH-Collect-03 | P1 | component | Vault locked, then open, then resuming | Collected | Names only while open and not resuming |
| SEARCH-Collect-04 | P1 | component | A habit | Collected | Opens Habit with its id |
| SEARCH-Store-01 | P1 | component | Eight opens | Recents | Six kept, newest first |
| START-Pings-30 | P1 | unit | All allowed | Check built | Three green rows with the next ping time |
| START-Pings-31 | P1 | unit | Notifications blocked | Check built | Row offers phone settings |
| START-Pings-32 | P1 | unit | Exact alarms off | Check built | Row says pings can run late, offers the fix |
| START-Pings-33 | P1 | unit | Nothing planned or sample data | Check built | Row says why |
| START-Pings-34 | P1 | unit | A test ping result | Line built | Matches the result |
| FOUND-Notify-40 | P1 | unit | Water kind | Channel | Own Water channel (water_v1) with pour.wav |
| FOUND-Notify-41 | P1 | unit | App open | Water or habit ping | Banner, no sound |
| FOUND-Notify-42 | P1 | unit | Zen mute on | Water ping | No banner, in the list |

## Inputs line up (11 Dec 2026)

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| UI-Input-01 | P1 | unit | Input style | Built | One line: centred, no line height, no font padding. Many lines: from the top |
| UI-Input-02 | P1 | component | Field | Rendered | One line centred unless multiline |
| UI-Input-03 | P1 | unit | Every raw one-line TextInput | Source read | Each one is centred or uses inputStyle |

## Lock screen (11 Dec 2026)

App lock now covers the app with a full lock screen: tomato sunrise, the Betterish mark floating, a greeting with your first name, and a big fingerprint button with a breathing ring. With a fingerprint or face set up, the lock always asks for it first, with no PIN pad in the way; "Use phone PIN instead" sits under it. Cancel, leave and come back, and the fingerprint prompt opens again. A phone with only a PIN gets one "Unlock with phone PIN" button. The in-app logo is the new icon.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| START-Gate-30 | P1 | component | Lock on, fingerprint set up | Launch | Fingerprint-only prompt, lock screen with the button and greeting |
| START-Gate-31 | P1 | component | Lock showing | Use phone PIN instead, success | Prompt allows PIN, app opens |
| START-Gate-32 | P1 | component | Prompt cancelled | App comes back to the front | Fingerprint prompt opens again |
| START-Gate-33 | P1 | component | Phone with only a PIN | Launch | One "Unlock with phone PIN" button, no fingerprint |

The tour now has eight pages and covers every tab and tool, each row opening its screen. It opens once by itself for anyone who has not seen it, new or existing, but not over sample data. Settings, "Take the tour" opens it again.

## Every page, round A (12 Dec 2026)

Pings groups its switches under Your day, People and Housekeeping; Settings puts Make it yours right after Nudges and moves the tour, widget and version into About Betterish; a long task or reminder title wraps instead of clipping at one line; the first-run Login mark is the app icon tile.

| ID | Phase | Kind | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SHELL-Pings-20 | P1 | component | Pings opens | Render | Headings Your day, People and Housekeeping, every switch under one of them |
| SHELL-Settings-20 | P1 | component | Settings opens | Render | Sections run Nudges, Make it yours, Your stuff, About Betterish, Exit doors |
| SHELL-NameBox-01 | P1 | component | A long title | Render the name card | The input is multiline with no line cap and no fixed height |

## Special features (14 Dec 2026)

Three screens that use data the app already has. `Pixels` (Year in pixels): a 12 by 31 grid of the year, one square a day, coloured by a lens (Mood, Habits, Food, Sleep, Water, Drinks) through the stat `pixels.year`. `Capsule` (Time capsule): letters to future you, store `capsule` v2, sealed until their day (words hidden), a ping at 9 am when one opens. `Roulette` (Squad roulette): picks who to call, weighted to people you have not spoken to, with an opener line.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| SPECIAL-Pixels-01 | P1 | unit | Mood pages | Year | Each written day coloured; other years and future days left out |
| SPECIAL-Pixels-02 | P1 | unit | Habit ticks | Year | 3+ green, 1 to 2 yellow, none red from the first tick on |
| SPECIAL-Pixels-03 | P1 | unit | Check-in, sleep, water | Year | Food averaged, drinks on the night before, sleep and water by goal |
| SPECIAL-Pixels-04 | P1 | unit | Pixels | Tally | Counts per level and the best green run |
| SPECIAL-Pixels-10 | P1 | component | Screen | Switch lens | Legend follows the lens |
| SPECIAL-Capsule-01 | P1 | unit | Dates | State | Sealed, ready, opened; wait line |
| SPECIAL-Capsule-02 | P1 | unit | Sealed letter | Open early | Stays sealed until its day |
| SPECIAL-Capsule-03 | P1 | unit | Sealed letter | Plan | Ping at 9 am on its day |
| SPECIAL-Capsule-10 | P1 | component | Empty letter, then text | Seal it | Refused, then sealed for 6 months, words hidden |
| SPECIAL-Capsule-11 | P1 | component | Day has come | Open it | Words show |
| SPECIAL-Roulette-01 | P1 | unit | Fresh and stale friend | 400 spins | Stale wins most |
| SPECIAL-Roulette-02 | P1 | unit | Respin | Pick | Never the same person; empty gives nobody |
| SPECIAL-Roulette-03 | P1 | unit | Days | Lines | Silence line and opener |
| SPECIAL-Roulette-10 | P1 | component | Squad of 3 | Spin | Lands, opener, open and spin again |
| SPECIAL-Roulette-11 | P1 | component | Empty squad | Open | Says so |

## Tab bar goes to the section root (14 Dec 2026)

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| NAV-Tab-01 | P1 | component | On a page inside Squad (Person) | Tap Squad | Back to the Squad root; pages above it close |
| NAV-Tab-02 | P1 | component | Inside Squad | Tap Glow | Glow root opens |
| NAV-Tab-03 | P1 | e2e | Person page (web) | Tap Squad tab | URL is /squad, person page closed |
