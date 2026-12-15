# Private log

Screens: PrivateLog (`src/app/PrivateLog.tsx`), PrivateTracker (`PrivateTracker.tsx`), PrivateAdd (`PrivateAdd.tsx`). Feature: `src/features/private`. Artboards: `design/screens/PrivateLog*.dc.html`, `PrivateTracker*.dc.html`, `PrivateAdd*.dc.html`.

## Summary

A private place to log things a person wants to quit, cut down or only track. The first tracker is a plain one called "Private log". A person can add more (cigarettes, vaping, alcohol, sugar, junk food, gaming, doomscrolling, or any name). The tone is neutral and kind, never shaming. The whole area opens only after the phone unlocks and is left out of every place that reads other features.

## Rules (owner approved)

| Id | Rule | Test |
| --- | --- | --- |
| PRIV-01 | A fresh install holds no tracker and no entry, so the phone still reads as unused. "Private log" is the first suggestion chip. | `private.test.ts` |
| PRIV-02 | The seed differs from empty: "Private log" on Quit with a 6 day streak, plus "Cigarettes" on Cut down with a limit of 10 a week and entries. | `private.test.ts` |
| PRIV-03 | One tap logs one entry `{ id, trackerId, at, createdAt }`. Undo removes it, deletes are soft. | `private.test.ts` |
| PRIV-04 | Quit: the streak counts clean days in a row since Quit began, today counting while it has no entry. | `private.test.ts` |
| PRIV-05 | Quit: an entry with no freeze left starts the streak again from 0. | `private.test.ts` |
| PRIV-06 | Quit: a freeze is earned every 7 clean days and spent by an entry, which keeps the streak. | `private.test.ts` |
| PRIV-07 | Quit: at most 2 freezes are held and at most 2 are earned in a calendar month. | `private.test.ts` |
| PRIV-08 | Cut down: weekly limit 1 to 14, shows room left (never below 0) and how far past it is. Weeks start on Monday. | `private.test.ts` |
| PRIV-09 | Just track: no streak, no clean days, no judging copy. | `private.test.ts` |
| PRIV-10 | Each tracker has its own goal, streak, freezes, week count, 4 week bars and days since last. Changing a goal applies from today and a second change the same day replaces the first. | `private.test.ts` |
| PRIV-11 | Add a tracker (name 1 to 30 characters, one of 12 icons, a goal), edit, archive and bring back, delete (soft, with Undo and a confirm). | `private.test.ts`, `PrivateLog.test.tsx` |
| PRIV-12 | The stat `private.quitDays` is a `Day[]`: days that fully passed, where the goal was Quit that day, with no entry. | `private.test.ts` |
| PRIV-13 | `private.quitDays` lists a day once however many Quit trackers had it clean, so Spark pays at most +10 a day. | `private.test.ts` |
| PRIV-14 | Archived and deleted trackers give no clean days from the day they went (see PRIV-33). `private.quitDays` is the only stat of this feature: no counts leave it. | `private.test.ts` |
| PRIV-15 | The last 4 weeks are 4 bars, oldest first, this week last. | `private.test.ts` |
| PRIV-16 | Opening any Private log screen asks the phone to unlock (fingerprint, face or PIN) even with app lock off. A phone with no screen lock cannot open it and is sent to settings. | `private.test.ts` |
| PRIV-17 | The lock closes when the last Private log screen closes and after 1 minute in the background. | `private.test.ts` |
| PRIV-18 | On web there is no biometrics: a "Show" tap opens it. | `private.test.ts`, `PrivateLog.test.tsx` |
| PRIV-19 | Before unlock a screen shows only the locked card. No tracker name, number or entry is rendered. | `PrivateLog.test.tsx` |
| PRIV-20 | The catalog entry has `quiet`: it is in More and Glow's list, but search, the daily tip and recent shortcuts skip it. | `private.test.ts` |
| PRIV-21 | Quick actions, widgets, launcher shortcuts, On this day, recap, brief, report and share code never read this feature. No notification is scheduled by it. | `private.test.ts` |
| PRIV-22 | The word for the act appears nowhere in the feature, screens, catalog or artboards. | `private.test.ts` |
| PRIV-23 | A missing tracker id shows "This isn't here anymore." with Back, before the lock. | conformance |
| PRIV-30 | Each Private log screen holds the screenshot block under its own key, so closing one never lets go of another. The block is on only while the screen is showing. | `PrivateReview.test.tsx` |
| PRIV-31 | The lock follows focus, not mount: when no Private log screen is showing (a screen on top of it, or closed) it closes after 300 ms, and showing the screen again asks the phone again. Moving from one Private log screen to the next keeps it open. | `review.test.ts`, `PrivateReview.test.tsx` |
| PRIV-32 | Add, Save, Archive and Delete go back with the repo's `back` helper: once, never a push. With no history they replace the screen with the log once. | `PrivateReview.test.tsx` |
| PRIV-33 | Archiving or deleting a tracker keeps the clean days that had already passed (`archivedAt`, or `deletedAt`): only days from that day on stop. Bringing it back counts again. An older archived tracker stops at its last change. | `review.test.ts` |
| PRIV-34 | The "Logged for" toast is replaced by "Locked" when the lock closes, so no tracker name or Undo outlives it. | `PrivateReview.test.tsx` |
| PRIV-35 | Icon choices have plain words: Dot, Lock, Leaf, Cup, Glass, Cigarette, Phone, Game, Candy, Pill, Moon, Star. | `review.test.ts`, `PrivateReview.test.tsx` |
| PRIV-36 | The Log button uses the theme's `ink` and `onink`, so it passes contrast in dark mode. | `PrivateReview.test.tsx` |

## Notes

- Store `private`, version 2, sync `records`. Trackers and entries are records with soft delete. A tracker keeps `history` (goal by day) so a past day is judged by the goal it had then.
- A tracker deleted or archived stops giving clean days to Spark from the day it went. Days before it stay, so lifetime Spark never drops (PRIV-33).
- Whole account export includes the data as raw JSON. Nothing else shares it.
- Android: screenshots and the recents thumbnail are blocked while a Private log screen is up.
