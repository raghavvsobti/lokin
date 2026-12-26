# Personal Jarvis App: Scope

·

A React Native app for iPhone and Android. It runs your routine, remembers your people, and stores your life admin. Working name: Betterish. You, friends and family use it, each with a private account. Android comes first. Finances stay out. Running cost target: zero.

## Features you asked for

| Module | What it does |
| --- | --- |
| Today | One home screen: routine, tasks, meds, water, events, people to call |
| Routine | You add, edit, reorder and pause habits in the app. Each has a time, days, reminder and streak rule. Starter set: wake at 6, paath pooja, gym, office, reading |
| Streaks | One flame per habit, plus one main flame for the day. Flames light up when you finish |
| Tasks and reminders | Two separate screens. Tasks are work to finish: steps, progress, due date, priority, project. Reminders are pings: by time, place or person. A task pings you only if you add a reminder to it. Birthdays, medicine, calls and expiry dates land in Reminders by themselves. Place triggers arrive with the live map in level 2 |
| Shopping list | Items by store or category, tick off as you buy |
| Wishlist | Item, link, photo, priority. Move to shopping list in one tap |
| People | Friends, family, relatives. Photo, birthday, anniversary, notes |
| Midnight wishes | 12:00 am notification with a ready message to send |
| Keep in touch | Last spoke date and a call-back gap you set per person |
| Calendar | Plans, special days, office days, holidays, flights. Configurable fasts by tithi, weekday or date, with food and water rules. Starter set: Ekadashi, Purnima |
| Food log | Pick eating out, eating in or other, then type what you ate. Time fills in |
| Water | Bottle or glass mode. You enter its size and your daily goal in litres. An animated bottle fills as you drink |
| Sickness log | Symptoms, start and end dates, what you took |
| Medicine cabinet | Purpose, stock, expiry alerts, dose reminders, suggestions from your own cabinet |
| Mood | Daily mood, short note, history |
| Goals | Health, spiritual and personal goals, with progress |
| Document vault | Flight tickets, passport, IDs, insurance. Opens offline behind Face ID or fingerprint |
| Wardrobe | Jackets, shoes, jeans and more, with photo, color, size and count. Export as PDF, or ZIP with photos and a list, for Claude or a friend |

### Added on 8 December

| Module | What it does | Limits |
| --- | --- | --- |
| Journal | Daily entry with mood, photo and a question to answer. Look back at old pages, including this day last year | Private to you. Text syncs encrypted. Photos stay on the phone and need export |
| Live map | Share your location with chosen people for 15 min, 1 hour or 8 hours. See theirs on a map. Far out the map is the Earth as a globe in space with a warm glow where your people are. Close in it is a 3D city: the camera leans back and buildings stand up | Sharer turns it on. It stops by itself. Needs background location permission and uses battery. OpenStreetMap data, no Google Maps bill. The phone draws the globe itself (its map engine is flat) and hands over to the street map as you pinch in. The web map is one engine that is a globe all the way. The look is Betterish's own, in `src/features/places/map-style.ts` |
| Flash cards | Children flip cards, earn stars, and see hard cards more often | Kid profile inside a parent's account. No Google login, location or medicine tips |
| Screen time | Time spent per app, with limits you set | Android only. You switch on Usage Access by hand. Covers the phone it runs on, and data stays there |
| Scroll lock | A daily limit on Instagram Reels and YouTube Shorts, counted per video. The count shows on screen beside Betterish's flame, which burns down as the count climbs (blazing, warm, shivering, asleep). Past the limit the player is covered; the rest of the app still works. Three modes: strict (shut until tomorrow), medium (one more video after a minute's wait), easy (3 more, every other time the wall comes up). A Reel a friend sent is not counted. On Shorts the person can say they are looking something up: that video is free, and swiping past two more counts them all and withdraws the ask for the day. While scrolling only the flame and the count show, never the total. Breathers cover the player for a few seconds on a return visit and every few videos once the flame is low; the screen fades as the flame dies. A streak counts days in a row inside the limit; extra videos burn it. An Accessibility access switch gives the permission up inside the app (bank apps refuse to open while it is on); turning it on goes through the phone's settings. Covers carry a Hinglish line and, when the server has a `GIPHY_API_KEY`, a GIF fetched by the app once a day and saved on the phone | Android only, on the Screen time page. Needs the `Betterish Scroll lock` accessibility service, switched on by hand (a sideloaded app must first be allowed "restricted settings"). The service hears only the picked apps and looks only for the player's view id. Those ids are the other apps' own and can change with their redesigns, so they live in `src/features/scrolllock/logic.ts` and are fixed by an ordinary update. Counts and settings stay on the phone |

