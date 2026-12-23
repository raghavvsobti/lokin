# Open questions

Every open question from the nine specs, deduplicated, with the default the build uses until the product owner answers. Nothing here blocks Phase 1: engineers build the default. A changed answer is a follow-up task. Sources name the spec and its own question number (for example `today Q12`).

Answer by editing the "Answer" column or replying with the ID.

## A. Artboards and copy

The artboard wins (CLAUDE.md), so these need design sign-off. Default: build the addition with the proposed copy, behind no flag, and mark it in the PR for design review.

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-A1 | Who draws the new screens and sheets with no artboard: Onboard, QuietHours, RecapTimes, Export, ConfirmSheet, Accept invite, Invite, "Who sees me", Water entries, GymDay finish, Body connect, Sick log, Emergency read-only, MedAdd extra rows? | Engineers build them from existing kit parts (`Header`, `Group`, `Pills`, F10, F11) with the copy in the specs. Design reviews after P1 | start Q10, glow Q4, squad Q4, drip Q1 | |
| Q-A2 | Approve proposed copy for states the artboards lack (needs access, empty shelf, quiet week, thin recap, not found, save failed)? | Ship the spec copy | learn Q6, F14 | |
| Q-A3 | HabitAdd sub "Edit uses this screen too" reads like developer copy. Replace with "Name it, set a time, pick days."? | Replace | today Q8 | |
| Q-A4 | "Their midnight, their city" (code) or "Her midnight, her city" (artboard)? | "Their midnight, their city" | squad Q16 | |
| Q-A5 | Keep the Refill radar note word for word now that behaviour matches it? | Keep | stash-home Q7 | |
| Q-A6 | Add "Lock now" on Vault, "Wore it today" on ClothItem, a "Car paper" pill on DocAdd? | Add all three | drip Q1 | |
| Q-A7 | May Streak show a "Best 41" line for the main flame? | Yes | today Q4 | |
| Q-A8 | Habit "See day 30" previews a celebration you have not reached. Remove or keep? | Remove | today Q5 | |
| Q-A9 | Alarms back link says Settings but the screen opens from Reminders. Keep or make it contextual? | Contextual: the back label names the screen it came from | today Q7 | |
| Q-A10 | Overdue Squad rows: "7 days late" or the artboard's "Today"? | "7 days late" | squad Q2 | |
| Q-A11 | Add an "Everyone" section to People so a person with no gap and no birthday is listed? | Add | squad Q3 | |
| Q-A12 | Truthful tips on EventAdd (Flight, Day off, Fast) until the habit rest, meal pause and packing links exist, or build the links in P1? | Build the Day off link to habits rest in P1 (`calendar.isDayOff`). Change the Flight and Meal tips to truthful copy until the links ship | squad Q15 | |
| Q-A13 | Add a sixth muscle group (Shoulders) to the picker? | Add | glow Q7 | |
| Q-A14 | Add "Pick a date" to Modes end and an end-of-mode ping? | Add both. The ping uses kind `habit` | today Q6 | |
| Q-A15 | Add a "Test this alarm" button to AlarmEdit? | Add, it schedules a `once` request 10 seconds ahead | today Q15 | |
| Q-A16 | RecapPing as the missed-recap full screen with back to dismiss, or add a visible close control? | Back to dismiss, no new control | learn Q1 | |
| Q-A17 | Copy is English only. Plan translations before P2? | English only through P2. Dates, numbers and money follow the locale (D9) | stash-home Q6 | |

