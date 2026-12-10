#!/usr/bin/env bash
# LEARN-Report-52: notifications denied, Sunday missed, cold launch on Monday shows the recap screen once.
# Three journal days (Wed, Thu, Fri) make a full recap, then the clock jumps to Monday 9 am. Needs `adb root`.
set -euo pipefail
cd "$(dirname "$0")"
adb root >/dev/null
adb shell settings put global auto_time 0
setdate() { adb shell "date $(date -d "$1" +%m%d%H%M%Y.00)"; }
setdate 'next monday 12:00 - 5 days'
maestro test learn-cov2-recap-setup.yaml
for d in 'next monday 12:00 - 5 days' 'next monday 12:00 - 4 days' 'next monday 12:00 - 3 days'; do
  setdate "$d"
  maestro test learn-cov2-recap-day.yaml
done
setdate 'next monday 09:00'
maestro test learn-cov2-recap-missed.yaml