### Grow

| Module | What it does |
| --- | --- |
| Skills | Pick a skill, set target hours, log practice, keep a streak |
| Learn new things | Your own list of topics and links. One pick a day, with a short note. Turn notes into flash cards |
| Manifestations | Statements with several reminder times a day, a photo vision board, your own recording, a link to a goal, and a "came true" log. See Manifest it below |

### Notes and ideas

Notes match the feature set of Apple Notes, in Betterish's own look. Ideas live in their own folder.

| Part | What it does | Level |
| --- | --- | --- |
| Organize | Folders, subfolders, smart folders, tags, pins, sort, list and gallery views | 1 |
| Write | Auto-save. First line becomes the title. Title, heading, body, mono, bold, italic, underline, strike, highlight, quotes, lists, collapsible sections | 1 |
| Checklists | Tick, reorder, move done items down. Turn a note into a task or goal | 1 |
| Find and protect | Search all notes, find in note, fingerprint lock, 30-day bin | 1 |
| Media | Photos, files, sketches, document scan, text scan, audio recording, tables, links between notes, quick calculations | 4 |
| Share | Send as text or PDF, Copy for AI, shared notes with your squad | 4 |

Photos, scans, sketches and audio stay on the phone and need export. Text syncs.

### Word drop

| Part | What it does |
| --- | --- |
| Daily words | 3 new words at a time you set, each with meaning, sound and example. You pick the level and daily count |
| Memory check | Flash cards. Forgot returns tomorrow, Kinda in 3 days, Easy in 7, then 14 and 30 |
| Word bank | Search any word offline, save it, and add it to your cards. Uses a free open dictionary and your phone's voice |

### Names and tone

The app speaks Gen Z. Tabs: Today, Squad (people), Glow (health), Brain (learning), Stash (things). Medicine, sickness and emergency text stays plain.

### Added on 9 December

