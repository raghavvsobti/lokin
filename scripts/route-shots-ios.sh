#!/usr/bin/env bash
# Install the simulator build (made with EXPO_PUBLIC_DEMO=1 and EXPO_PUBLIC_SHOT_TOUR=1), let the
# app walk through every screen by itself, and screenshot each one. Files: shots/ios/<Route>.png.
set -u
APP="$1"
DEV=$(xcrun simctl list devices available | grep -m1 -E "iPhone 1[5-7] \(" | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -z "$DEV" ] && DEV=$(xcrun simctl list devices available | grep -m1 "iPhone" | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
echo "simulator: $DEV"
xcrun simctl boot "$DEV" || true
xcrun simctl bootstatus "$DEV" -b
xcrun simctl install "$DEV" "$APP"
mkdir -p shots/ios
xcrun simctl launch "$DEV" app.lokin
DATA=$(xcrun simctl get_app_container "$DEV" app.lokin data)
MARK="$DATA/Documents/shot-tour.txt"
last=""
for t in $(seq 1 900); do
  cur=$(cat "$MARK" 2>/dev/null || true)
  [ "$cur" = "done" ] && break
  if [ -n "$cur" ] && [ "$cur" != "$last" ]; then
    last="$cur"
    sleep 2.5
    name=${cur#* }
    xcrun simctl io "$DEV" screenshot "shots/ios/$name.png" >/dev/null 2>&1 </dev/null || true
  fi
  sleep 0.5
done
echo "ios shots: $(ls shots/ios | wc -l)"
xcrun simctl spawn "$DEV" log show --last 15m --predicate 'process == "lokin"' --style compact 2>/dev/null | grep -iE "fatal|exception" | head -40 || true
