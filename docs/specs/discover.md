# Finding things (14 Dec 2026)

The app has more than fifty places. Four things help a person find them. One catalog (`src/features/discover/catalog.ts`) lists every place once; the store `discover` v2 holds what is switched off, pinned, opened and skipped.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| FIND-Catalog-01 | P1 | unit | The catalog | Read | Every place is a real screen, listed once |
| FIND-Catalog-02 | P1 | unit | A place switched off | Lists | Hidden everywhere; core places cannot be switched off |
| FIND-Tip-01 | P1 | unit | Places never opened | Tip of the day | One per day, never an opened, skipped or switched-off place |
| FIND-Pins-01 | P1 | unit | Pins and opens | Shortcuts | Pins first, then recents |
| FIND-Pins-02 | P1 | unit | Six pins | Pin a seventh | Refused |

## More tab

The sixth tab, More, lists every switched-on place in one grid, one section per area, with a search row on top and the pinned places first. A tap opens a place and a long press pins or unpins it, up to six. The last row, Your Betterish, opens the switches. The screen is `src/app/more.tsx`, the tiles `src/features/discover/MoreGrid.tsx`.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| FIND-More-01 | P1 | screen | Nothing switched off | Open More | Every place is a tile under its area heading |
| FIND-More-02 | P1 | screen | Fasting switched off | Open More | No Fasting tile, and Your Betterish reads "1 switched off" |
| FIND-More-03 | P1 | screen | More open | Tap Water | Water opens |
| FIND-More-04 | P1 | screen | No pins | Hold Water, then hold it again | It shows under Pinned with a toast, then leaves with a toast |
| FIND-More-05 | P1 | screen | Six pins | Hold a seventh tile | Refused with "Six pins is the limit. Unpin one first." |
| FIND-More-06 | P1 | screen | More open | Tap Search Betterish | Search opens |
| FIND-More-10 | P2 | e2e | Signed in | Tap the More tab, then the Water tile | The grid shows, and Water opens |

## Your Betterish (switches) and onboarding

Your Betterish (`Yours`, from Settings) has one switch per place a person can hide, grouped by tab, a Daily tip switch, and Switch everything on when something is off. Onboarding opens with "What do you want Betterish for?", a set of bundles all picked by default, and switches off the places of every bundle left unpicked. The step is saved under the old `water` step key because `OnboardingStep` has no key of its own. The tabs leave out the row, tile or card of a switched-off place, and a section with nothing left goes too. Today is covered under Today.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| FIND-Yours-01 | P1 | component | Your Betterish | Opened | Every non-core place has a switch, core places have none, no Switch everything on |
| FIND-Yours-02 | P1 | component | Fasting switched off | Back in Settings | `off` is Fast and the row reads 1 switched off |
| FIND-Yours-03 | P1 | component | Two places off | Switch everything on | `off` is empty and the button goes |
| FIND-Yours-04 | P2 | component | Daily tip on | Tapped | `tips` flips |
| FIND-Onboard-01 | P1 | unit | The bundles | Read | Every id is a catalog place that can be hidden, none twice |
| FIND-Onboard-02 | P1 | unit | Some bundles picked | `offFor` | Only the ids of unpicked bundles |
| FIND-Onboard-10 | P1 | component | The what-for step, all picked | Fasting deselected, Next | `off` is Fast and the next step is wake |
| FIND-Onboard-11 | P2 | component | The what-for step | Fasting deselected, Skip | `off` stays empty |
| FIND-Hide-01 | P1 | component | Fast off, then on | Glow | The Fasting row is gone, then back |
| FIND-Hide-02 | P1 | component | Vault off | Stash | The vault tile is gone |
| FIND-Hide-03 | P1 | component | Meditate off | Brain | The Zen mode row is gone |
| FIND-Hide-04 | P1 | component | Roulette off | Squad | The Squad roulette row is gone, Add from contacts stays |

## Today (tip and shortcuts) and search

Today shows a row of up to six shortcuts (pins first, then the places opened most recently) ending in More, and one tip card a day for a place never opened. Rows that only open a switched-off place leave Today. Search finds every switched-on place by name, line or its hidden words, and always offers Browse everything.

| ID | P | Level | Given | When | Then |
| --- | --- | --- | --- | --- | --- |
| FIND-Today-01 | P1 | screen | Vault pinned, Water opened | Today | Shortcuts read The vault, Water, More; a tap opens that place |
| FIND-Today-02 | P1 | screen | No pins, nothing opened | Today | No shortcuts section |
| FIND-Today-03 | P1 | screen | A never-opened place | Today | Tip card "Try this" shows it; Open goes there |
| FIND-Today-04 | P1 | screen | A tip showing | Not for me | The skip is stored and the card shows the next place |
| FIND-Today-05 | P2 | screen | Tips switched off | Today | No tip card |
| FIND-Today-06 | P1 | screen | Pixels switched off | Today | The Year in pixels row is gone |
| FIND-Search-01 | P1 | screen | All places on | Type a place name | It is found |
| FIND-Search-02 | P2 | screen | The vault on | Type "passport" | The vault is found by its hidden words |
| FIND-Search-03 | P1 | screen | The vault off | Type "passport" or its name | It is not found |
| FIND-Search-04 | P1 | screen | Search open | Browse everything, also after a search with no result | Opens More |
