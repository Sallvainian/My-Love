#!/bin/zsh
# Checks `sim center --stored` with no simulator: the delivered notifications
# it reads from a simulator's UserNotifications files (pending.py
# --delivered), grouped as Notification Center groups them on screen, against
# fixtures recorded on the iOS 27.2 simulator (2026-12-05).
# fixtures/delivered holds five notifications pushed to the shell: two in
# thread alpha, one in thread beta, and two with no thread, the newest of them
# with a title only; on that simulator `sim center` read on screen printed
# exactly the line this test expects. fixtures/delivered-empty.plist is the
# file iOS leaves when nothing is delivered (after the app removed its
# notifications at sign-out). Records are changed in copies, never in place.
# Run: zsh scripts/sim-driver/test-center-stored.zsh
emulate zsh
TOOL=${0:A:h}
SIM=$TOOL/sim
FIX=$TOOL/fixtures/delivered
EMPTY=$TOOL/fixtures/delivered-empty.plist
SHELL_DIR=5D3793EF-AF61-4C93-887E-B483F4C8461B
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0

EXPECTED='{"groups":[{"count":2,"text":"Only a title"},{"count":2,"text":"Alpha two, Second in thread alpha"},{"count":1,"text":"Beta one, Only in thread beta"}]}'

# A copy of the fixture folder as a device's UserNotifications folder.
copy() {
  local dir=$TMP/$1/Library
  mkdir -p $dir
  cp -R $FIX/ $dir/UserNotifications
  print -r -- $dir/UserNotifications
}

# Sets KEY to VALUE (JSON) in the archived records of FILE that hold the
# record whose title is TITLE (every record when TITLE is empty), by adding a
# new object, so a value other records share is left alone.
set_key() {
  python3 -I -c '
import json, plistlib, sys
path, key, value, title = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]), sys.argv[4]
with open(path, "rb") as f:
    a = plistlib.load(f)
objs = a["$objects"]
def val(u): return objs[u.data] if isinstance(u, plistlib.UID) else u
done = 0
for o in objs:
    if isinstance(o, dict) and "NS.keys" in o:
        keys = [val(k) for k in o["NS.keys"]]
        if key not in keys or "AppNotificationTitle" not in keys:
            continue
        if title and val(o["NS.objects"][keys.index("AppNotificationTitle")]) != title:
            continue
        objs.append(value)
        o["NS.objects"][keys.index(key)] = plistlib.UID(len(objs) - 1)
        done += 1
if not done:
    sys.exit("no record to change")
with open(path, "wb") as f:
    plistlib.dump(a, f, fmt=plistlib.FMT_BINARY)
' "$@"
}

