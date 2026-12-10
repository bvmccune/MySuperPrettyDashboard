#!/usr/bin/env bash
# Retry only known transient remote dependency failures; real compile failures
# fail immediately. Keep the same immutable GitHub run and product version.
set -euo pipefail
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for attempt in 1 2 3 4; do
  if ./buildPlugin.sh 2>&1 | tee "$log"; then
    exit 0
  fi
  if ! grep -Eiq 'Received status code (429|502|503|504)|Too Many Requests|Connection timed out|Read timed out|Temporary failure in name resolution' "$log"; then
    exit 1
  fi
  if [[ "$attempt" == 4 ]]; then
    exit 1
  fi
  delay=$((30 * attempt))
  echo "Transient dependency failure; retrying the same build after ${delay}s."
  sleep "$delay"
done
