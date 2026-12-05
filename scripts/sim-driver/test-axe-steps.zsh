#!/bin/zsh
# Checks the steps that move or read the device with no simulator: sim's
# functions are loaded with axe, xcrun and sleep stubbed, and each case runs
# in a subshell. It proves that a missing axe names itself and how to install
# it, that a fold or a turn the device does not confirm exits 5 naming the
# pose or orientation it stayed in, that the Duo folds and turns through
# axe and a phone with no fold turns through devicectl, that sim state keeps
# the words ax state printed (read from axe displays replies recorded on the
# simulators), and that background presses Home through axe button home.
# Run: zsh scripts/sim-driver/test-axe-steps.zsh
emulate zsh
SIM=${0:A:h}/sim
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0

mkdir $TMP/bin
print -r -- '#!/bin/zsh -f' >$TMP/bin/sleep
# The fake xcrun lists one booted simulator, "fake", for a whole sim run.
cat >$TMP/bin/xcrun <<'EOF'
#!/bin/zsh -f
print -r -- "xcrun $*" >>$DEV/calls
if [[ "$*" == 'simctl list devices -j' ]]; then
  print -r -- '{"devices": {"com.apple.CoreSimulator.SimRuntime.iOS-27-2": [{"udid": "fake", "name": "Fake Duo", "state": "Booted", "isAvailable": true}]}}'
elif [[ "$*" == 'simctl list devices' ]]; then
  print -r -- '    Fake Duo (fake) (Booted)'
fi
EOF
# The fake axe: displays prints $DEV/displays; hinge set and rotate print
# what $DEV/<command>-out holds, exit with $DEV/<command>-code (0 when
# absent) and change nothing, so the device never confirms them; button
# records the press.
cat >$TMP/bin/axe <<'EOF'
#!/bin/zsh -f
print -r -- "axe $*" >>$DEV/calls
case $1 in
  displays) cat $DEV/displays ;;
  hinge|rotate)
    [[ -e $DEV/$1-out ]] && cat $DEV/$1-out
    exit $(cat $DEV/$1-code 2>/dev/null || print 0) ;;