| Module | What it does | Level |
| --- | --- | --- |
| Tech flex | Every gadget with photos, bill scan, date bought, price paid, store, model, serial number and warranty alerts | 4 |
| Refill radar | Groceries, perfume and deo, pooja kit (kesar, sindoor, agarbatti, ghee). Each item keeps every purchase with date, price, size and store, shows how much is left, and predicts when it runs out. Remind adds a reminder and a shopping list item with the last price | 4 |
| Grocery trips | Each shop logged with store, date, item count and total | 4 |
| Car check | Inside Adulting. Each part (engine oil, oil filter, wipers, tyres, battery, brake pads, AC filter) tracks last change, price, km, garage and bill. Due by km or date, whichever comes first. Log several jobs at once. The next due km is worked out for you | 4 |
| Gym era | Weekly split you configure (push pull legs, upper lower, full body or custom). Each day picks exercises from a library. Workout screen with sets you tick, weights, rest timer and last time's numbers | 3 |
| Exercise library | About 120 exercises by muscle and equipment. Each has a looping demo, form tips and a link to a full YouTube video | 3 |
| Fresh cuts | Salon log: services picked from a list, exactly what was done (how to ask for it again), before, after and reference photos, barber, place, price, products, next visit reminder | 3 |
| Manifest it | Your statement, a vision board and your own recording. Set as many reminder times a day as you want. Each session asks you to read, listen or both, set per manifestation. The flame lights only when every session of the day is done. Came true log | 4 |
| Vision board | Picture collage by area (body, travel, home, work, love). Slideshow and wallpaper | 4 |
| Zen mode | Guided meditation from audio files on your phone, never uploaded. Player with a breathing circle, skip 15 s, plays with the screen off. Own streak after 5 min a day | 3 |
| Calendars | Habit and streak screens show a full month: done days filled, rest days marked, missed days ringed, today circled, with dates and weekdays | 1 |
| Sip check | Coffee and tea log. One-tap cups, caffeine against a daily limit, a last-cup time to protect sleep, a 7-day chart, your usuals and the price as a record | 3 |
| Notifications | One inbox for every ping with unread dots and Mark all read. Each item opens the screen it is about. Pings turns each kind on or off | 1 |
| App header and tab bar | Tab screens share a header: Betterish logo, a bell with the unread count, and your avatar for Settings. The tab bar floats as a pill above the bottom edge | 1 |
| Settings additions | App lock, sync status and sign out | 1 |
| Unlock prompt | Android drops a fingerprint prompt asked for while the app is not in front, and never answers. So the lock asks only when the app is in front. If the person left while it was asking and no answer came, the return asks afresh. If no sheet shows, the button works again after 3 seconds. A restart is never needed | 1 |
| Lock screen look | The App lock cover is a choice in Settings. Awakening (the default) is the first cover grown up. The figure is drawn after the statues: the Buddha in the earth-touching pose (right hand over the shin, fingers on the seat, left hand open in the lap), with the marks statues carry (dome and jewel on the crown, snail-shell curls, the dot between the brows, long ear lobes, three lines on the neck, a wheel on the palm and on the upturned sole), brows that run into the nose, closed lids, a small smile, the robe off the right shoulder with its sash, seed pearls along the hem. He sits on a double lotus throne (petals up, a string of pearls, petals down) under the bodhi tree at night, a nimbus with pearls and a wheel turning behind the head, the thin moon lighting one side of him, the scene breathing. The eyes never open and he never moves. Unlocking plays the awakening in two seconds (one second hid the story, nearly three dragged), in the order the old account gives it: a spark where his fingers touch the earth, the picture trembles once and light rolls out over the ground from that point, light rises in him from the heart as gold with form (soft lights, shadows, glints), the dot between the brows flares, a flame stands on the crown, the halo draws itself ring after ring behind two fans of fine rays, the five colours of his light (blue, yellow, red, white, orange) roll out as one thin ring and stay in the pearls of the nimbus, the tree lights leaf by leaf and lets leaves and petals fall, night turns to dawn, and the light grows into the app. The blaze gets the most time on screen. A tap anywhere skips it. The picture is a button too: touching him asks for the finger (or the PIN). A try that comes back without opening shows "Still locked. Tap to try again." for three seconds and shakes the button once. While the phone asks, the button dims. Two beats are felt: the touch, then the flame. With motion turned down the cover lets go in one soft fade. A screen reader hears what the picture is and "Unlocked". On the phone the whole picture is painted on one GPU canvas from three clocks, with no views to lay out and no stored bitmaps, so it stays smooth. If that canvas cannot draw, the still figure shows and the lock opens as usual. Other looks: a drawn statue at night, at sunrise, in gold, or by time of day, and the old cover unchanged. Unlock speed (Fast, Normal, Slow) is picked in the same sheet and applies to every look: Awakening takes about one, two or three seconds. See it plays any look at the picked speed without locking | 1 |

Prices here are records of what you paid. The app still does no budgeting or money tracking.

Demos: use a freely licensed exercise image or GIF set, and check its license before you ship. YouTube links open in the YouTube app.


## Suggested additions

All 15 approved on 8 December. The first five matter most.

| Addition | Why you need it | Decision |
| --- | --- | --- |
| Encrypted backup and restore | A lost phone wipes every streak, photo and document |  |
| Day modes: Normal, Travel, Sick, Fasting, Holiday | Reminders adapt, and a fever does not kill your gym streak |  |
| Emergency card | Blood group, allergies, contacts and current meds on one screen |  |
| Voice and text quick add | "Drank 2 glasses", "Spoke to Rahul". Uses your keyboard's dictation and fixed phrases, no AI |  |
| Document expiry alerts | Passport, licence, visa, insurance |  |
| Morning brief and night review | Plan the day at 6:00 am, close open items at night |  |
| Weekly report | Weekly recap every Sunday at 8 pm and monthly on the 1st at 9 am, both times yours to change. Each has a pep talk, key numbers, what to take care of, and what to focus on next, with a Plan it button that makes a task. It arrives as a notification and opens the recap when tapped. Miss it, and it opens full screen the next time you open the app, once |  |
| Sleep, steps and workouts | Pulled from Apple Health or Health Connect |  |
| Festival calendar | Diwali, Holi, Janmashtami and others fill in each year |  |
| Gift notes | Ideas, past gifts and sizes per person |  |
| Home and vehicle care | Car service, PUC, AC cleaning, warranties |  |
| Packing lists | Built from trip length and your wardrobe |  |
| Outfit history | Last worn, in laundry, worn to which event |  |
| Books | Current page, next book, yearly count |  |
| Home screen widget | Tick habits and water without opening the app |  |

