# Security and privacy audit

Audited 2026-12-11. Local-first app: no server, no account backend, data on the phone.

## Threat model

1. Assets: documents in the vault, locked notes, health data (medicine, cycle, body), the emergency card, contacts and birthdays.
2. In scope: a lost or borrowed phone, a shoulder surfer, screenshots and the recents thumbnail, other apps on the phone, a backup or export file that leaves the phone, a crafted `betterish://` link.
3. Out of scope: malware with root while the app is open, a user who hands over an unlocked phone, accessibility services.
4. The phone's screen lock is the root of trust. The app lock, vault and locked notes all ask the phone (fingerprint, face or PIN) through expo-local-authentication.
5. Nothing is uploaded. The only network use is map tiles (https, openfreemap.org) and links the user taps.
6. Cleartext traffic is off and Auto Backup is off, so adb and cloud backups carry no app data.

## Findings

| # | Area | Status | Evidence |
| --- | --- | --- | --- |
| 1a | Screenshots, vault screens | OK | `vault/secure-screen.ts:14` sets FLAG_SECURE in a layout effect; used in `Vault.tsx:58`, `DocAdd.tsx:24`; off only if the user turns "Block screenshots" off |
| 1b | Screenshots, emergency card on the lock screen | FIXED | new `security/secureScreen.ts` used in `shell/LockEmergency.tsx` (test SEC-Screen-01..03) |
| 1c | Screenshots, lock screen itself | NEEDS OWNER | `lib/gate.tsx` renders `LockScreen` with no flag. Add `useSecureScreen('gate', showLock \|\| (lockOn && peek))` inside `Gate` |
| 1d | Screenshots, locked note open in editor | NEEDS OWNER | `app/NoteEdit.tsx` has no flag. Add `useSecureScreen('note', !!note.locked)` |
| 1e | Screenshots, Emergency screen | NEEDS OWNER | `app/Emergency.tsx` has no flag. Add `useSecureScreen('emergency')` |
| 1f | Screenshots, recovery phrase screen | NEEDS OWNER | `app/Passphrase.tsx` has no flag (PLATFORM-Privacy-10 says it should). Add `useSecureScreen('phrase')` |
| 2a | Vault at rest | OK, with a limit | Files and the document list are AES-256-GCM (`vault/crypto.ts`, @noble/ciphers). Key `VK` is in Keystore via expo-secure-store (`vault/secure.ts:30`). It is `requireAuthentication: false`, so the fingerprint prompt (`vault/lock.ts`) is an app check, not a key check. Copies of files and backups cannot be read. Root running as Betterish could ask the Keystore for the key. |
| 2b | Locked notes at rest | NEEDS OWNER | UI gate only. Note text sits in plain AsyncStorage (`lokin.notes`), and the lock is `notes/lock.ts` plus `Note.locked`. A rooted or forensic dump reads every locked note. See "Open items" for the design. |
| 2c | Emergency card | OK by design | Mirrored to SecureStore without authentication (`glow/emergency.ts:58`) so it can show on the lock screen. Off unless "Emergency card on lock screen" is on. |
| 3a | Notification bodies | OK for vault, NEEDS OWNER for the rest | Vault alerts hide names unless "Show names in alerts" (`vault/planners.ts:25`); medicine pings are private (PLATFORM-Privacy-16). `settings.hidePreviews` is stored but read nowhere in `lib/notify`, and has no switch in Settings, so no promise is broken today. |
| 3b | Inbox, stats, recap | OK | Vault stats read the plain index only (no names); locked notes show "Opens with your phone lock" (`notes/format.ts:90`) and are excluded from snippets (`format.ts:193`). A locked note's title is still searchable and listed. |
| 3c | Export file | FIXED | Vault index entries drop `plain` (legacy document copy) and `name` before writing (`shell/export.ts` `redact`, SEC-Export-01). Locked note text is still in the export in plain text, see 4. |
| 3d | console output | OK | Only fixed tags and ids: `GATE_HYDRATE_TIMEOUT`, `NOTIFY_*_FAIL kind`, `SETTINGS_INVALID key`, `HABIT_SAVE_FAIL` (error text and stack), `WORDCHECK_SKIP length`. No note, vault or contact text. `store.ts:126` logs a store name. |
| 3e | Clipboard | OK | Botim copies the one phone number the user tapped (`squad/apps.native.ts:13`). Note, wardrobe, salon and report copies are button-driven. `_layout.tsx:76` copies `error.name: error.message` from the crash screen; messages are code, not data. `ListAdd.tsx:83` reads the clipboard only on the "Paste" button. |
| 4a | Export location and sharing | OK | Written to `Paths.cache`, shared through expo-sharing (FileProvider content URI, `exported=false` provider). |
| 4b | Export lingering in cache | FIXED | `sweepExports()` removes older `betterish-export-*.json` before each export (`shell/export.ts`). A leftover from the last export stays until the next one. |
| 4c | Warning before export | NEEDS OWNER | Sheet in `app/Settings.tsx:187` does not say the file is plain text and holds locked notes. Add: "This file is not encrypted. It includes locked notes. Keep it somewhere private." The vault documents themselves are not in it. |
| 4d | Import validation | N/A, helper added | There is no import yet. `security/importCheck.ts` `checkImport(text, versions)` caps size at 50 MB, parses, requires manifest, refuses newer store versions, drops unknown stores and refuses `__proto__`, `constructor`, `prototype` keys (SEC-Import-01..04). The future import must call it first. |
| 5 | Deep links | OK, 2 notes | Gate sends signed-out people to Login and unfinished onboarding to Onboard/Setup for any segment (`lib/routes.ts decideRoute`), and the app lock overlay covers every route. Vault `?doc=` only opens an id that exists and only after unlock (`Vault.tsx:91`). No route deletes on open. Notes: `PersonAdd ?open=` is cast to a sheet name unchecked (`PersonAdd.tsx:73`, harmless, unknown value shows nothing); `AlarmEdit ?link=` is passed to `go()` after save (`AlarmEdit.tsx:72`), so a crafted link can send a person to any screen name. Guard with `isRoute(link)`. |
| 6a | allowBackup | OK | `app.json:18` false (test PLATFORM-Privacy-15) |
| 6b | Cleartext | OK | No `usesCleartextTraffic` set; targetSdk default is off. Only https URLs in code (map style, wa.me, instagram, youtube, play store). |
| 6c | Permissions | FIXED | `blockedPermissions` now strips READ_EXTERNAL_STORAGE, WRITE_EXTERNAL_STORAGE, SYSTEM_ALERT_WINDOW, WRITE_CONTACTS that libraries merge in (SEC-Manifest-01). Image picking and document picking use the system pickers and the cache folder. Not verified on a built APK. |
| 6d | READ_CONTACTS | NEEDS OWNER | expo-contacts adds it. `squad/contacts.native.ts:13` asks for it before `presentContactPickerAsync`, which needs no permission on Android. Dropping the request and blocking the permission means the app never holds contacts access. |
| 6e | Exported components | OK | Only the launcher activity (and expo's scheme VIEW filter) is exported. File and image provider components are `exported=false`. Library manifests checked in node_modules. Merged manifest not inspected, no prebuild here. |
| 6f | betterish-usage | OK | PACKAGE_USAGE_STATS is granted by the person in Settings, never by a prompt (`modules/betterish-usage/.../AndroidManifest.xml`). `<queries>` lists launcher apps only to show names and icons; it is broad but read-only and stays on the phone. |
| 7 | Linking.openURL from data | FIXED for lock screen, NEEDS OWNER elsewhere | `security/safeUrl.ts` (`safeUrl`, `telUrl`) allows https, http, tel, mailto. Used in `LockEmergency.tsx`. Entry points already validate (`lists/logic.ts cleanLink` http(s) only, `squad/links.ts instaHandle` regex, `normalizePhone`), but stored or imported values are not re-checked at open: `Lists.tsx:68` via `squad/logic.ts openLink`, `Person.tsx:90,58`, `squad.tsx:126`, `Sick.tsx:72`, `Emergency.tsx:80`, `squad/logic.ts:198`. Wrap each in `safeUrl()` / `telUrl()`. |
| 8 | Dependencies | OK | `npm audit --omit=dev`: 26 moderate, 0 high, 0 critical. All trace to dev tooling pulled in through `expo` -> `@expo/fingerprint` -> minimatch (build time only, never in the APK). The audit's suggested fix downgrades expo to 52, so do not run `--force`. |
| 9 | Locked notes relock | FIXED | A clock set back while the app was away left notes open (`notes/lock.ts`). Now relocks (SEC-NoteLock-03). |
| 10 | Vault lock timing | OK | Locks on background (grace per setting), idle, clock rollback, and zeroes the key (`vault/lock.ts`). |

## Still open (owner decisions)

1. Locked notes are not encrypted. Design: a second key `NK` (32 random bytes) in expo-secure-store, same pattern as `vault/secure.ts`. Store locked note blocks as `sealJson` blobs (AES-GCM, `vault/crypto.ts` already exists, label per note id as additional data) under `lokin.notes.locked.<id>`, keep only title and flags in the plain store. Migration: at first unlock after the update, seal every `locked: true` note, write the blob, then blank its blocks in the store and flush; keep a "migrated" flag per note so a crash halfway is safe. Export must then write the sealed blob or ask for a password. Decide whether a note's title stays plain.
2. Vault key is not auth-bound (`requireAuthentication: false`). Binding it needs a new key under `requireAuthentication: true` and a re-wrap at first unlock. Tradeoff: biometric changes can invalidate the key and lose every document. Decide whether that risk is acceptable.
3. Export is plain text and includes locked notes. Options: warn only, leave locked notes out, or encrypt with a password (PLATFORM-Privacy-03).
4. `hidePreviews` has no effect. Wire it in `lib/notify` (public version of every ping) or delete the setting.
5. Apply the owner-side edits in the table: FLAG_SECURE in `Gate`, `NoteEdit` (locked), `Emergency`, `Passphrase`; `safeUrl` wrapping; contacts permission; `AlarmEdit` `link` guard; export warning copy.
6. Verify on a built APK: merged manifest has none of the blocked permissions, `FLAG_SECURE` hides the recents thumbnail, image pick and camera still work with storage permissions blocked.
