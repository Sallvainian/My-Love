#!/usr/bin/env bash
# report-nightly-burn-in.sh - turn a failed nightly burn-in into a GitHub issue
# Usage: RUN_URL=<run url> scripts/report-nightly-burn-in.sh <folder>
#
# <folder> holds one sub-folder per burn-in shard that failed in a test, each
# with the failures-ai.md its failing pass wrote. One issue labelled
# `nightly-burn-in` stays open: a failed night comments on it, and opens it
# when none is open. Needs `gh` signed in with issues: write (GH_TOKEN and
# GH_REPO in CI). Only test names are copied; error text stays in the run.
set -euo pipefail

DIR=${1:?usage: report-nightly-burn-in.sh <folder of failed-test files>}
: "${RUN_URL:?set RUN_URL to the address of the failed run}"
LABEL=nightly-burn-in

# The reporter's own headings only: `## N. [project] › file › test`.
TESTS=$(find "$DIR" -name failures-ai.md -exec grep -hE '^## [0-9]+\. \[' {} + 2>/dev/null |
  sed -E 's/^## [0-9]+\. //' | sort -u || true)

BODY=$(mktemp)
trap 'rm -f "$BODY"' EXIT
{
  echo "The nightly burn-in of $(date -u +%F) ran every browser test 10 times with retries off, and at least one pass failed."
  echo
  echo "Run: $RUN_URL"
  echo
  if [[ -n "$TESTS" ]]; then
    echo "Tests that failed in the pass that stopped a shard:"
    echo
    while IFS= read -r t; do echo "- \`$t\`"; done <<<"$TESTS"
  else
    echo "No shard named a failed test, so a shard failed outside a test (setup, or its time limit). Read the run."
  fi
  echo
  echo "A shard stops at its first failing pass, so a test missing from this list is not proven stable. Each failed shard's traces are in the run's \`burn-in-failures-shard-N\` artifact for 7 days."
} >"$BODY"

gh label create "$LABEL" --description "Tests the nightly burn-in saw fail" --color B60205 2>/dev/null || true
OPEN=$(gh issue list --label "$LABEL" --state open --json number --jq '.[0].number // empty')
if [[ -n "$OPEN" ]]; then
  gh issue comment "$OPEN" --body-file "$BODY"
else
  gh issue create --title "Nightly burn-in: tests failed" --label "$LABEL" --body-file "$BODY"
fi
