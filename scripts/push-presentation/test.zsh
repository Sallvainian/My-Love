#!/bin/zsh
# Tests the shell's foreground push choice, ios/App/App/PushPresentationRule.swift,
# for every push kind on and off Love Notes. Compiles it with main.swift into a
# temp directory and runs it on the Mac: no simulator, no Xcode project build.
# CI runs it on a macOS runner when that Swift file or this script changes,
# and on every push to main and nightly run. Exits 0 when every check passes.

set -eu

here=${0:A:h}
repo=${here:h:h}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

xcrun swiftc -o "$work/push-presentation-test" \
  "$repo/ios/App/App/PushPresentationRule.swift" \
  "$here/main.swift"

"$work/push-presentation-test"