## N. Notifications and alarms

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-N1 | `SCHEDULE_EXACT_ALARM` (user switch) or `USE_EXACT_ALARM` (auto granted, Play policy for alarm apps)? | `SCHEDULE_EXACT_ALARM` with the banner (D17). Revisit before a Play release | platform Q6, today Q13 | |
| Q-N2 | New alarm default style: Alarm (artboard) or Notification? | Notification | today Q1 | |
| Q-N3 | Add a Pings row "Heads-ups" (warranties, car, home, documents, haircuts, laundry, packing)? | Add (D12). Without it these kinds have no switch | platform Q5, F6 | |
| Q-N4 | Calendar event and fast reminders: their own Pings row, or per event switches only? | Per event switches only. No Pings row | squad (contracts), D12 | |
| Q-N5 | May users edit which kinds ring in quiet hours, and may alarm style pings ever be silenced? | Not editable in P1. Medicine and wishes always ring. Alarms ring only with their own "Ring in quiet hours" switch | start Q4 | |
| Q-N6 | Alarm sounds: bundle four licensed files or one default? | One default. The Sound row is hidden until licensed files exist | today Q14 | |
| Q-N7 | Brief defaults: morning at the wake time (else 6:00 am), night at 9:30 pm? | Yes | today Q16 | |
| Q-N8 | Night Brief "Log off": offer to move undone tasks due today to tomorrow? | No, not in P1 | today Q17 | |
| Q-N9 | Person reminders: in app only, or also a 9:00 am ping when the page was not opened? | In app only | today Q10 | |
| Q-N10 | A thin (quiet) recap week: send a notification or stay silent? | Send "Your week was quiet" | learn Q7 | |
| Q-N11 | Weekly recap fixed to Sunday and monthly to the 1st, only times editable? | Yes (D18) | learn Q8 | |
| Q-N12 | Silence manifest and other pings while Zen plays? | Yes, except medicine, wish and alarm (F6 `muteForeground`) | grow Q9 | |
| Q-N13 | ManifestPing: a full-screen intent that wakes the screen, or only the notification? | Notification only in P1. Full-screen intent with the P3 alarm work | grow Q3 | |
| Q-N14 | Include the dontkillmyapp.com link in Settings > Help? | Yes, one line | platform Q7 | |

## D. Data, privacy and accounts

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-D1 | Demo rule: only when all stores are empty, or a separate namespace so a user can peek without losing data? | Only when empty (D7) | start Q3, platform Q11 | |
| Q-D2 | When demo is cleared, may entries the user added during the demo go too? | Yes, the confirm says so (D7) | platform Q11 | |
| Q-D3 | Demo seed localisation: keep Indian names, INR and Mumbai for everyone, or localise by region? | Keep the artboard data for everyone (CLAUDE.md). It is labelled sample | drip Q10 | |
| Q-D4 | Starter habits and fasts: show "Pooja" and Ekadashi for everyone, only for an Indian locale, or opt in? | Show "Pooja" as a chip for everyone, unselected. Fasts are opt in at onboarding | start Q2, squad Q9 | |
| Q-D5 | Keep "Start on this phone" (local mode) forever, or require Google once Squad ships? | Keep forever. Squad features ask for sign in when used | platform Q12, start Q1 | |
| Q-D6 | Ship a recovery phrase when sync is optional? | Only when the user turns on sync in P2 (D26) | start Q6 | |
| Q-D7 | Lock grace default: Immediately, 1 min or 5 min? | Immediately (`lockAfterSec 0`) | start Q5 | |
| Q-D8 | "Delete account and data" as one action, or "Clear this phone" and "Delete cloud account" separately? | One row whose label follows the mode (D27). P2 adds "Erase this phone only" when offline | start Q9 | |
| Q-D9 | Inbox items for recap and refill: keep or remove when the record is deleted? | Keep. Tapping shows "That's gone." | start Q8 | |
| Q-D10 | Do photos, audio and files sync in P2, and with what cap? | No. Files stay on the phone and travel in the P4 export (D20) | platform Q1, grow Q8 | |
| Q-D11 | Encrypt photos at rest on the phone? | No. Android file encryption plus app lock | platform Q2 | |
| Q-D12 | Health data in sync: default on or off? Body data always local? | Off by default with a switch. Body data stays local | glow Q9 | |
| Q-D13 | Screen time aggregates in synced recap snapshots? | No. Screen time never leaves the phone | learn Q5 | |
| Q-D14 | Show document names on Stash and in alerts when the user opts in? | Hidden by default with an opt-in switch | drip Q5 | |
| Q-D15 | Vault: own PIN beyond the phone lock? `requireAuthentication` on the vault key? | No own PIN. `requireAuthentication` off | drip Q2, Q3 | |
| Q-D16 | Vault export password: one per export, or the P2 passphrase? | One per export | drip Q4 | |
| Q-D17 | Lost phone with no export loses vault files too? | Yes, and the Vault says so | drip Q6 | |
| Q-D18 | Journal: its own lock, or the app lock covers it? | App lock covers it | learn Q10 | |
| Q-D19 | Kids: a switcher for more than one kid, and move kid data out of the account store? | Yes to both. One `kids` store in Step 1 | squad Q17 | |
| Q-D20 | Kids as birthdays in Squad and Calendar? | Yes when a birthday is set | squad Q18 | |
| Q-D21 | Two people sharing one manifestation (couples, family)? | No | grow Q10 | |
| Q-D22 | Steps inside a task: last write wins on the whole task, or steps as separate records? | Whole task in P2. Revisit if conflicts show up | today Q9 | |
| Q-D23 | Notes shared with the squad: view only or edit together? | View only in P2 | squad Q13 | |