## Rules

### Streaks

- Finish a habit and its flame lights up. Until then it stays gray.
- The main flame lights when you reach your daily goal. You pick the goal: 1 habit, 3 habits or all.
- Streak freeze: earn one every 7 days and hold up to 2. It saves one missed day by itself.
- Miss a day with no freeze and the streak returns to 0. Your best streak stays on record.
- Milestones: 7, 14, 30, 50, 100 and 365 days, each with a full-screen flame.
- Streak saver: an evening alert at a time you set, only if the day is not lit.
- Rest days never break a streak. Sick and Travel modes pause the habits you choose.

### Water

- Bottle mode asks the bottle size, from 0.5 to 2 litres. Glass mode asks the glass size, from 150 to 400 ml.
- You set the daily goal in steps of 0.25 litre. If a doctor limits your fluids, use their number.
- The bottle on screen is your full day. Lines on its side mark each refill of your real bottle.
- Tap a quarter, half or full bottle. Undo removes the last tap.

### Alarms

- Every alarm has its own time, days, sound, vibration and snooze.
- The ring screen shows the sky of that hour, the flame and a line for what the alarm is for (or your own line). Each snooze gets a roast, in Hinglish or English, or none. The flame loses fire with each one.
- Three styles: Silent, Notification, or Alarm.
- Options per alarm: ring until I tick it, ring in quiet hours, skip on holidays.
- Water alerts use a gap and a start and end time, such as every 90 minutes from 9 am to 8 pm.
- A new habit has no alarm until you add one.

### Medicine

- You enter each medicine from its label or your prescription: purpose, dose, gap, daily maximum, food rule, warnings.
- You log a symptom. The app shows matching medicines you own, with the saved dose and next safe time.
- The app never invents or calculates a dose. No saved dose means no suggestion.
- The app hides expired stock. It blocks allergy matches, repeated ingredients and doses over the daily maximum.
- Antibiotics and other prescription medicines show only during an active prescription.
- Chest pain, breathing trouble, fainting or a severe allergic reaction shows "Get emergency help now" and no medicine.
- Fever past 3 days, or symptoms getting worse, shows "See a doctor".
- Fasting days flag medicines you take with food or water. Ask your doctor before you move or skip a dose.

### Kinds of day

- Each day is Normal, Fasting, Holiday, Sick or Travel. A fast in the Calendar makes a Fasting day. A Day off event or a public holiday where you are makes a Holiday. Fourteen days ahead are named, so their pings are right with the app closed.
- Your own pick always wins, "Normal" included.
- Day plans says what each habit is on each kind of day: Must do, Optional or Off. Off leaves the road. Optional stays on it, and leaving it open breaks no streak. A tick on an optional one still counts.
- A day with nothing it must do rests, or lights when enough optional ones are done. Closed days remember what was optional.
- A new habit gets a plan from its name (Office is off on a holiday, Gym is optional on a fast). You change it any time.
- Flick follows the day: no lunch questions on a fast, no water nudges when the fast allows none, rest on a sick day, no telling off outside a normal day. It never chases optional or off habits.
- Flick reads what a habit is from its name, or from your own words in "What it means". A moment such as "Back home" gets "Home yet?", and goes quiet two hours later.
- In the evening Flick reads out what is left on the shopping list.
- A reminder asked for in the chat makes Flick ask "Notification or Alarm?" unless you said which.
- Each alarm and reminder has its own Sound on Android, picked by ear from the phone's own list. With none picked it plays the shared sound, set on Alarms through Android's sound page. A sound missing on this phone is looked up by name, then falls back to the default, so an alarm is never silent.

### Midnight wishes

- 9:00 pm: you get a draft from your saved templates and edit it.
- 12:00 am: the notification arrives. Tap it, WhatsApp opens with the text filled in, you press send.
- 8:00 am: a second nudge if you slept through it.
- WhatsApp does not let a personal app send silently from your account.

### Edge cases

