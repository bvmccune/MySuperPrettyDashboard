#!/usr/bin/env bash
set -euo pipefail
ink_project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ink_test_dir="$(mktemp -d)"
trap 'rm -rf "$ink_test_dir"' EXIT
if command -v javac >/dev/null 2>&1; then
  ink_compiler=(javac)
else
  ink_compiler=(java -m jdk.compiler/com.sun.tools.javac.Main)
fi
"${ink_compiler[@]}" -d "$ink_test_dir" \
  "$ink_project_dir/android/app/src/main/java/com/dashboard/InkStrokeBuffer.java" \
  "$ink_project_dir/android/app/src/test/java/com/dashboard/InkStrokeBufferTest.java"
java -cp "$ink_test_dir" com.dashboard.InkStrokeBufferTest
"${ink_compiler[@]}" -d "$ink_test_dir" \
  "$ink_project_dir/android/app/src/main/java/com/supersearch/NotebookKeywords.java" \
  "$ink_project_dir/android/app/src/test/java/com/supersearch/NotebookKeywordsTest.java"
java -cp "$ink_test_dir" com.supersearch.NotebookKeywordsTest