# CASE WANT_EXIT WANT_STDOUT [STDERR_PATTERN] -- COMMAND...: runs COMMAND and
# checks its exit code, its stdout exactly, and that stderr matches the
# pattern (when given).
check() {
  local name=$1 want=$2 stdout=$3 pattern=$4
  shift 5
  local code=0
  "$@" >$TMP/out 2>$TMP/err || code=$?
  local -a why
  (( code == want )) || why+="exit $code, wanted $want"
  [[ "$(<$TMP/out)" == "$stdout" ]] || why+="stdout is '$(<$TMP/out)', wanted '$stdout'"
  [[ -z $pattern ]] || grep -q -- "$pattern" $TMP/err || why+="stderr does not say '$pattern'"
  if (( $#why )); then
    print -r -- "FAIL $name: ${(j:; :)why}"
    sed 's/^/  stderr: /' $TMP/err
    failed=1
  else
    print -r -- "ok   $name"
  fi
}

# sim center with its functions loaded and the device stubbed: data_path
# answers DATA, the device folder that holds Library/UserNotifications, and any runner step, axe call or simctl call is
# recorded in calls, which a stored read must leave empty.
center() {
  local data=$1; shift
  (
    SIM_DRIVER_WORK=$TMP/work
    eval "$(sed '/^# ---- main/,$d' $SIM)"
    # In a function $0 is the function's name, so the TOOL sim set is wrong.
    TOOL=${SIM:h}
    UDID=fake
    resolve_device() { :; }
    data_path() { print -r -- $data; }
    notify() { print -r -- "notify $*" >>$TMP/calls; }
    start_step() { print -r -- "step $*" >>$TMP/calls; }
    axe() { print -r -- "axe $*" >>$TMP/calls; }
    xcrun() { print -r -- "xcrun $*" >>$TMP/calls; }
    cmd_center "$@"
  )
}

reads() { python3 -I $TOOL/pending.py --delivered "$@"; }

dir=$(copy plain)
check fixture 0 $EXPECTED '' -- reads $dir dev.sallvain.mylove

: >$TMP/calls
check sim-center-stored 0 $EXPECTED '' -- center ${dir:h:h} --stored
[[ ! -s $TMP/calls ]] || { print -r -- "FAIL sim-center-stored: it ran $(tr '\n' ';' <$TMP/calls)"; failed=1; }

# --host reads the runner's host app, which the fixture's Library.plist does
# not list: nothing delivered, said on stderr.
check host-not-listed 0 '{"groups":[]}' 'nothing is delivered' -- center ${dir:h:h} --stored --host

check stored-takes-nothing-else 2 '' 'center takes only --stored and --host' -- center ${dir:h:h} --stored extra

dir=$(copy empty)
cp $EMPTY $dir/$SHELL_DIR/DeliveredNotifications.plist
check nothing-delivered 0 '{"groups":[]}' '' -- reads $dir dev.sallvain.mylove

dir=$(copy missing)
rm $dir/$SHELL_DIR/DeliveredNotifications.plist
check file-missing 1 '' 'DeliveredNotifications.plist does not exist' -- reads $dir dev.sallvain.mylove

dir=$(copy schema)
set_key $dir/$SHELL_DIR/DeliveredNotifications.plist SchemaVersion 12 ''
check schema-changed 1 '' 'SchemaVersion is 12, not the measured 11' -- reads $dir dev.sallvain.mylove

dir=$(copy unlisted)
set_key $dir/$SHELL_DIR/DeliveredNotifications.plist UNNotificationNotificationCenterDestination false 'Beta one'
check not-in-center 0 '{"groups":[{"count":2,"text":"Only a title"},{"count":2,"text":"Alpha two, Second in thread alpha"}]}' \
  'is not listed in Notification Center' -- reads $dir dev.sallvain.mylove

# Options 19 are 27 without the list option (8): a banner that is not kept.
dir=$(copy banner-only)
set_key $dir/$SHELL_DIR/DeliveredNotifications.plist PresentationOptions 19 'Alpha two'
check banner-only 0 '{"groups":[{"count":2,"text":"Only a title"},{"count":1,"text":"Beta one, Only in thread beta"},{"count":1,"text":"Alpha one, First in thread alpha"}]}' \
  'is not listed in Notification Center' -- reads $dir dev.sallvain.mylove

dir=$(copy no-text)
set_key $dir/$SHELL_DIR/DeliveredNotifications.plist AppNotificationTitle '""' 'Only a title'
check no-title-no-body 0 '{"groups":[{"count":2,"text":"Alpha two, Second in thread alpha"},{"count":1,"text":"Loose one, No thread"},{"count":1,"text":"Beta one, Only in thread beta"}]}' \
  'has neither title nor body' -- reads $dir dev.sallvain.mylove

dir=$(copy no-date)
set_key $dir/$SHELL_DIR/DeliveredNotifications.plist AppNotificationCreationDate '"yesterday"' 'Beta one'
check date-not-a-date 1 '' 'AppNotificationCreationDate is str, not dict' -- reads $dir dev.sallvain.mylove

exit $failed
