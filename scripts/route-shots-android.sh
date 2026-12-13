#!/usr/bin/env bash
# Screenshot every screen on the emulator (sample data is already on from launch-check.sh).
# Files: shots/android/<Route>.png. Used to compare Android, iPhone and web side by side.
set -u
PKG=app.lokin
mkdir -p shots/android
node scripts/routes.mjs | while read -r name path; do
  adb shell am start -W -a android.intent.action.VIEW -d "lokin:///$path" "$PKG" >/dev/null 2>&1 </dev/null
  sleep 3
  adb exec-out screencap -p > "shots/android/$name.png" 2>/dev/null </dev/null || true
done
echo "android shots: $(ls shots/android | wc -l)"
