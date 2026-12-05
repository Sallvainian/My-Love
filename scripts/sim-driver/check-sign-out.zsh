#!/bin/zsh
# The simulator proof that the shell's sign-out clears the phone: after a real
# sign-out no date reminder is scheduled, Notification Center holds none of the
# app's notifications, the icon has no badge and the device's push registration
# is gone from the server (trace items AUTH-15 and SHELL-25). Every test of
# that below this one replaces the iPhone plugins with stand-ins; this one runs
# the app itself and reads the simulator's own state.
#
#   zsh scripts/sim-driver/check-sign-out.zsh [--device UDID] \
#       [--only signout|unreachable|switch]
#
# Needs: the local stack (supabase start), a booted plain iPhone simulator
# (--device, else the only booted one), axe (sim center and the Home press
# before sim badge go through it), the internet
# (the simulator gets its push token from Apple at sign-in), and everything
# `sim build` and `sim signin` need. No Apple key: the push it sends goes
# through `simctl push`, so it runs without fnox exec.
#
# What it does first, for every run: starts hold-proxy.mjs on a free port (a
# forwarder in front of the local stack, here only so that stopping it makes
# the server unreachable), builds the shell from the working tree against the
# proxy, seeds one date of each kind for Casey (sim dates kinds) and deletes
# the fixture accounts' push registrations.
#
# Every case starts from the same arrangement, read with the same commands the
# steps use afterwards, so an "empty" answer follows a "present" one from the
# same reader: Casey signed in, exactly one push registration for Casey on the
# server, reminders in `sim pending`, a pushed notification in Notification
# Center and a badge in `sim badge` (the push carries badge 3), read after the
# app was brought back to the front. Notification Center is read from the
# simulator's stored data (`sim center --stored`), except once per run: the
# first arrangement that shows the notification there also reads Notification
# Center on screen (`sim center`), the proof of what a person sees, and the two
# must give the same groups, else the steps that read it fail. A thing that could not be shown present fails the
# steps that depend on it, naming why, and the other steps still run.
#
# The cases and their steps (--only runs one case after that setup):
#   signout      sim signout, then
#                  signout: reminders            sim pending lists none
#                  signout: notification center  sim center has no group
#                  signout: badge                sim badge says none
#                  signout: registration         the server holds no push row
#                                                for a fixture account
#                  signout: dates                Casey signs in again: a seeded
#                                                date is on screen and the
#                                                server still holds the rows
#   unreachable  the proxy stopped, so the app reaches no server; sim signout
#                  unreachable: reminders, notification center, badge
#                                                as above
#                  unreachable: server unreachable
#                                                Casey's push row is still on
#                                                the server, which is how the
#                                                run shows the sign-out reached
#                                                none; the line says the
#                                                registration could not be
#                                                removed. A row that is gone
#                                                fails the step: the server was
#                                                reached, so the case proved
#                                                nothing.
#                then the proxy is started again on the same port, and
#                  unreachable: unregistered from Apple
#                                                Casey signs in again while the
#                                                row that sign-out left is still
#                                                on the server. The server keeps
#                                                one row for each device token,
#                                                so 2 rows for Casey mean the
#                                                device registered under a new
#                                                token: the sign-out had
#                                                unregistered it from Apple. 1
#                                                row at the limit fails the
#                                                step. Casey is then signed out
#                                                again, online, which leaves
#                                                one row.
#   switch       Casey's sign-in is ended on the local server (a password
#                sign-in there, then logout?scope=global), and the app is made
#                to meet that: Photos, a photo of Casey's, Delete photo, Delete.
#                The delete asks the auth server who is signed in, the server
#                says nobody, and the app shows the login form without sending
#                the delete. Then Harper signs in (sim signin other).
#                  switch: notification center, badge
#                                                as above
#
# A failed step is named on stderr and the steps after it still run; the last
# line lists every failed step. Exits 0 when all 12 steps passed, 1 when a step
# failed or the setup could not be made, 2 for a bad argument. Prints no push
# token, password or session token.
#
# What a run leaves behind: the proxy is stopped at the end, so the shell is
# left signed in as Harper and pointing at an address nothing answers (run
# sim build again before using it for anything else); `sim dates kinds`
# replaced the Casey pair's provisioned dates (sim dates clear, then
# sim provision, brings them back); and the switch case ended every sign-in of
# Casey's on the local stack, whatever device or test made it.