| Case | Rule |
| --- | --- |
| Friend in another country | The wish fires at 12:00 am in their city |
| You travel | Habits follow local time. For medicine, the app asks before it moves a dose time |
| 29 February birthday | You pick 28 February or 1 March |
| Forgot to tick a habit | Fix yesterday until noon today |
| Too many alerts | You set quiet hours and choose what still rings. Other alerts arrive in one morning and one night summary |
| New phone | Google login, then the recovery phrase, then your last export for photos and documents |
| Lost phrase | Make a new one while you still have the old phone. No phone and no phrase means no recovery |
| Two phones edited offline | The latest edit wins. The older version stays for 30 days |
| Red flag symptoms | The app asks first. No medicine shows until you answer no |
| Phone locked in an emergency | The emergency card opens without unlock, if you allow it |
| Database asleep | The free MongoDB tier pauses after 30 idle days. The app keeps working offline and syncs after you resume it |
| Someone leaves | Delete account wipes their cloud data and stops location sharing |

## Tech and limits

| Area | Choice |
| --- | --- |
| App | React Native with Expo and TypeScript, built on your Mac |
| Login | Google sign-in once, then Face ID or fingerprint to open the app |
| On the phone | Encrypted SQLite. The app works offline and syncs later |
| Database | MongoDB Atlas free tier, 512 MB shared by all users. Text records only |
| API | Small Node.js service between app and database. Vercel Hobby is free for non-commercial personal use |
| Privacy | The phone encrypts each record before sync. A recovery passphrase restores it on a new phone. Lose both and the data is gone |
| Photos and documents | Stay encrypted on the phone. They do not go to MongoDB |
| Backup | Sync covers records. An encrypted export covers photos and documents, saved wherever you choose |
| Reminders | Local notifications. They work offline |
| AI | Flick, a chat with the flame. Each person adds their own key (Claude, Gemini or any OpenAI-style service). It lives in the phone's keystore, never in sync or exports, and the phone calls the model directly: Betterish's server is not involved. The app runs the tools on the phone. It reads an allow list of areas; notes, the vault, the private log and time capsules are never on it. Adding and changing is done at once with Undo, deleting asks first. It reads answers in any voice the phone has, at a chosen speed and pitch, with Stop always on screen, and can keep a spoken conversation going. Quick ways in: the flame on every page with the tab bar, the flame over a Reel, a second home screen icon, a quick settings tile, and Betterish as the phone's assistant. Tokens and an estimated cost are counted on the phone. A nudge every hour from 9 am to 10 pm, like a mother: water, a habit past its time, the gym, a meal or any other daily check-in answer still missing, work due today. It is worked out on the phone with no model, stays quiet when nothing is missing, and scolds only after hours of waiting (never on Soft). In the chat it asks for the missing check-in answers and writes them down. Answers are written out as if typed, a tap shows the rest, and the chat keeps the newest line in view. A sheet whose body scrolls keeps every drag for the scroll. A nudge or check-in also lands in the chat as Flick's own line: a tapped ping brings its words, and opening the chat shows this hour's. Nothing is sent to the model until the person answers, and no line the person did not write is ever shown as theirs. Only today's nudges stay. Two check-ins a day are worked out on the phone with no model. "Copy for AI" stays |

- iPhone holds 64 pending notifications per app. The app queues the nearest ones, puts medicines and birthdays first, and refills each time you open it.
- Android needs the exact alarm permission for a sharp 12:00 am alert. Battery saver must exclude the app.
- Do Not Disturb hides the midnight alert unless you allow this app through.
- Ekadashi dates differ by city and tradition. The app calculates the date and you confirm it.
- Free install: Android takes an APK. iPhone takes a build from your Mac, with a reinstall every 7 days.
- App Store release needs a paid Apple Developer account and a second login option beside Google. Apple also reviews medical features closely, so a public version drops medicine suggestions.
- More users means you hold other people's data. Add a privacy policy, consent and account deletion before you invite anyone.

## Build order

Use each phase for two weeks before you start the next.

