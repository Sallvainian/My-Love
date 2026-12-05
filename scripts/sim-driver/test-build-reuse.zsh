#!/bin/zsh
# Checks that `sim build` reuses the installed shell only when nothing that
# goes into it changed, with no simulator: sim's functions are loaded with
# the build's stages, xcrun, xcodebuild, xcode-select, npm and node's version
# stubbed over a fake device kept in files, against a clone of this checkout's
# HEAD, which the cases change one input at a time. After each change a build
# must rebuild (the stages run: sync, web, xcodebuild, uninstall, install,
# launch), and the build after it, with nothing changed, must reuse (only the
# launch). It also checks that a file git ignores (which the stage never
# gets) is reused, that a build that failed partway is never reused, and that
# --update-port, --fresh and SIM_FRESH_BUILD=1 always rebuild.
# The real build is not run, so this proves which inputs the decision reads,
# not that a rebuild of them makes a different app.
# Run: zsh scripts/sim-driver/test-build-reuse.zsh (about a minute or two)
emulate zsh
SIM=${0:A:h}/sim
REAL=$(git -C ${0:A:h} rev-parse --show-toplevel)
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0

# The clone the cases change: HEAD's files, sharing this checkout's objects.
git clone -q --no-checkout --shared $REAL $TMP/repo
git -C $TMP/repo checkout -q --detach $(git -C $REAL rev-parse HEAD)
git -C $TMP/repo config user.email sim@test.example
git -C $TMP/repo config user.name sim
CLONE=$TMP/repo

# The fake device and tools; each case changes one of these.
export F_UDID=AAAAAAAA-0000-4000-8000-000000000001 F_TYPE=com.apple.CoreSimulator.SimDeviceType.iPhone-18-Pro-Max
export F_RUNTIME=com.apple.CoreSimulator.SimRuntime.iOS-27-2 F_RT_VERSION=27.2 F_RT_BUILD=24B8117
export F_XCODE='Xcode 27.2' F_XCODE_PATH=/Applications/Xcode.app/Contents/Developer
export F_SDK=27.2 F_SDK_BUILD=24B8117 F_NODE=v26.14.0 F_NPM=11.6.0
INSTALLED=$TMP/device/App.app
mkdir -p $TMP/device

# Runs sim build ARGS... in a subshell; CALLS gets each stage that ran.
build() {
  : >$TMP/calls
  (
    SIM_DRIVER_WORK=$TMP/work
    eval "$(sed '/^# ---- main/,$d' $SIM)"
    REPO=$CLONE TOOL=$CLONE/scripts/sim-driver
    UDID=$F_UDID
    require_booted() { :; }
    require_supabase_cli() { :; }
    require_stack() { :; }
    sync_stage() { print sync >>$TMP/calls; mkdir -p $1/ios/App/App; print '{}' >$1/ios/App/App/capacitor.config.json; }
    build_web() { print web >>$TMP/calls; }
    stage() {
      local name=$1
      print -r -- $name >>$TMP/calls
      case $name in
        xcodebuild)
          [[ -n ${BUILD_FAILS:-} ]] && die 1 "xcodebuild failed"
          mkdir -p $APP_BUILT
          print -r -- "built $(date +%s%N)" >$APP_BUILT/App ;;
        simctl-uninstall) rm -rf $INSTALLED ;;
        simctl-install) cp -R $APP_BUILT $INSTALLED ;;
      esac
    }
    xcrun() {
      case "$*" in
        "simctl get_app_container $F_UDID dev.sallvain.mylove app")
          [[ -d $INSTALLED ]] && print -r -- $INSTALLED || return 1 ;;
        "simctl list devices -j")
          print -r -- "{\"devices\":{\"$F_RUNTIME\":[{\"udid\":\"$F_UDID\",\"deviceTypeIdentifier\":\"$F_TYPE\"}]}}" ;;
        "simctl list runtimes -j")
          print -r -- "{\"runtimes\":[{\"identifier\":\"$F_RUNTIME\",\"version\":\"$F_RT_VERSION\",\"buildversion\":\"$F_RT_BUILD\"}]}" ;;
        "--sdk iphonesimulator --show-sdk-version") print -r -- $F_SDK ;;
        "--sdk iphonesimulator --show-sdk-build-version") print -r -- $F_SDK_BUILD ;;
        *) print -r -- "unexpected xcrun $*" >&2; return 1 ;;
      esac
    }
    xcodebuild() { [[ $1 == -version ]] && print -rl -- $F_XCODE "Build version $F_SDK_BUILD"; }
    xcode-select() { print -r -- $F_XCODE_PATH; }
    npm() { print -r -- $F_NPM; }
    node() { if [[ $1 == --version ]]; then print -r -- $F_NODE; else command node "$@"; fi; }
    cmd_build "$@"
  ) >$TMP/out 2>$TMP/err
}

# What the last build did: rebuilt (every stage), reused (only the launch),
# or failed.
did() {
  local calls="$(tr '\n' ' ' <$TMP/calls)"
  case $calls in
    'sync web cap-sync xcodebuild simctl-uninstall simctl-install simctl-launch ') print rebuilt ;;
    'simctl-launch ') print reused ;;
    *) print "other: $calls" ;;
  esac
}

# expect CASE WANT [ARG...]: a build with ARG... must do WANT.
expect() {
  local name=$1 want=$2
  shift 2
  build "$@"
  local got=$(did)
  if [[ $got == $want ]]; then
    print -r -- "ok   $name: $got"
  else
    print -r -- "FAIL $name: $got, wanted $want"
    sed 's/^/  stderr: /' $TMP/err
    failed=1
  fi
}