emulate zsh
setopt pipefail

TOOL=${0:A:h}
SIM=$TOOL/sim
REPO=$(git -C $TOOL rev-parse --show-toplevel)
BUNDLE=dev.sallvain.mylove
CASES=(signout unreachable switch)
CASEY_EMAIL=simdriver@test.example.com
HARPER_EMAIL=simdriver-other@test.example.com
# Seeded by `sim dates kinds` (dates.ts) and `sim provision` (provision.ts).
EVENT='Lake weekend'
ANNIVERSARY='First dance'
TILE='Seeded photo 1'

usage() {
  print -u2 -- "usage: zsh scripts/sim-driver/check-sign-out.zsh [--device UDID] [--only ${(j:|:)CASES}]"
  exit 2
}

# --only must be a case's name exactly: (Ie) compares the string, where (I)
# alone would take it as a pattern and let "s*" through to run no case at all.
device= only=
while (( $# )); do
  case $1 in
    --device) device=${2:-}; [[ -n $device ]] || usage; shift 2 ;;
    --only) only=${2:-}; (( ${CASES[(Ie)$only]} )) || usage; shift 2 ;;
    *) usage ;;
  esac
done

# ---- reporting -------------------------------------------------------------------

TMP=$(mktemp -d)
PROXY_PID=
CASE=setup
HOLD=$TMP/hold
PROXY_LOG=$TMP/proxy.log
STEP_LOG=$TMP/step.log
FAILED=()

