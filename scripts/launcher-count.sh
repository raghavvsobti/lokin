#!/usr/bin/env bash
# Fails unless exactly one launcher activity is installed for the package. Two would put two icons on the home
# screen, none would remove it. Run on a device or emulator with the app installed: scripts/launcher-count.sh app.lokin
pkg="${1:-app.lokin}"
out="$(adb shell cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$pkg" | tr -d '\r')"
echo "$out"
n="$(printf '%s\n' "$out" | grep -c "^[[:space:]]*${pkg}/" || true)"
if [ "$n" = "1" ]; then
  echo "LAUNCHER COUNT 1"
elif [ "$n" = "0" ]; then
  # Output formats differ between Android versions. Fall back to the resolver before failing.
  r="$(adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER "$pkg" | tr -d '\r')"
  echo "$r"
  if printf '%s\n' "$r" | grep -q "${pkg}/"; then echo "LAUNCHER COUNT 1 (resolver)"; else echo "LAUNCHER COUNT 0 (expected exactly 1)"; exit 1; fi
else
  echo "LAUNCHER COUNT $n (expected exactly 1)"
  exit 1
fi