esac
EOF
chmod +x $TMP/bin/*

# Replies of axe displays --verbose recorded on an iPhone Duo and an iPhone
# 18 Pro Max simulator (iOS 27.2, AXe 2.2.0), cut to the fields the driver
# reads: the Duo folded in portrait and unfolded in landscape, and the phone
# in portrait, whose one panel has no active flag (activePanel names it).
FOLDED='{"activePanel": {"identity": {"displayID": 1}}, "panels": [
  {"active": true, "boundsWidth": 1398, "boundsHeight": 2034, "currentOrientation": "rot0", "identity": {"displayID": 1}},
  {"active": false, "boundsWidth": 2007, "boundsHeight": 2853, "currentOrientation": "rot90", "identity": {"displayID": 3}}]}'
UNFOLDED='{"activePanel": {"identity": {"displayID": 3}}, "panels": [
  {"active": false, "boundsWidth": 1398, "boundsHeight": 2034, "currentOrientation": "rot0", "identity": {"displayID": 1}},
  {"active": true, "boundsWidth": 2007, "boundsHeight": 2853, "currentOrientation": "rot90", "identity": {"displayID": 3}}]}'
PHONE='{"activePanel": {"identity": {"displayID": 1}}, "panels": [
  {"boundsWidth": 1320, "boundsHeight": 2868, "currentOrientation": "rot0", "identity": {"displayID": 1}}]}'

# CASE DISPLAYS WANT_EXIT WANT_TEXT BODY [CALL]: runs BODY (sim's own
# functions) on a fake device whose axe displays answers DISPLAYS, then
# checks the exit code, that stdout and stderr together hold WANT_TEXT and,
# when given, that the fake axe or xcrun was called exactly as CALL.
check() {
  local name=$1 displays=$2 want=$3 text=$4 body=$5 call=${6:-} dev=$TMP/$1
  mkdir -p $dev/work/logs
  print -r -- $displays >$dev/displays
  : >$dev/calls
  local code=0
  (
    export DEV=$dev PATH=$TMP/bin:$PATH
    SIM_DRIVER_WORK=$dev/work
    eval "$(sed '/^# ---- main/,$d' $SIM)"
    UDID=fake
    require_booted() { :; }
    eval $body
  ) >$dev/out 2>&1 || code=$?
  local -a why
  (( code == want )) || why+="exit $code, wanted $want"
  grep -qF -- $text $dev/out || why+="no \"$text\" in the output"
  [[ -z $call ]] || grep -qxF -- $call $dev/calls || why+="no call \"$call\""
  if (( $#why )); then
    print -r -- "FAIL $name: ${(j:; :)why}"
    sed 's/^/  output: /' $dev/out
    failed=1
  else
    print -r -- "ok   $name"
  fi
}

# axe missing: the step names axe and the command that installs it.
check no-axe "$FOLDED" 4 'install it with brew install cameroncooke/axe/axe' \
  'path=(/usr/bin /bin); require_axe'
# A fold the device never confirms (the active display stays the outer).
check pose-unconfirmed "$FOLDED" 5 'pose open: the device stayed closed after 10 s' 'cmd_pose open' \
  'axe hinge set 180 --udid fake'
check pose-partial-unconfirmed "$FOLDED" 5 'pose partial: the device stayed closed after 10 s' 'cmd_pose partial' \
  'axe hinge set 130 --udid fake'
check pose-close-unconfirmed "$UNFOLDED" 5 'pose closed: the device stayed unfolded after 10 s' 'cmd_pose closed' \
  'axe hinge set 0 --udid fake'
check pose-phone "$PHONE" 5 'has no fold (pose: n/a)' 'cmd_pose open'
# A fold axe refuses.
check pose-refused "$FOLDED" 5 'axe hinge set 180 failed (Error: no hinge); the device stayed closed' \
  'print "Error: no hinge" >$DEV/hinge-out; print 1 >$DEV/hinge-code; cmd_pose open'
# A turn the device never confirms, and one axe refuses.
check rotate-unconfirmed "$UNFOLDED" 5 'rotate: orientation stayed landscapeRight' 'cmd_rotate 1' \
  'axe rotate right --udid fake'
# A phone with no fold turns left through devicectl, never axe rotate.
check phone-rotate-unconfirmed "$PHONE" 5 'rotate: orientation stayed portrait' 'cmd_rotate 1' \
  'xcrun devicectl device orientation rotate --device fake left'
check rotate-refused "$FOLDED" 5 'the right turn failed (Error: timed out); orientation stayed portrait' \
  'print "Error: timed out" >$DEV/rotate-out; print 1 >$DEV/rotate-code; cmd_rotate 1'
# sim state's words.
check state-folded "$FOLDED" 0 $'pose: closed\norientation: portrait\ndisplay 1 outer: 1398x2034 rot0 on\ndisplay 3 inner: 2007x2853 rot90 off' \
  'device_state'
check state-unfolded "$UNFOLDED" 0 $'pose: unfolded\norientation: landscapeRight\ndisplay 1 outer: 1398x2034 rot0 off\ndisplay 3 inner: 2007x2853 rot90 on' \
  'device_state'
check state-phone "$PHONE" 0 $'pose: n/a\norientation: portrait\ndisplay 1 outer: 1320x2868 rot0 on' 'device_state'
check state-phone-flag '{"panels": [{"active": true, "boundsWidth": 1320, "boundsHeight": 2868, "currentOrientation": "rot270", "identity": {"displayID": 1}}]}' \
  0 $'pose: n/a\norientation: landscapeLeft\ndisplay 1 outer: 1320x2868 rot270 on' 'device_state'
check state-unknown '{"panels": [{"active": true, "boundsWidth": 1320, "boundsHeight": 2868, "identity": {"displayID": 1}}]}' \
  0 'orientation: unknown' 'device_state'

# A whole sim run: state prints the device's line, then the state's words.
# zsh -f, so that no ~/.zshenv puts the real axe or xcrun before the fakes.
dev=$TMP/state
mkdir -p $dev
print -r -- $UNFOLDED >$dev/displays
: >$dev/calls
want=$'Fake Duo iOS 27.2 fake\npose: unfolded\norientation: landscapeRight\ndisplay 1 outer: 1398x2034 rot0 off\ndisplay 3 inner: 2007x2853 rot90 on'
code=0
DEV=$dev PATH=$TMP/bin:$PATH zsh -f $SIM --device fake state >$dev/out 2>&1 || code=$?
if (( code == 0 )) && [[ $(<$dev/out) == $want ]]; then
  print -r -- "ok   state"
else
  print -r -- "FAIL state: exit $code, or not the lines wanted"
  sed 's/^/  output: /' $dev/out
  failed=1
fi

# background presses Home through axe button home on the named simulator.
dev=$TMP/background
mkdir -p $dev
print -r -- $FOLDED >$dev/displays
: >$dev/calls
if DEV=$dev PATH=$TMP/bin:$PATH zsh -f $SIM --device fake background >$dev/out 2>&1 &&
  grep -qx 'axe button home --udid fake' $dev/calls; then
  print -r -- "ok   background"
else
  print -r -- "FAIL background: no 'axe button home --udid fake' (calls: ${(j:, :)${(f)"$(<$dev/calls)"}})"
  sed 's/^/  output: /' $dev/out
  failed=1
fi
exit $failed
