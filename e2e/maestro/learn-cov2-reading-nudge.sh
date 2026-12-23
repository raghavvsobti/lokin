#!/usr/bin/env bash
# LEARN-Reading-13: finishing the book cancels its nudge (wrapper for learn-cov2-reading-nudge.yaml and -finish.yaml).
set -euo pipefail
cd "$(dirname "$0")"
maestro test learn-cov2-reading-nudge.yaml
sleep 3
before=$(adb shell dumpsys alarm | grep -c "app.lokin" || true)
[ "$before" -ge 1 ] || { echo "LEARN-Reading-13: no Betterish alarm for the nudge"; exit 1; }
maestro test learn-cov2-reading-finish.yaml
sleep 5
after=$(adb shell dumpsys alarm | grep -c "app.lokin" || true)
[ "$after" -lt "$before" ] || { echo "LEARN-Reading-13: the nudge was not cancelled ($before -> $after)"; exit 1; }