- Daily core: Today, routine, streaks, tasks, reminders, notes, ideas, morning brief and night review, water, shopping list, day modes, Google login, biometric lock, sync, export.
- People and calendar: contacts, midnight wishes, keep in touch, gift notes, live map, calendar, fasts and festivals.
- Health and vault: medicine cabinet, sickness, food, sleep and steps, mood, goals, books, journal, documents, expiry alerts, emergency card.
- Stuff and growth: the shelf (12 ready decks: Gita, Krishna, power, personality, habits, stoics, people, focus, money, strategy, biases, meaning), flash card engine, word drop, skills, learn new things, manifestations, wardrobe, outfit history, export, wishlist, home and vehicle care, packing lists, quick add, Copy for AI, widget, weekly report.
- A shelf book opens as a reel: every lesson is one full page in its own colour, swipe up for the next, starting at the first one not read. Keep, Do today, Ask Flick and Share sit under each lesson. A lesson counts as read after 1.5 seconds on screen. The last page ends the book and opens the cards: one question at a time, then the answer. Cards is always one tap away at the top.
- Kids corner: kid profiles and card decks, screen time.

## Developer handoff

Follow the artifacts. They hold every screen, flow, word and state. When this doc and the canvas disagree, the canvas wins. Ask the owner before you change anything you see there.

### The artifacts

