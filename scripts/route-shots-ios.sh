#!/usr/bin/env bash
# Install the simulator build, open every screen and screenshot it. The build is made with
# EXPO_PUBLIC_DEMO=1 so it starts on sample data. Files: shots/ios/<Route>.png.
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
sleep 30
xcrun simctl io "$DEV" screenshot shots/ios/_first.png
node scripts/routes.mjs | while read -r name path; do
  xcrun simctl openurl "$DEV" "lokin:///$path" </dev/null || true
  sleep 3
  xcrun simctl io "$DEV" screenshot "shots/ios/$name.png" >/dev/null 2>&1 </dev/null || true
done
echo "ios shots: $(ls shots/ios | wc -l)"
xcrun simctl spawn "$DEV" log show --last 10m --predicate 'process == "lokin"' --style compact 2>/dev/null | grep -iE "fatal|exception|error" | head -60 || true