# changed CASE [ARG...]: after one change, the build rebuilds and the next
# one, with nothing changed, reuses.
changed() {
  local name=$1
  shift
  expect "$name" rebuilt "$@"
  expect "$name, then unchanged" reused "$@"
}

edit_file() { print -r -- "// sim-driver test $1" >>$CLONE/$1; }

expect first-build rebuilt
expect unchanged reused
expect unchanged-again reused

# Ignored by git, so the stage never gets it: not an input.
mkdir -p $CLONE/dist && print ignored >$CLONE/dist/ignored.txt
print 'VITE_X=1' >$CLONE/.env.test.local
expect ignored-files reused

# The files the stage gets.
edit_file src/main.tsx;                        changed 'web source (src/main.tsx)'
print 'export const x = 1;' >$CLONE/src/new-untracked.ts; changed 'new untracked file in src'
git -C $CLONE rm -q --cached src/new-untracked.ts 2>/dev/null; rm $CLONE/public/vite.svg; changed 'deleted file (public/vite.svg)'
edit_file vite.config.ts;                      changed 'web config (vite.config.ts)'
print '<!-- sim -->' >>$CLONE/index.html;      changed 'web config (index.html)'
print ' ' >>$CLONE/tsconfig.app.json;          changed 'web config (tsconfig.app.json)'
print '/x' >>$CLONE/public/_headers;           changed 'public asset (public/_headers)'
print 'VITE_SIM_TEST=1' >>$CLONE/.env.test;    changed '.env.test'
print ' ' >>$CLONE/package-lock.json;          changed 'package-lock.json'
print ' ' >>$CLONE/package.json;               changed 'package.json'
edit_file ios/App/App/AppDelegate.swift;       changed 'native code (ios/App/App/AppDelegate.swift)'
edit_file ios/App/NotificationService/NotificationService.swift; changed 'native code (NotificationService)'
edit_file ios/App/Shared/PushedStreakStore.swift; changed 'native code (ios/App/Shared)'
print ' ' >>$CLONE/ios/App/App.xcodeproj/project.pbxproj; changed 'Xcode project (project.pbxproj)'
print ' ' >>$CLONE/ios/App/App/Info.plist;     changed 'Xcode project (Info.plist)'
print ' ' >>$CLONE/ios/App/App/App.entitlements; changed 'Xcode project (App.entitlements)'
edit_file ios/App/CapApp-SPM/Package.swift;    changed 'Swift packages (CapApp-SPM/Package.swift)'
edit_file capacitor.config.ts;                 changed 'capacitor.config.ts'
# Tailwind scans every file git does not ignore for class names, so even a
# note can change the CSS.
print 'bg-sim-test' >>$CLONE/AGENTS.md;        changed 'any other file (AGENTS.md)'
chmod +x $CLONE/index.html;                    changed 'executable bit (index.html)'
ln -s index.html $CLONE/sim-link;              changed 'new symlink'
rm $CLONE/sim-link; ln -s vite.config.ts $CLONE/sim-link; changed 'symlink target'
# The driver's own build code, which a --from build takes from the working tree.
print '# sim test' >>$CLONE/scripts/sim-driver/sim; changed 'driver (sim)'
print '<!-- sim -->' >>$CLONE/scripts/sim-driver/readout.html; changed 'driver (readout.html)'

# The build's options and the address that goes into the bundle.
changed 'option --readout' --readout
changed 'back to no readout'
SIM_SUPABASE_URL=http://127.0.0.1:54999 changed 'SIM_SUPABASE_URL'
changed 'SIM_SUPABASE_URL unset again'
git -C $CLONE add -A && git -C $CLONE commit -q -m 'sim test' && rev=$(git -C $CLONE rev-parse HEAD)
changed 'option --from REV' --from $rev
edit_file src/main.tsx && git -C $CLONE commit -q -am 'sim test 2'
changed 'option --from another REV' --from HEAD
expect '--update-port' rebuilt --update-port 8790
expect '--update-port again' rebuilt --update-port 8790
changed 'after --update-port'
expect '--fresh' rebuilt --fresh
SIM_FRESH_BUILD=1 expect 'SIM_FRESH_BUILD=1' rebuilt
expect 'after a fresh build' reused

# The tools.
F_NODE=v26.15.0 changed 'node version'
F_NPM=11.7.0 changed 'npm version'
F_XCODE='Xcode 27.3' changed 'Xcode version'
F_XCODE_PATH=/Applications/Xcode-beta.app/Contents/Developer changed 'Xcode path (xcode-select)'
DEVELOPER_DIR=/Applications/Xcode-beta.app/Contents/Developer changed 'DEVELOPER_DIR'
F_SDK=27.3 changed 'simulator SDK version'
F_SDK_BUILD=24C1 changed 'simulator SDK build'

# The simulator.
F_UDID=AAAAAAAA-0000-4000-8000-000000000002 changed 'another simulator (UDID)'
F_TYPE=com.apple.CoreSimulator.SimDeviceType.iPhone-Duo changed 'device type'
F_RUNTIME=com.apple.CoreSimulator.SimRuntime.iOS-27-3 changed 'runtime'
F_RT_BUILD=24B9999 changed 'runtime build'

# The installed app.
rm -rf $INSTALLED;                              changed 'shell uninstalled'
print 'another checkout' >$INSTALLED/App;        changed "another build installed over it"
# A build that stops partway leaves no record of an install, so the next one
# rebuilds even with nothing changed and the old shell still installed.
BUILD_FAILS=1 expect 'a fresh build that fails at xcodebuild' 'other: sync web cap-sync xcodebuild ' --fresh
expect 'after a failed build' rebuilt
expect 'after a failed build, then unchanged' reused

exit $failed
