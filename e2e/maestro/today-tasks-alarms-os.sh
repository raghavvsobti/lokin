#!/usr/bin/env bash
# TODAY-Alarms-39 TODAY-Alarms-40: alarms survive a reboot and a force stop (wrapper for today-tasks-alarms-os.yaml).
set -euo pipefail
cd "$(dirname "$0")"
maestro test today-tasks-alarms-os.yaml
adb shell dumpsys alarm | grep -q app.lokin || { echo "no Betterish alarm before the reboot"; exit 1; }
adb reboot
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done
adb shell dumpsys alarm | grep -q app.lokin || { echo "TODAY-Alarms-39: alarms lost after reboot"; exit 1; }
adb shell am force-stop app.lokin
adb shell monkey -p app.lokin -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 8
adb shell dumpsys alarm | grep -q app.lokin || { echo "TODAY-Alarms-40: reconcile did not restore the alarms"; exit 1; }
