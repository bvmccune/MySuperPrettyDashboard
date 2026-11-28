#!/usr/bin/env bash
set -euo pipefail
calendar_project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
calendar_test_dir="$(mktemp -d)"
trap 'rm -rf "$calendar_test_dir"' EXIT
if command -v javac >/dev/null 2>&1; then
  calendar_compiler=(javac)
else
  calendar_compiler=(java -m jdk.compiler/com.sun.tools.javac.Main)
fi
"${calendar_compiler[@]}" -d "$calendar_test_dir" \
  "$calendar_project_dir/android/app/src/main/java/com/dashboard/CalendarTodayPolicy.java" \
  "$calendar_project_dir/android/app/src/test/java/com/dashboard/CalendarTodayPolicyTest.java"
java -cp "$calendar_test_dir" com.dashboard.CalendarTodayPolicyTest