cleanup() {
  # The runner kept between steps goes too, so it is not left holding the
  # simulator for another checkout's driver.
  [[ -n ${SIM_DEVICE:-} ]] && $SIM runner stop >/dev/null 2>&1
  if [[ -n $PROXY_PID ]]; then
    kill $PROXY_PID 2>/dev/null
    print -- "check-sign-out: stopped the proxy"
  fi
  rm -rf $TMP
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Progress that is not a step: the setup and each case's arrangement.
say() { print -r -- "     $CASE: $*"; }

# Ends the run: the setup could not be made, so no step can run.
stop() {
  print -u2 -r -- "check-sign-out: cannot start: $*"
  [[ -s $STEP_LOG ]] && tail -n 20 $STEP_LOG | sed 's/^/  | /' >&2
  exit 1
}

# Runs one sim command with its progress in $STEP_LOG and its result on stdout.
sim() { $SIM "$@" 2>$STEP_LOG; }
# Why a failed sim command failed, as one line. A runner step or a build
# stage ends in the driver's own "sim: ... failed (full log: ...)" line, which
# says nothing, and the log it names is emptied by the next step: the cause is
# what the driver printed just before that line (the failed assertion, or the
# log's tail), so those lines are given, the last five of them, joined. Any
# other failure's last line is its reason.
why() {
  [[ -s $STEP_LOG ]] || return 0
  local -a lines=("${(@f)"$(<$STEP_LOG)"}") cause
  local i
  if [[ $lines[-1] == sim:*'(full log: '* ]]; then
    for (( i = $#lines - 1; i >= 1; i-- )); do
      [[ $lines[i] == 'sim: '* ]] && break
      cause=($lines[i] $cause)
    done
  fi
  if (( $#cause > 5 )); then cause=($cause[-5,-1]); fi
  if (( $#cause )); then print -r -- ${(j: | :)cause}; else print -r -- $lines[-1]; fi
}

# Records a failed step and carries on.
fail_step() {
  FAILED+=$1
  print -u2 -r -- "check-sign-out: FAILED $1: $2"
}

# One step: step NAME COMMAND... The command leaves what it saw in SEEN.
SEEN= NOTE=
step() {
  local name="$CASE: $1"; shift
  SEEN=
  if "$@"; then
    print -r -- "ok   $name: $SEEN${NOTE:+ ($NOTE)}"
  else
    fail_step $name ${SEEN:-no reason given}
  fi
}

# Lists every step named as failed because the case's arrangement failed.
cannot() {
  local reason=$1 name; shift
  for name in "$@"; do fail_step "$CASE: $name" "could not run: $reason"; done
}

# ---- device and stack ------------------------------------------------------------

if [[ -z $device ]]; then
  booted=(${(f)"$(xcrun simctl list devices booted -j | node -e '
    for (const d of Object.values(JSON.parse(require("fs").readFileSync(0, "utf8")).devices).flat())
      if (d.state === "Booted") console.log(d.udid);')"})
  (( $#booted == 1 )) || { print -u2 -- "check-sign-out: ${#booted} simulators are booted: pass --device UDID"; exit 2; }
  device=$booted[1]
fi
export SIM_DEVICE=$device

STACK_URL=$(sed -n 's/^VITE_SUPABASE_URL=//p' $REPO/.env.test)
[[ $STACK_URL == http://127.0.0.1:* || $STACK_URL == http://localhost:* ]] ||
  { print -u2 -- "check-sign-out: refusing $STACK_URL: the local stack only"; exit 2; }
SECRET=$( (cd $REPO && supabase status -o env 2>/dev/null) | sed -n 's/^SECRET_KEY="\(.*\)"$/\1/p')
[[ -n $SECRET ]] ||
  stop "supabase status gave no SECRET_KEY: run supabase start, or put .mise.toml's supabase CLI first on PATH (another version prints nothing here; sim build names both versions)"

# A read or write on the local stack with the secret key (never through the proxy).
#   stack GET|POST|DELETE PATH [JSON]
stack() {
  local -a body
  [[ -n ${3:-} ]] && body=(-H 'content-type: application/json' -d $3)
  curl -sf -m 15 -X $1 "$STACK_URL/rest/v1/$2" -H "apikey: $SECRET" -H "authorization: Bearer $SECRET" $body
}

# Waits up to SECONDS_MAX for COMMAND... to succeed.
wait_for() {
  local limit=$1; shift
  local deadline=$(( SECONDS + limit ))
  until "$@"; do
    (( SECONDS < deadline )) || return 1
    sleep 0.2
  done
}

# How many items the JSON on stdin holds: an array's length, or its "groups" array's.
count() {
  node -e '
    const doc = JSON.parse(require("fs").readFileSync(0, "utf8"));
    console.log((Array.isArray(doc) ? doc : doc.groups).length);' 2>/dev/null
}
# "1 THING" or "N THINGs".
many() { (( $1 == 1 )) && print -r -- "1 $2" || print -r -- "$1 ${2}s"; }
# Up to three of those items' texts (a reminder's title, a group's text).
texts() {
  node -e '
    const doc = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const all = (Array.isArray(doc) ? doc : doc.groups).map((x) => x.title ?? x.text);
    console.log(all.slice(0, 3).join("; ") + (all.length > 3 ? "; and " + (all.length - 3) + " more" : ""));'
}

# ---- the proxy -------------------------------------------------------------------

start_proxy() {
  node $TOOL/hold-proxy.mjs --port $port --hold-file $HOLD --target $STACK_URL >$PROXY_LOG 2>&1 &
  PROXY_PID=$!
  wait_for 10 grep -q '^listening' $PROXY_LOG
}
proxy_answers() { curl -s -m 3 -o /dev/null $SIM_SUPABASE_URL/auth/v1/health; }
# The app's server is unreachable from here on: nothing listens at its address.
stop_proxy() {
  kill $PROXY_PID 2>/dev/null
  wait $PROXY_PID 2>/dev/null
  PROXY_PID=
  wait_for 10 eval '! proxy_answers'
}

# ---- the readers -----------------------------------------------------------------

# Each look_* reads one thing with the driver's own command and leaves what it
# read in SEEN (and a count in N, or the badge in BADGE). It fails only when
# the read itself failed. The same readers show a thing present before a
# sign-out and gone after it.
N=0 BADGE=

look_pending() {
  local out
  out=$(sim pending) && N=$(print -r -- $out | count) ||
    { SEEN="sim pending failed: $(why)"; return 1; }
  SEEN="sim pending lists $(many $N reminder)"
  (( N )) && SEEN+=" ($(print -r -- $out | texts))"
  return 0
}
some_pending() { look_pending && (( N > 0 )); }
no_pending() { look_pending && (( N == 0 )); }

# Reads the stored data (sim center --stored), which needs no runner step and
# moves nothing on screen; CENTER keeps what it printed.
CENTER=
look_center() {
  local out
  out=$(sim center --stored) && N=$(print -r -- $out | count) ||
    { SEEN="sim center --stored failed: $(why)"; return 1; }
  CENTER=$out
  SEEN="sim center --stored shows $(many $N group) for the app"
  (( N )) && SEEN+=" ($(print -r -- $out | texts))"
  return 0
}

# The run's one read of Notification Center on screen: it must show the same
# groups (texts and counts, in order) as the stored read in CENTER.
SCREEN_READ=
screen_agrees() {
  local out
  SCREEN_READ=1
  out=$(sim center) || { SEEN="sim center (on screen) failed: $(why)"; return 1; }
  if ! node -e '
    const [a, b] = process.argv.slice(1).map((s) => JSON.parse(s).groups);
    process.exit(JSON.stringify(a) === JSON.stringify(b) ? 0 : 1);' "$CENTER" "$out" 2>/dev/null; then
    SEEN="on screen sim center printed $out, but the stored data gave $CENTER"
    return 1
  fi
  SEEN="sim center on screen shows the same $(many $N group)"
}
some_groups() { look_center && (( N > 0 )); }
no_groups() { look_center && (( N == 0 )); }

# The badge is the Home Screen icon's, and an icon that is not on screen has
# no value: with the shell in front `sim badge` reads nothing and exits 5, so
# Home is pressed first.
look_badge() {
  local out
  sim background >/dev/null || { SEEN="sim background failed: $(why)"; return 1; }
  out=$(sim badge) || { SEEN="sim badge failed: $(why)"; return 1; }
  BADGE=$(print -r -- $out | sed -n 's/^badge: //p' | tail -n 1)
  [[ -n $BADGE ]] || { SEEN="sim badge printed no badge line"; return 1; }
  SEEN="sim badge says $BADGE"
}
some_badge() { look_badge && [[ $BADGE != none ]]; }
no_badge() { look_badge && [[ $BADGE == none ]]; }

# Push registrations the local server holds for the accounts whose ids are
# given, comma-separated. Only user_id is read: never a token.
look_rows() {
  local out
  out=$(stack GET "push_devices?select=user_id&user_id=in.($1)") && N=$(print -r -- $out | count) ||
    { SEEN="reading push_devices on the local stack failed"; return 1; }
  SEEN="the local server holds $(many $N 'push row') for $2"
}
casey_rows() { look_rows $CASEY Casey && (( N == $1 )); }
no_fixture_rows() { look_rows $FIXTURES 'the fixture accounts' && (( N == 0 )); }
clear_rows() { stack DELETE "push_devices?user_id=in.($FIXTURES)" >/dev/null; }

# What the shell shows: form (the login form), welcome (the splash that covers
# the dock after a restart), app (signed in: the Settings button shows) or
# other (still loading).
screen() {
  local out
  out=$(sim dump) || return 1
  print -r -- $out | node -e '
    const els = JSON.parse(require("fs").readFileSync(0, "utf8")).elements;
    const has = (type, label) => els.some((e) => e.type === type && (label === undefined || e.label === label));
    console.log(has("secureTextField") ? "form"
      : has("text", "Welcome to Your App") ? "welcome"
      : has("button", "Settings") ? "app" : "other");'
}
login_form() { [[ $(screen) == form ]]; }
# True when an element with exactly LABEL is on the page.
on_screen() {
  local out
  out=$(sim dump) || return 1
  print -r -- $out | node -e '
    const els = JSON.parse(require("fs").readFileSync(0, "utf8")).elements;
    process.exit(els.some((e) => e.label === process.argv[1]) ? 0 : 1);' $1
}

# Waits until the shell shows the login form or the app, past the welcome
# splash; leaves which in SCREEN. Each look is a runner step of some seconds.
SCREEN= WHY=
settle() {
  local deadline=$(( SECONDS + 60 ))
  while :; do
    SCREEN=$(screen) || { WHY="sim dump failed: $(why)"; return 1; }
    case $SCREEN in
      form|app) return 0 ;;
      welcome) sim press Continue >/dev/null ;;
    esac
    (( SECONDS < deadline )) ||
      { WHY="the shell showed neither the login form nor the app in 60 s"; return 1; }
  done
}

# ---- the arrangement -------------------------------------------------------------

# What a case starts from. HAVE[thing] is set for each thing its reader showed
# present, LACK[thing] says why for one it did not, BEFORE[thing] is what the
# reader saw. Fails, with WHY, only when nothing could be arranged at all.
typeset -A HAVE LACK BEFORE
arrange() {
  local out code pushed=
  HAVE=() LACK=() BEFORE=() WHY=
  proxy_answers || { WHY="the proxy at $SIM_SUPABASE_URL does not answer"; return 1; }
  settle || return 1
  if [[ $SCREEN == form ]]; then
    # One registration only: a row an earlier sign-in left would be counted too.
    clear_rows || { WHY="deleting the fixture accounts' push registrations failed"; return 1; }
    sim signin >/dev/null || { WHY="sim signin failed: $(why)"; return 1; }
  fi
  # The sign-in registers the device and plans the reminders; both take a moment.
  wait_for 40 casey_rows 1
  if ! wait_for 40 some_pending; then
    # iOS at times writes a fresh install's first schedule only at the app's next launch.
    say "no reminder is listed yet: restarting the shell once"
    xcrun simctl terminate $device $BUNDLE >/dev/null 2>&1
    sim launch >/dev/null && settle
    wait_for 40 some_pending
  fi

  # Settings in front, so the push shows its banner, stays in Notification
  # Center and sets the badge; then the app back in front, which must clear
  # neither.
  code=0
  out=$(sim banner $TMP/push.json) || code=$?
  (( code == 0 )) && [[ $out == *banner:* ]] && pushed=1
  if [[ -z $pushed ]]; then
    LACK[center]="sim banner showed no banner for the push: $(why)"
    LACK[badge]=$LACK[center]
  fi
  sim launch >/dev/null || { WHY="sim launch failed: $(why)"; return 1; }

  if [[ -n $pushed ]]; then
    if wait_for 100 some_groups; then
      HAVE[center]=1 BEFORE[center]=$SEEN
      if [[ -z $SCREEN_READ ]]; then
        local stored=$SEEN
        if screen_agrees; then BEFORE[center]="$stored; $SEEN"
        else HAVE[center]= LACK[center]="the stored read does not match the screen: $SEEN"; fi
      fi
    else LACK[center]="before the sign-out $SEEN, so nothing was there to remove"; fi
    if wait_for 30 some_badge; then HAVE[badge]=1 BEFORE[badge]=$SEEN
    else LACK[badge]="before the sign-out $SEEN, so no badge was there to clear"; fi
  fi
  if some_pending; then HAVE[pending]=1 BEFORE[pending]=$SEEN
  else LACK[pending]="before the sign-out $SEEN, so no reminder was there to cancel"; fi
  if casey_rows 1; then HAVE[row]=1 BEFORE[row]=$SEEN
  else LACK[row]="before the sign-out $SEEN, not 1"; fi
  local -a shown
  local thing
  for thing in pending center badge row; do [[ -n ${BEFORE[$thing]:-} ]] && shown+=$BEFORE[$thing]; done
  say "before the sign-out: ${${(j:; :)shown}:-nothing was shown present}"
  return 0
}

# A step that needs THING shown present by the arrangement:
#   after THING NAME COMMAND...
after() {
  local thing=$1 name=$2; shift 2
  if [[ -z ${HAVE[$thing]:-} ]]; then
    fail_step "$CASE: $name" "could not run: ${LACK[$thing]:-the arrangement did not show it present}"
    return
  fi
  NOTE="before: $BEFORE[$thing]"
  step $name "$@"
  NOTE=
}

# ---- the steps -------------------------------------------------------------------

# After a sign-out. Each reads until the thing is gone, up to its limit (a
# sim center read takes most of a minute), and SEEN holds the last read.
no_reminders() { wait_for 30 no_pending; }
no_notifications() { wait_for 100 no_groups; }
no_badge_left() { wait_for 45 no_badge; }
no_registration() { wait_for 15 no_fixture_rows; }

# Casey signs in again: the dates come back from the server.
dates_back() {
  local events anniversaries
  # So the next case starts with exactly this sign-in's registration.
  clear_rows || { SEEN="deleting the fixture accounts' push registrations failed"; return 1; }
  sim signin >/dev/null || { SEEN="sim signin failed: $(why)"; return 1; }
  wait_for 40 on_screen $EVENT ||
    { SEEN="\"$EVENT\" is not on screen after Casey signed in again"; return 1; }
  events=$(stack GET "events?select=id&user_id=eq.$CASEY&label=eq.${EVENT// /%20}" | count) &&
    anniversaries=$(stack GET "anniversaries?select=id&user_id=eq.$CASEY&label=eq.${ANNIVERSARY// /%20}" | count) ||
    { SEEN="reading the seeded dates on the local stack failed"; return 1; }
  [[ $events == 1 && $anniversaries == 1 ]] ||
    { SEEN="the local server holds $events \"$EVENT\" events and $anniversaries \"$ANNIVERSARY\" anniversaries, not 1 of each"; return 1; }
  SEEN="\"$EVENT\" is on screen after Casey signed in again, and the server still holds it and \"$ANNIVERSARY\""
}

# The row still there is the sign that the sign-out ran with no server.
row_stayed() {
  look_rows $CASEY Casey || return 1
  if (( N == 1 )); then
    SEEN="the registration could not be removed: Casey's push row is still on the local server"
  else
    SEEN="Casey has $(many $N 'push row') on the local server, not the 1 from before: the sign-out reached the server, so this case shows nothing about an unreachable one"
    return 1
  fi
}

# After the unreachable sign-out, with the proxy back: Casey signs in again
# while the row that sign-out could not remove is still on the server. The
# server keeps one row for each device token and moves a token's row to
# whoever registers it, so a sign-in on a device that kept its token leaves 1
# row, and 2 rows mean the device registered under a new token: the sign-out
# had unregistered it from Apple. Only user_id is read, never a token.
# Apple does not promise a new token after an unregister. The token was new in
# 3 of 3 runs on the iPhone 18 Pro Max simulator (iOS 27.2, 2026-12-04) and
# kept in 3 of 3 with the unregister taken out, but another runtime could hand
# the old one back to an app that did unregister, so the failure names both.
new_registration() {
  casey_rows 1 ||
    { SEEN="$SEEN after the sign-out, not the 1 row a new registration is told from"; return 1; }
  sim signin >/dev/null || { SEEN="sim signin failed: $(why)"; return 1; }
  if wait_for 40 casey_rows 2; then
    SEEN="$SEEN after Casey signed in again: the device registered under a new token, so the sign-out had unregistered it from Apple"
  else
    SEEN="$SEEN after Casey signed in again, not 2: the device did not register under a new token, so either the sign-out had not unregistered it from Apple, or it had and this simulator runtime gave the device its old token back (Apple does not promise a new one after an unregister; it was new in 3 of 3 runs on iOS 27.2, 2026-12-04)"
    return 1
  fi
}

# Ends every sign-in of Casey's on the local server, the shell's included: a
# password sign-in there, then a log-out of all devices with its token. The
# password is read inside the process and the token never leaves it.
end_sign_in() {
  STACK_URL=$STACK_URL STACK_KEY=$SECRET node --input-type=module -e '
    const { TEST_USER_PASSWORD } = await import(process.argv[1]);
    const url = process.env.STACK_URL, key = process.env.STACK_KEY, email = process.argv[2];
    const post = (path, token, body) => fetch(`${url}/auth/v1/${path}`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body ?? {}),
    });
    const signIn = await post("token?grant_type=password", null, { email, password: TEST_USER_PASSWORD });
    if (!signIn.ok) { console.log(`the password sign-in answered ${signIn.status}`); process.exit(1); }
    const { access_token: token } = await signIn.json();
    const out = await post("logout?scope=global", token);
    if (!out.ok) { console.log(`logout?scope=global answered ${out.status}`); process.exit(1); }
  ' $REPO/tests/support/test-credentials.ts $CASEY_EMAIL
}

casey_photos() { stack GET "photos?select=id&user_id=eq.$CASEY" | count; }

# Makes the app ask the auth server who is signed in, which is how it learns
# its sign-in was ended: a photo delete asks first, and touches neither the
# badge nor Notification Center itself (opening Love Notes asks too, but
# clears the badge on its own). The app shows the login form and the photo is
# still on the server.
meet_ended_sign_in() {
  local label before now
  before=$(casey_photos) || { WHY="reading Casey's photos on the local stack failed"; return 1; }
  for label in Photos $TILE 'Delete photo' Delete; do
    sim press $label >/dev/null || { WHY="sim press $label failed: $(why)"; return 1; }
  done
  wait_for 40 login_form ||
    { WHY="the app did not meet the ended sign-in: no login form after the photo delete"; return 1; }
  now=$(casey_photos) || { WHY="reading Casey's photos on the local stack failed"; return 1; }
  [[ $now == $before ]] ||
    { WHY="Casey has $now photos on the server, not the $before from before: the delete was sent, so the sign-in was not ended"; return 1; }
}

# ---- setup -----------------------------------------------------------------------

xcrun simctl list devices | grep "$device) (Booted)" >/dev/null ||
  stop "simulator $device is not booted (xcrun simctl boot $device)"

port=$(node -e 'const s = require("net").createServer(); s.listen(0, "127.0.0.1", () => { console.log(s.address().port); s.close(); });')
export SIM_SUPABASE_URL=http://127.0.0.1:$port
start_proxy || { cp $PROXY_LOG $STEP_LOG; stop "the proxy did not start"; }
say "the proxy forwards 127.0.0.1:$port to $STACK_URL"

sim build >/dev/null || stop "sim build"
say "the shell is built from the working tree against the proxy and installed"

sim dates kinds >/dev/null || stop "sim dates kinds"
users=$(stack GET "users?select=id,email,partner_id&email=like.simdriver*") || stop "reading the fixture accounts"
id_of() { print -r -- $users | node -e '
  const u = JSON.parse(require("fs").readFileSync(0, "utf8")).find((x) => x.email === process.argv[1]);
  if (!u || !u.partner_id) process.exit(1);
  console.log(process.argv[2] === "partner" ? u.partner_id : u.id);' $1 ${2:-}; }
CASEY=$(id_of $CASEY_EMAIL) && JESSIE=$(id_of $CASEY_EMAIL partner) &&
  HARPER=$(id_of $HARPER_EMAIL) && MORGAN=$(id_of $HARPER_EMAIL partner) ||
  stop "the fixture couples are not on the local stack, linked: run sim provision"
FIXTURES=$CASEY,$JESSIE,$HARPER,$MORGAN
clear_rows || stop "deleting the fixture accounts' push registrations"
say "Casey has one date of each kind and no fixture account has a push registration"

# A push that leaves a notification and a badge. It goes through simctl push,
# which needs no key; the app in front is told nothing by it (no kind).
print -r -- '{"aps":{"alert":{"title":"Sign-out check","body":"A sign-out removes this notification"},"badge":3}}' >$TMP/push.json

wants() { [[ -z $only || $only == $1 ]]; }

# ---- the cases -------------------------------------------------------------------

if wants signout; then
  CASE=signout
  names=(reminders 'notification center' badge registration dates)
  if ! arrange; then
    cannot "$WHY" $names
  elif ! sim signout >/dev/null; then
    cannot "sim signout failed: $(why)" $names
  else
    say "signed out through Settings; the login form shows"
    after pending reminders no_reminders
    after center 'notification center' no_notifications
    after badge badge no_badge_left
    after row registration no_registration
    step dates dates_back
  fi
fi

if wants unreachable; then
  CASE=unreachable
  names=(reminders 'notification center' badge 'server unreachable' 'unregistered from Apple')
  if ! arrange; then
    cannot "$WHY" $names
  else
    signed_out= back=
    if ! stop_proxy; then
      cannot "the proxy would not stop, so the server stayed reachable" $names
    elif ! sim signout >/dev/null; then
      cannot "sim signout failed: $(why)" $names
    else
      signed_out=1
      say "signed out through Settings with nothing answering at $SIM_SUPABASE_URL; the login form shows"
      after pending reminders no_reminders
      after center 'notification center' no_notifications
      after badge badge no_badge_left
      after row 'server unreachable' row_stayed
    fi
    # On the same port: the installed shell knows no other address.
    if [[ -z $PROXY_PID ]]; then
      start_proxy && back=1 && say "the proxy is back on 127.0.0.1:$port" ||
        print -u2 -r -- "check-sign-out: the proxy did not start again on 127.0.0.1:$port"
    fi
    if [[ -n $signed_out ]]; then
      if [[ -z $back ]]; then
        cannot "the proxy did not start again, so Casey cannot sign in" 'unregistered from Apple'
      else
        after row 'unregistered from Apple' new_registration
      fi
      # Casey is left with exactly one row for the next case. Two rows: signed
      # out again, online this time, which removes the row of the sign-in just
      # made, and the next arrangement starts from the login form as it would
      # have. One row (the step failed: the device kept its token) is left as
      # it is, with Casey signed in, which the next arrangement accepts.
      if casey_rows 2; then
        sim signout >/dev/null && wait_for 15 casey_rows 1 ||
          say "Casey was not left with one push row after signing out again ($SEEN): the next case's arrangement may not hold"
      fi
    fi
  fi
fi

if wants switch; then
  CASE=switch
  names=('notification center' badge)
  if ! arrange; then
    cannot "$WHY" $names
  elif ! out=$(end_sign_in); then
    cannot "ending Casey's sign-in on the local server failed: ${out:-no answer}" $names
  elif ! meet_ended_sign_in; then
    cannot "$WHY" $names
  elif ! sim signin other >/dev/null; then
    cannot "sim signin other failed: $(why)" $names
  else
    say "Casey's sign-in was ended on the server, the app met it at a photo delete and showed the login form, and Harper signed in"
    after center 'notification center' no_notifications
    after badge badge no_badge_left
  fi
fi

# ---- the end ---------------------------------------------------------------------

CASE=done
# The proxy first: with it gone the shell can register nothing more.
if [[ -n $PROXY_PID ]]; then
  kill $PROXY_PID 2>/dev/null
  PROXY_PID=
  print -- "check-sign-out: stopped the proxy"
fi
clear_rows || print -u2 -r -- "check-sign-out: could not delete the fixture accounts' push registrations at the end"
if (( $#FAILED )); then
  print -u2 -r -- "check-sign-out: ${#FAILED} step(s) FAILED${only:+ (only $only)}: ${(j:; :)FAILED}"
  exit 1
fi
print -r -- "check-sign-out: every step passed${only:+ (only $only)}"
