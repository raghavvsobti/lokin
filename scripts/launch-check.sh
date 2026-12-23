#!/usr/bin/env bash
# Launch the release APK on the emulator, get past the first-run screen with the sample data
# link, then open the screens that draw with Skia and worklets. Fails if the app dies.
set -u
PKG=app.lokin
SCHEME="${1:-betterish}"
alive() { adb shell pidof "$PKG" >/dev/null 2>&1; }
shot() { adb exec-out screencap -p > "shot-$1.png" 2>/dev/null || true; }
die() { echo "===== DIED: $1 ====="; adb logcat -d -v time > logcat.txt || true; grep -nE "FATAL EXCEPTION|AndroidRuntime|ReactNativeJS|JavascriptException|TypeError|ReferenceError|worklet" logcat.txt | head -120; exit 1; }

# Tap the first node whose text matches $1. Returns 1 when it is not on screen.
tap_text() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || return 1
  local node
  node=$(adb shell cat /sdcard/ui.xml | tr '>' '>\n' | grep -F "text=\"$1\"" | head -1)
  [ -z "$node" ] && node=$(adb shell cat /sdcard/ui.xml | tr '>' '>\n' | grep -F "content-desc=\"$1\"" | head -1)
  [ -z "$node" ] && return 1
  local b
  b=$(echo "$node" | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/')
  set -- $b
  adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
}

adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 20
alive || die "first launch"
shot first

ok=0
for i in 1 2 3; do tap_text "Try with sample data" && { ok=1; break; }; sleep 4; done
[ "$ok" = 1 ] || echo "WARN: sample data link not found, the checks below may stay on the first screen"
sleep 12
alive || die "Today"
shot today

for route in Search Routine Calendar Fast GymDay SipAdd MedAdd Lists Gadgets Sips Reading Supplies GymPlan Emergency ScreenTime Tour Pings Map Water MeditatePlay Mood Journal Body Goals squad glow brain stash Streak Medicine; do
  adb shell am start -W -a android.intent.action.VIEW -d "$SCHEME:///$route" "$PKG" >/dev/null 2>&1
  sleep 5
  alive || die "$route"
  shot "$route"
  echo "ok $route"
done

# Make a habit the way a person does: type the name, tap Save with the keyboard still up.
adb logcat -c
adb shell am start -W -a android.intent.action.VIEW -d "$SCHEME:///HabitAdd" "$PKG" >/dev/null 2>&1
sleep 5
# Tap the text box itself. Tapping its label does not focus it.
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
box=$(adb shell cat /sdcard/ui.xml | tr '>' '>\n' | grep -F 'class="android.widget.EditText"' | head -1 | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/')
if [ -n "$box" ]; then set -- $box; adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 )); else echo "WARN: habit name field not found"; fi
sleep 1
adb shell input text "Stretchtest"
sleep 1
shot habit-typed
tap_text "Save" || echo "WARN: Save not found"
sleep 4
shot habit-saved
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
if adb shell cat /sdcard/ui.xml | grep -q 'Name it first'; then echo "HABIT SAVE: refused, the name never got typed (probe problem)"; elif adb shell cat /sdcard/ui.xml | grep -q 'text="New habit"'; then echo "HABIT SAVE: STUCK on New habit"; else echo "HABIT SAVE: left the screen"; fi
adb shell am start -W -a android.intent.action.VIEW -d "$SCHEME:///Routine" "$PKG" >/dev/null 2>&1
sleep 4
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
if adb shell cat /sdcard/ui.xml | grep -q 'Stretchtest'; then echo "HABIT LIST: has Stretchtest"; else echo "HABIT LIST: no Stretchtest"; fi
shot habit-list
adb logcat -d -v time | grep -E "ReactNativeJS|HABIT_SAVE_FAIL|FATAL" | grep -vE "Running \"main\"" | head -40
alive || die "HabitAdd"

# Cold start again: this is what a phone with saved data does.
adb shell am force-stop "$PKG"
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 15
alive || die "second launch"
shot relaunch
adb logcat -d -v time > logcat.txt || true
echo "===== JS ERRORS ====="; grep -nE "FATAL EXCEPTION|ReactNativeJS.*(Error|error)|JavascriptException" logcat.txt | head -60 || true
echo "===== ALL SCREENS ALIVE ====="
