#!/bin/zsh
# Tests the shell's store for the streak a "You both answered" push carries,
# ios/App/Shared/PushedStreakStore.swift: which pushes the notification service
# extension keeps, what the app's take hands over and to which account, and
# what sign-out's clear leaves. Compiles it with main.swift into a temp
# directory and runs it on the Mac against temp folders: no simulator, no Xcode
# project build. CI does not run it. Exits 0 when every check passes.

set -eu

here=${0:A:h}
repo=${here:h:h}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

xcrun swiftc -o "$work/pushed-streak-test" \
  "$repo/ios/App/Shared/PushedStreakStore.swift" \
  "$here/main.swift"

"$work/pushed-streak-test" "$work/containers"