## H. Health and safety

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-H1 | Show "Your label gap ends at 3:10 pm" (arithmetic on the user's own gap) or only the gap and the last dose time? | Keep the GLOW spec: "Your label gap ends at 3:10 pm" from the user's own label numbers, shown only when gap and last dose exist, never with the word "safe" (D30) | glow Q1 | |
| Q-H2 | Clinical review of the red flag list, the 72 hour fever rule, the interaction filters and the Fever and Acidity scope. Add stroke signs, severe bleeding, a baby under three months with fever? | Add all three to the red flag list. Ship P1 with the GLOW HS rules and a pharmacist review before any public release | glow Q6 | |
| Q-H3 | Emergency card on the lock screen: which group owns the switch, and default? | START owns `settings.emergencyOnLock`, default off | glow Q3 | |
| Q-H4 | Gym streak: do planned rest days extend it or only bridge it? | Bridge only | glow Q11 | |
| Q-H5 | Health Connect workouts: read, write, both or neither? | Read only, P3 | glow Q8 | |
| Q-H6 | Meals: keep the card with no history, add a history, or drop it? | Keep, add a simple history list in P1 | glow Q10 | |
| Q-H7 | Currency and units: region default with a Settings override, L, ml, kg and lb only, or fluid ounces too? | Region default and override. No fluid ounces | glow Q2, stash-home Q2, Q3 | |
| Q-H8 | Exercise demo media: which licensed source, bundled or downloaded? | None in P1. The "Looping demo" tag stays removed | glow Q5 | |
| Q-H9 | Custom exercises in the library? | Yes, name and muscle only | glow Q12 | |

## S. Squad, calendar and fasts

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-S1 | Birthday hero shows how many days ahead: 7, 14 or 30? | 7 | squad Q1 | |
| Q-S2 | "Until I stop" as a fourth share window? | No. 15 min, 1 hour, 8 hours (SCOPE) | squad Q5 | |
| Q-S3 | "We spoke" from a friend: ask before counting, or count automatically? | Ask | squad Q6 | |
| Q-S4 | Map tiles provider: MapTiler, Stadia, or self hosted PMTiles? | MapTiler free tier with a key, behind a small interface so it can change | squad Q7 | |
| Q-S5 | Play Store release planned? It needs background location and exact alarm declarations | Sideload APK through P3. Decide before P4 | squad Q8, platform Q6 | |
| Q-S6 | Confirm every computed fast date, including Purnima? | Yes, every date | squad Q10 | |
| Q-S7 | Ekadashi tradition: Smarta or Vaishnava, and a switch? | Smarta, with a switch in Fast settings in P4 | squad Q11 | |
| Q-S8 | Festival calendar in this group or a separate list? | Separate list, P4 | squad Q20 | |
| Q-S9 | Calendar month: show tasks due and reminders? | No, Today only | squad Q19 | |
| Q-S10 | Note "Make a goal" next to "Make a task"? | No | squad Q14 | |
| Q-S11 | Inline text formatting (bold one word) in notes? | Paragraph level only in P1 | squad Q12 | |
| Q-S12 | Packing: create a list from a Flight event? Does Packing move to Today? | Packing stays in Stash. Flight offers "Make a packing list" in P2 | drip Q8, squad contracts | |
| Q-S13 | Ticket time zone: the user's or the departure airport's? | The user's local time | drip Q7 | |

## F. Features and scope

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-F1 | Freeze rule when missed days exceed freezes in hand: all or nothing, or spend and still break? | All or nothing | today Q2 | |
| Q-F2 | Milestone after 365 days: every 365, every 100, or none? | Every 365 | today Q3 | |
| Q-F3 | Keep the List field on reminders (Home, Work, Personal, Errands)? | Keep, as a filter on Tasks | today Q11 | |
| Q-F4 | Manifest: does a missed day get a freeze like habits? | No, the flame resets | grow Q2 | |
| Q-F5 | "I read it" needs a minimum time on screen? | 3 seconds | grow Q4 | |
| Q-F6 | Real wallpaper setter (native, `SET_WALLPAPER`) or "Share picture" only? | Share picture only | grow Q5 | |
| Q-F7 | First Zen session for a user with no audio files: bundled breathing track or "record your own"? | "Record your own" plus the silent timer, labelled as such | grow Q6 | |
| Q-F8 | Demo Zen sessions earn streak seconds with no sound? | No | grow Q7 | |
| Q-F9 | Skills live in Grow or in Goals (`kind: 'Skill'`)? GoalAdd only hosts the form? | Grow owns skills. GoalAdd hosts the form | grow Q1, learn Q9 | |
| Q-F10 | Plan it on the recap: create the task with Undo, or open the task editor first? | Create with Undo | learn Q2 | |
| Q-F11 | Dictionary in P3: free online API or a larger bundled list? | Larger bundled list | learn Q3 | |
| Q-F12 | Screen time: real app names or artboard categories? Limits notify only? | Real app names on the phone. Limits notify only | learn Q4 | |
| Q-F13 | Wishlist tick: move to Shopping, or a "bought" state with a price record? | "Bought" state with a price record | drip Q9 | |
| Q-F14 | Warranties that are not gadgets: a "Warranty" option in HomeAdd, or a separate form? | "Warranty" option in HomeAdd | stash-home Q1 | |
| Q-F15 | More than one vehicle in P1? | One vehicle in P1, the model allows many | stash-home Q4 | |
| Q-F16 | Low supplies auto-add to the shopping list? | Off by default, a switch on Supplies | stash-home Q5 | |
| Q-F17 | Gadget service logs in P1 or hidden until P3? | Hidden until P3 | stash-home Q8 | |
| Q-F18 | Home screen widget in the first public build? | In-app preview in P1, real widget in P3 | start Q7 | |

## P. Platform and release

| ID | Question | Default | Sources | Answer |
| --- | --- | --- | --- | --- |
| Q-P1 | Do media files sync? | No (same as Q-D10) | platform Q1 | |
| Q-P2 | Where does the API run, and on what budget? | Fly.io or Railway free tier, Atlas M0 until users exceed 10, then M10 | platform Q4 | |
| Q-P3 | Approve the passphrase quiz and 12 words over the artboard's 8? | Approve | platform Q3, start Q6 | |
| Q-P4 | Keep `expo-sqlite` installed for P2? | Keep | platform Q10 | |
| Q-P5 | Over the air JS updates with `expo-updates` after P4? | No | platform Q9 | |
| Q-P6 | Name: keep Betterish? | Keep | SCOPE | |
| Q-P7 | How many family members and friends join in the first 6 months? It sizes the backend | Plan for 25 | SCOPE | |
| Q-P8 | Crash reports: Sentry cloud or self hosted GlitchTip, on or off by default? | Sentry cloud, on by default with the onboarding line, off switch in Settings | platform Q8 | |
