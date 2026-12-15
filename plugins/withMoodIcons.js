/**
 * Mood app icons for Android: NOT ENABLED. This plugin is a no-op and `app.json` does not list it.
 *
 * The first version moved MAIN/LAUNCHER off `.MainActivity` onto five `activity-alias` entries. That is not safe:
 * - on upgrade, launchers that pinned `app.lokin/.MainActivity` lose the home screen icon, for every user,
 *   whether the feature is on or off;
 * - `expo-quick-actions` writes its static shortcuts with `targetClass=".MainActivity"` and `android.app.shortcuts`
 *   meta-data that names `.MainActivity`, `expo-splash-screen` and `react-native-health-connect` find the main
 *   activity by its MAIN/LAUNCHER filter, and widget and notification taps open it: an alias that is switched off
 *   cannot be started, so each of them breaks as soon as a mood alias is on.
 *
 * Renaming the real Kotlin class behind a `.MainActivity` alias does not help, because that alias must be one of the
 * switched aliases. Until there is a way that keeps one always-enabled launcher entry, the manifest stays exactly
 * as `expo prebuild` writes it. The flame's mood shows inside the app (the Today chip, Streak). The JS side
 * (`src/features/nudges/icon.ts`) is kept behind `moodIcon.enabled`, which is false.
 */
module.exports = (config) => config;
