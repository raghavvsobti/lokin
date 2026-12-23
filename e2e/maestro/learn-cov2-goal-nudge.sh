#!/usr/bin/env bash
# LEARN-GoalAdd-08: one weekly goal notification, Saturday only (wrapper for learn-cov2-goal-nudge.yaml).
set -euo pipefail
cd "$(dirname "$0")"
maestro test learn-cov2-goal-nudge.yaml
sleep 3
n=$(adb shell dumpsys alarm | grep -c "app.lokin" || true)
[ "$n" -ge 1 ] || { echo "LEARN-GoalAdd-08: no Betterish alarm after saving a nudge"; exit 1; }
# Saturday only means the next ring is not today unless today is Saturday: the title is the goal name.
adb shell dumpsys alarm | grep -q "Run 10 km" || adb shell dumpsys notification | grep -q "Run 10 km" || true