| Artifact | What it holds | Use it for |
| --- | --- | --- |
| [Betterish App Screens](https://claude.ai/artifact/3WG9sdjCtb55g49jSB8a6E) | 98 screens on a design canvas, each on a Light page and a Dark page | Layout, copy, states, navigation |
| [Meet Betterish](https://claude.ai/artifact/AngjbH46xX5Xk53q2sihfX) | 52 features in six stacks, with build levels | What ships in which level |
| This doc | Rules, edge cases, tech choices, build order | Logic and decisions |

### How to read the canvas

- Each artboard is one screen. Its file name is the screen name, for example Manifest.dc.html. The dark version adds Dark, for example ManifestDark.dc.html.
- Six rows, one per stack: start here, Today, Squad, Glow, Brain, Stash. Read each row left to right. It follows the flow from list to detail to add.
- Artboards are live. Tap links, toggles, pills and buttons to see each state. Every link between artboards is a real route in the app.
- Copy is final. Use the exact words, titles and button labels. The app speaks Gen Z on purpose.
- People, numbers, photos and prices are samples. Replace them with real data.
- Drawings of clothes, gadgets, cups and heads are placeholders for the user's own photos.

### Screen map

| Stack | Screens in canvas order |
| --- | --- |
| Start here | Login, Setup, Passphrase, First, Settings, Pings, Kids |
| Today | Main, Inbox, Streak, Celebrate, Brief, Modes, DayPlans, Routine, Habit, HabitAdd, Todo, TodoEdit, Tasks, RemindEdit, Alarms, AlarmEdit, QuickAdd, Notes, NoteList, NoteEdit, NoteDraw, Calendar, EventAdd, Fast, Widget |
| Squad | People, Person, PersonAdd, Midnight, Map |
| Glow | Health, Water, GymPlan, GymDay, Exercise, ExercisePick, GymPlanEdit, Sips, SipAdd, Salon, SalonVisit, SalonAdd, Medicine, MedAdd, Sick, Body, Emergency |
| Brain | Cards, CardAdd, Words, WordCheck, Dictionary, Journal, Mood, Goals, GoalAdd, Reading, Grow, Manifest, ManifestPing, ManifestSession, ManifestAdd, VisionBoard, Meditate, MeditatePlay, MeditateAdd, ScreenTime, RecapPing, Report |
| Stash | Things, Wardrobe, ClothPhotos, ClothAdd, ClothItem, Outfit, FitAdd, Gadgets, GadgetItem, GadgetAdd, Supplies, SupplyItem, SupplyAdd, Lists, ListAdd, Packing, Home, HomeAdd, CarCheck, CarPart, CarLogAdd, Vault, DocAdd |

Pings, widgets and lock-screen screens (ManifestPing, RecapPing, Midnight, Widget) are entry points. They open from a notification or the home screen, not from a tab.

### Navigation

- Five tabs: Today, Squad, Glow, Brain, Stash. Tab roots are Main, People, Health, Cards and Things.
- Tab bar: a floating pill, 14 from each side and 20 from the bottom, radius 32, 4 inner padding, soft shadow and a 1 px line ring. The active tab gets a lime pill behind its icon. Content scrolls under the bar, so end every scroll view with 112 of bottom space.
- App header on tab roots: logo on the left, then a bell with a pink count badge (opens Inbox) and the avatar (opens Settings). Today also shows the streak chip and the quick add button in the same row.
- Inner screens: back link on the left named after the screen it returns to, one action on the right, title below.
- Add and edit screens open full screen with Cancel and Save and no tab bar. Save returns to the screen the canvas links to.
- A notification opens the screen it names: ManifestPing opens ManifestSession, RecapPing opens Report. Midnight is the 12:00 am wish alert and opens the wish to send.

### Fonts

| Use | Font | Weights | Sizes |
| --- | --- | --- | --- |
| Screen titles, big numbers, logo word | Gabarito (Google Fonts, free) | 700, 800 | Title 34/40, big number 26/32 to 72 |
| Everything else | Inter (Google Fonts, free). Falls back to system | 400, 500, 600 | Body 17/22, row sub 14/19, labels 15/20, notes 13/18 |

Load both with @expo-google-fonts/gabarito and @expo-google-fonts/inter. Respect the phone's text size setting. Never go below 11 (tab labels) or 13 (everything else).

### Colors

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| paper | #f2effb | #0b0a10 | Screen background |
| card | #ffffff | #1b1923 | Cards and rows |
| bar | #ffffff | #13111a | Floating tab bar |
| ink | #1d1d1f | #f5f5f7 | Main text, primary buttons |
| sub | #5f596e | #a1a1a6 | Secondary text |
| fill | #e6e0f6 | #2d2a39 | Secondary buttons, tracks |
| line | #e0d9f1 | #36323f | Row dividers |
| tint | #8b74ff | #c6ff3d | Progress, checks, selected |
| pop | #c6ff3d | #c6ff3d | Active tab, logo |
| badge | #ff4f8b | #ff4f8b | Unread counts and dots |
| water | #1f74b5 | #4aa6ea | Water only |
| danger | #b3261e | #ff8a80 | Emergency and over-limit only |
| Flame | #ff6a13 outer, #ffcf3d inner | same | Lit streak |
| Hero blocks | Lime #c6ff3d, pink #ff9fd0, lavender #c9bcff, yellow #ffe45c, caffeine #ffd9a8 | same | Always dark text #1d1d1f on top |

### Layout

- Design width 390. Side gutter 16. Gap between blocks 12 to 16.
- Radius: cards 22, hero cards 28, buttons and pills fully round.
- Touch targets at least 44 high. Main buttons 48.
- Rows: the label grows and wraps. The right-hand value takes at most 55% width and wraps. Never truncate a name.
- Every screen body scrolls. Header and tab bar stay put.
- Add screens double as edit screens, filled in.

### Icons and assets

- Icons: 24 px line icons, 1.7 stroke, round caps. Lucide (lucide-react-native) matches this style.
- Logo: Flick, a flame whose tip flicks to one side, on a rounded butter square, then the word betterish in Gabarito 800 with a leaning "ish" and a flame for the dot of the i. Flick wears the colours of the theme. The art is in `src/theme/flick.ts`. Draw the icons again with `node scripts/make-icons.mjs`.
- Flame: one SVG with two paths. Gray when off. Gentle flicker when lit, 1.1 s.
- Water bottle: an SVG with a clip path. The fill rises with a spring and a slow wave, 2.4 s loop.
- Breathing circle in Zen mode: scale 0.78 to 1 over 8 s.
- Turn off all motion when the phone's reduce motion setting is on. Use react-native-reanimated.

### Logic to test first

- Manifest streak: each manifestation has a list of reminder times. A session counts only after its mode is met: the read toggle, the recording played to the end, or both. The day lights the flame only when every session of the day is done. One missed session leaves the day unlit.
- Sip check: caffeine per drink at medium size (espresso 65, americano, latte, flat white and cappuccino 130, cold brew 200, filter kaapi 95, chai 50, green tea 30, black tea 45, matcha 70 mg). Small is x0.7, large is x1.4. The bar turns orange above 300 mg and red above 400 mg. The user sets both the limit and the last-cup time.
- Notifications: schedule them on the phone. Each one also lands in Inbox. Pings turns each kind on or off. Medicine and midnight wishes still ring in quiet hours.
- Streaks, water, alarms, medicine and midnight wishes follow the Rules section above.

### Done means

- The screen matches its artboard in light and dark, words included.
- Every tap on the artboard does the same thing in the app.
- Long text wraps with nothing cut off or overlapping. Every screen passed a test with all text doubled.
- Screen reader labels match the artboard's labels, for example "Notifications, 4 new".


## Decisions needed from you

- Keep the name Betterish, or pick another?
- How many family members and friends join in the first 6 months?