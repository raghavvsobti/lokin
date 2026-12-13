#!/usr/bin/env bash
# Install the simulator build (made with EXPO_PUBLIC_DEMO=1 and EXPO_PUBLIC_SHOT_TOUR=1). The app
# walks through every screen; after each one settles it writes "ready <i> <name>", this script
# screenshots it and answers "<i>", and the app moves on. Files: shots/ios/<Route>.png.
set -u
APP="$1"
DEV=$(xcrun simctl list devices available | grep -m1 -E "iPhone 1[5-7] \(" | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -z "$DEV" ] && DEV=$(xcrun simctl list devices available | grep -m1 "iPhone" | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
echo "simulator: $DEV"
xcrun simctl boot "$DEV" || true
xcrun simctl bootstatus "$DEV" -b
xcrun simctl install "$DEV" "$APP"
# No permission prompt may cover a screen: grant what the app can ask for.
xcrun simctl privacy "$DEV" grant all app.lokin || true
mkdir -p shots/ios
xcrun simctl launch "$DEV" app.lokin
DATA=$(xcrun simctl get_app_container "$DEV" app.lokin data)
MARK="$DATA/Documents/shot-tour.txt"
GO="$DATA/Documents/shot-go.txt"
last=""
end=$(( $(date +%s) + 2400 ))
while [ "$(date +%s)" -lt "$end" ]; do
  cur=$(cat "$MARK" 2>/dev/null || true)
  [ "$cur" = "done" ] && break
  case "$cur" in
    ready\ *)
      i=$(echo "$cur" | awk '{print $2}'); name=$(echo "$cur" | awk '{print $3}')
      if [ "$i" != "$last" ]; then
        t0=$(date +%s)
        xcrun simctl io "$DEV" screenshot "shots/ios/$name.png" >/dev/null 2>&1 </dev/null || true
        printf '%s' "$i" > "$GO"
        echo "shot $i $name ($(( $(date +%s) - t0 ))s)"
        last="$i"
      fi ;;
  esac
  sleep 0.3
done
echo "ios shots: $(ls shots/ios | wc -l)"
