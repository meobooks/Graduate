#!/usr/bin/env bash
# Runs a command and, if it fails, repeats the end of its output as a GitHub error annotation,
# so the cause is visible on the run summary without opening the logs.
set -uo pipefail
log=$(mktemp)
"$@" 2>&1 | tee "$log"
status=${PIPESTATUS[0]}
if [ "$status" -ne 0 ]; then
  message=$(tail -n 40 "$log" | sed 's/\x1b\[[0-9;]*m//g; s/%/%25/g' | awk '{printf "%s%%0A", $0}')
  echo "::error title=Failed: $*::$message"
fi
exit "$status"
