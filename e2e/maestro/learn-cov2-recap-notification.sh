#!/usr/bin/env bash
# LEARN-Report-46: exactly one recap notification arrives at the weekly time. LEARN-Report-47: tapping it opens Report
# and removes it from the tray. Needs an emulator where `adb root` works so the clock can be set.
set -euo pipefail
cd "$(dirname "$0")"
adb root >/dev/null
adb shell settings put global auto_time 0
sunday=$(date -d 'next sunday 19:57' +%m%d%H%M%Y.00)
adb shell "date $sunday"
maestro test learn-cov2-recap-notification.yaml
sleep 240
count=$(adb shell dumpsys notification --noredact | grep -c "Your week just dropped" || true)
[ "$count" -eq 1 ] || { echo "LEARN-Report-46: expected one recap notification, saw $count"; exit 1; }
maestro test learn-cov2-recap-tap.yaml
sleep 2
left=$(adb shell dumpsys notification --noredact | grep -c "Your week just dropped" || true)
[ "$left" -eq 0 ] || { echo "LEARN-Report-47: the recap notification is still in the tray"; exit 1; }
