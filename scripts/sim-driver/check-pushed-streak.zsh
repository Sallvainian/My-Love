#!/bin/zsh
# The simulator proof of story 16.5: a real "You both answered" push, sent
# through Apple's sandbox push service, reaches the shell's dock fire before the
# server's streak read answers, only for the signed-in account, and log-out
# empties what it left.
#
#   fnox exec -- zsh scripts/sim-driver/check-pushed-streak.zsh \
#       [--device UDID] [--shots DIR] [--only CASE]
#
# Needs: the signing key in the environment (fnox exec --), the internet, the
# local stack (supabase start), a booted plain iPhone simulator (--device, else
# the only booted one), and everything `sim build` and `sim signin` need.
#
# What it does first, for every run: starts hold-proxy.mjs on a free port (a
# forwarder in front of the local stack that can hold the couple's streak
# read), builds the shell with the readout against the proxy, deletes the
# fixture accounts' push registrations so exactly one is left after the
# sign-in, signs Casey in, reads the server's streak for Casey with the stack's
# secret key and stops unless today is not done there: the hand-made push says
# today is done, so an orange dock fire can only come from the push. The fire
# it expects once the read is let through is the server's own (blue or plain).
#
# The cases (--only runs one after that setup):
#   closed-icon        the shell closed; push; streak.json holds the pushed
#                      streak; the app is opened by its icon: the readout says
#                      "dock flame orange" while the proxy still holds a streak
#                      read; streak.json is gone; the read is let through and
#                      the fire is the server's. Saves pushed-closed-icon.png.
#   closed-banner      the same, opened by a tap on the banner.
#                      pushed-closed-banner.png.
#   background-icon    the shell behind Settings; push; opened by its icon.
#                      pushed-background-icon.png.
#   background-banner  the same, opened by a tap on the banner.
#                      pushed-background-banner.png.
#   other-account      a push for Harper while Casey is signed in: the banner
#                      shows, no streak.json is written, the fire is unchanged.
#   logout             a push for Casey with the shell in front leaves
#                      streak.json; after sim signout neither account nor
#                      streak.json is left (the first look). Then a push for
#                      Casey to the signed-out shell (the token kept from before
#                      the log-out): when its banner comes, nothing may be
#                      written; when it does not (the usual case: a log-out
#                      unregisters the shell from Apple), the line starts with
#                      "--" and says the run shows nothing about a signed-out
#                      shell, which scripts/pushed-streak/test.zsh proves. Then Harper
#                      signs in: account names Harper, there is no streak.json
#                      and the fire is the server's for Harper (the second look).
#
# The two closed cases push within a second or two of closing the shell, and
# close it only once it has run undisturbed for a minute: about 18 s after an
# app's process ends, the simulator's push service tells Apple to hold its
# pushes until the app next runs (Apple still answers 200, and the push arrives
# the moment the app is opened, too late to prove anything). Whether a real
# phone does the same is UNVERIFIED.
#
# Exits 0 when every case passes, 1 naming the case and step that failed, 2 for
# a bad argument or a missing variable. Prints no push token and no key. The
# proxy is stopped at the end, so the shell is left pointing at an address
# nothing answers: run sim build again before using it for anything else.

emulate zsh
setopt pipefail

TOOL=${0:A:h}
SIM=$TOOL/sim
REPO=$(git -C $TOOL rev-parse --show-toplevel)
BUNDLE=dev.sallvain.mylove
GROUP=group.dev.sallvain.mylove
CASES=(closed-icon closed-banner background-icon background-banner other-account logout)

usage() {
  print -u2 -- "usage: fnox exec -- zsh scripts/sim-driver/check-pushed-streak.zsh [--device UDID] [--shots DIR] [--only ${(j:|:)CASES}]"
  exit 2
}

# --only must be a case's name exactly: (Ie) compares the string, where (I)
# alone would take it as a pattern and let "c*" through to run no case at all.
device= shots= only=
while (( $# )); do
  case $1 in
    --device) device=${2:-}; [[ -n $device ]] || usage; shift 2 ;;
    --shots) shots=${2:-}; [[ -n $shots ]] || usage; shift 2 ;;
    --only) only=${2:-}; (( ${CASES[(Ie)$only]} )) || usage; shift 2 ;;
    *) usage ;;
  esac
done

missing=()
for v in APNS_KEY_P8 APNS_KEY_ID APNS_TEAM_ID; do [[ -n ${(P)v:-} ]] || missing+=$v; done
if (( $#missing )); then
  print -u2 -- "check-pushed-streak: ${(j:, :)missing} not set: run it as fnox exec -- zsh scripts/sim-driver/check-pushed-streak.zsh"
  exit 2
fi

# ---- reporting -------------------------------------------------------------------

TMP=$(mktemp -d)
PROXY_PID=
WATCH_PID=
CASE=setup
HOLD=$TMP/hold
PROXY_LOG=$TMP/proxy.log
STEP_LOG=$TMP/step.log

cleanup() {
  [[ -n $WATCH_PID ]] && kill $WATCH_PID 2>/dev/null
  # The runner kept between steps goes too, so it is not left holding the
  # simulator for another checkout's driver.
  [[ -n ${SIM_DEVICE:-} ]] && $SIM runner stop >/dev/null 2>&1
  if [[ -n $PROXY_PID ]]; then
    kill $PROXY_PID 2>/dev/null
    print -- "check-pushed-streak: stopped the proxy"
  fi
  rm -rf $TMP
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

ok() { print -r -- "ok   $CASE: $*"; }
# Ends the run naming the case and the step; a step's own output follows when it left any.
failed() {
  print -u2 -r -- "check-pushed-streak: FAILED at $CASE: $*"
  [[ -s $STEP_LOG ]] && tail -n 20 $STEP_LOG | sed 's/^/  | /' >&2
  exit 1
}

# Runs one sim command with its progress in $STEP_LOG and its result on stdout.
sim() { $SIM "$@" 2>$STEP_LOG; }

# ---- device and stack ------------------------------------------------------------

if [[ -z $device ]]; then
  booted=(${(f)"$(xcrun simctl list devices booted -j | node -e '
    for (const d of Object.values(JSON.parse(require("fs").readFileSync(0, "utf8")).devices).flat())
      if (d.state === "Booted") console.log(d.udid);')"})
  (( $#booted == 1 )) || { print -u2 -- "check-pushed-streak: ${#booted} simulators are booted: pass --device UDID"; exit 2; }
  device=$booted[1]
fi
export SIM_DEVICE=$device

STACK_URL=$(sed -n 's/^VITE_SUPABASE_URL=//p' $REPO/.env.test)
[[ $STACK_URL == http://127.0.0.1:* || $STACK_URL == http://localhost:* ]] ||
  { print -u2 -- "check-pushed-streak: refusing $STACK_URL: the local stack only"; exit 2; }
SECRET=$( (cd $REPO && supabase status -o env 2>/dev/null) | sed -n 's/^SECRET_KEY="\(.*\)"$/\1/p')
[[ -n $SECRET ]] ||
  failed "supabase status gave no SECRET_KEY: run supabase start, or put .mise.toml's supabase CLI first on PATH (another version prints nothing here; sim build names both versions)"

# A read or write on the local stack with the secret key (never through the proxy).
#   stack GET|POST|DELETE PATH [JSON]
stack() {
  local -a body
  [[ -n ${3:-} ]] && body=(-H 'content-type: application/json' -d $3)
  curl -sf -m 15 -X $1 "$STACK_URL/rest/v1/$2" -H "apikey: $SECRET" -H "authorization: Bearer $SECRET" $body
}

# ---- the shared folder -----------------------------------------------------------

FOLDER=
find_folder() {
  local group
  group=$(xcrun simctl get_app_container $device $BUNDLE $GROUP 2>/dev/null) ||
    failed "the shell has no $GROUP container: the build lacks the App Group"
  FOLDER=$group/PushedStreak
}
has_streak() { [[ -f $FOLDER/streak.json ]]; }
has_account() { [[ -f $FOLDER/account ]]; }

# Waits up to SECONDS_MAX for COMMAND... to succeed.
wait_for() {
  local limit=$1; shift
  local deadline=$(( SECONDS + limit ))
  until "$@"; do
    (( SECONDS < deadline )) || return 1
    sleep 0.2
  done
}

# When the shell's process last started or ended. The simulator's push service
# tells Apple about such a change some seconds later, in one message, so a
# closed case first lets a minute pass since the last one: nothing is then
# waiting to be told, and the shell's closing starts a fresh delay that the
# push, sent at once, is well inside.
LAST_CHANGE=$SECONDS
changed() { LAST_CHANGE=$SECONDS; }
QUIET=60
wait_quiet() {
  local left=$(( QUIET - (SECONDS - LAST_CHANGE) ))
  (( left > 0 )) || return 0
  print -r -- "     $CASE: waiting ${left}s, so the shell has run a minute undisturbed before it is closed"
  sleep $left
}
HELD="the simulator holds a push for a shell closed about 18 s or more until it next runs (see the README): run the case again"

# True when streak.json holds exactly the `streak` object of payload FILE.
streak_is() {
  node -e '
    const fs = require("fs");
    const saved = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    const sent = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).streak;
    process.exit(require("util").isDeepStrictEqual(saved, sent) ? 0 : 1);
  ' $1 $2 2>/dev/null
}

# Watches for streak.json while a banner step runs (the tap that follows the
# banner opens the app, which takes the file): a copy is kept as soon as it is
# seen. start_watch, then the step, then seen_streak FILE.
start_watch() {
  rm -f $TMP/seen.json
  ( until [[ -f $FOLDER/streak.json ]]; do sleep 0.05; done
    cp $FOLDER/streak.json $TMP/seen.json 2>/dev/null ) &
  WATCH_PID=$!
}
seen_streak() {
  wait_for 5 test -f $TMP/seen.json
  local code=$?
  kill $WATCH_PID 2>/dev/null
  WATCH_PID=
  (( code == 0 )) && streak_is $TMP/seen.json $1
}

# ---- the proxy's hold ------------------------------------------------------------

proxy_lines() { wc -l <$PROXY_LOG | tr -d ' '; }

# True when a streak read that arrived after line SINCE of the proxy's log is
# still waiting: a `hold N` there with no `release N` or `dropped N`.
read_waits() {
  node -e '
    const lines = require("fs").readFileSync(process.argv[1], "utf8").split("\n").slice(Number(process.argv[2]));
    const open = new Set();
    for (const line of lines) {
      const [what, id] = line.split(" ");
      if (what === "hold") open.add(id);
      if (what === "release" || what === "dropped") open.delete(id);
    }
    process.exit(open.size ? 0 : 1);
  ' $PROXY_LOG $1
}
# True when no streak read is waiting at all.
no_read_waits() { ! read_waits 0; }

# The readout's last line, "dock flame orange|blue|plain|none", as its last word.
dock_flame() {
  local out
  out=$(sim readout) || return 1
  print -r -- ${${(M)${(f)out}:#dock flame *}[-1]##* }
}

# The fire the dock shows for a couple_streak answer on stdin.
flame_of() {
  node -e '
    const s = JSON.parse(require("fs").readFileSync(0, "utf8"));
    console.log(s.today_state === "orange" ? "orange" : s.today_state === "blue" ? "blue" : "plain");'
}

# Writes PAYLOAD: a both-answered push for USER (whose partner is PARTNER), carrying
# the server streak on stdin with today marked done.
make_payload() {
  node -e '
    const fs = require("fs");
    const [file, user, partner] = process.argv.slice(1);
    const streak = JSON.parse(fs.readFileSync(0, "utf8"));
    const today = streak.week[streak.week.length - 1].day;
    const done = (entry) => (entry.day === today ? { ...entry, state: "done" } : entry);
    fs.writeFileSync(file, JSON.stringify({
      aps: {
        alert: { title: "You both answered today" + String.fromCharCode(39) + "s question", body: "Click to see what your partner answered!" },
        "thread-id": "partner-activity", sound: "default", badge: 0, "mutable-content": 1,
      },
      kind: "daily_both_answered",
      streak: {
        user_id: user, partner_id: partner,
        answer: { status: "ok", streak: {
          ...streak, today_state: "orange", week: streak.week.map(done),
          ...(streak.calendar_week ? { calendar_week: streak.calendar_week.map(done) } : {}),
        } },
      },
    }));
  ' $1 $2 $3
}

# couple_streak for USER and PARTNER as USER sees it now.
server_streak() {
  local a=$1 b=$2
  [[ $a < $b ]] || { a=$2; b=$1; }
  stack POST rpc/couple_streak "{\"user_a\":\"$a\",\"user_b\":\"$b\",\"viewer\":\"$1\",\"at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}"
}

# ---- setup -----------------------------------------------------------------------

xcrun simctl list devices | grep "$device) (Booted)" >/dev/null ||
  failed "simulator $device is not booted (xcrun simctl boot $device)"

port=$(node -e 'const s = require("net").createServer(); s.listen(0, "127.0.0.1", () => { console.log(s.address().port); s.close(); });')
node $TOOL/hold-proxy.mjs --port $port --hold-file $HOLD --target $STACK_URL >$PROXY_LOG 2>&1 &
PROXY_PID=$!
wait_for 10 grep -q '^listening' $PROXY_LOG || { cp $PROXY_LOG $STEP_LOG; failed "the proxy did not start"; }
export SIM_SUPABASE_URL=http://127.0.0.1:$port
ok "the proxy forwards 127.0.0.1:$port to $STACK_URL"

sim build --readout >/dev/null || failed "sim build --readout"
ok "the shell is built against the proxy and installed"

users=$(stack GET "users?select=id,email,partner_id&email=like.simdriver*") || failed "reading the fixture accounts"
id_of() { print -r -- $users | node -e '
  const u = JSON.parse(require("fs").readFileSync(0, "utf8")).find((x) => x.email === process.argv[1]);
  if (!u || !u.partner_id) process.exit(1);
  console.log(process.argv[2] === "partner" ? u.partner_id : u.id);' $1 ${2:-}; }
CASEY=$(id_of simdriver@test.example.com) && JESSIE=$(id_of simdriver@test.example.com partner) &&
  HARPER=$(id_of simdriver-other@test.example.com) && MORGAN=$(id_of simdriver-other@test.example.com partner) ||
  failed "the fixture couples are not on the local stack, linked: run sim provision"

# One registration only: a row an earlier install left would make the token ambiguous.
stack DELETE "push_devices?user_id=in.($CASEY,$JESSIE,$HARPER,$MORGAN)" >/dev/null ||
  failed "deleting the fixture accounts' push registrations"
sim signin >/dev/null || failed "sim signin"
changed
find_folder
wait_for 30 eval '$SIM push-token >/dev/null 2>$STEP_LOG' ||
  failed "no sandbox push token was registered after the sign-in"
: >$STEP_LOG
wait_for 20 eval '[[ -f $FOLDER/account && $(<$FOLDER/account) == $CASEY ]]' ||
  failed "the shell did not register Casey as the signed-in account (no PushedStreak/account)"
ok "Casey is signed in, one push token is registered and the shell knows the account"

# Reads the server's streak for both couples and makes the two payloads from
# them. Run at setup and again as each case starts: the run takes minutes, and
# a date that turned since setup would leave a payload dated yesterday and the
# expected fire stale.
SERVER_FLAME= HARPER_FLAME=
read_server() {
  local casey_streak harper_streak
  casey_streak=$(server_streak $CASEY $JESSIE) || failed "reading the server's streak for Casey"
  SERVER_FLAME=$(print -r -- $casey_streak | flame_of)
  [[ $SERVER_FLAME != orange ]] ||
    failed "the server already says today is done for Casey, so an orange fire would prove nothing: run it on a day the fixture pair has not both answered"
  print -r -- $casey_streak | make_payload $TMP/casey.json $CASEY $JESSIE
  harper_streak=$(server_streak $HARPER $MORGAN) || failed "reading the server's streak for Harper"
  HARPER_FLAME=$(print -r -- $harper_streak | flame_of)
  print -r -- $harper_streak | make_payload $TMP/harper.json $HARPER $MORGAN
}
read_server
ok "the server's fire for Casey is $SERVER_FLAME; the push says today is done"

[[ -n $shots ]] || shots=$(mktemp -d ${TMPDIR:-/tmp}/pushed-streak-shots.XXXXXX)
mkdir -p $shots

# The shell in front, settled on the server's answer, no read waiting.
settle_on_server() {
  rm -f $HOLD
  wait_for 20 no_read_waits || failed "$1: a held streak read was never let through"
  local flame try
  for try in 1 2 3; do
    flame=$(dock_flame) || failed "$1: sim readout"
    [[ $flame == $SERVER_FLAME ]] && return 0
  done
  failed "$1: the dock fire is $flame, not the server's $SERVER_FLAME"
}

# After the app was opened with the streak read held: orange while a read
# waits, the picture, streak.json taken, then the server's fire.
#   orange_then_server SINCE PICTURE
orange_then_server() {
  local since=$1 picture=$shots/$2 flame
  wait_for 45 read_waits $since || failed "the app sent no streak read after it was opened (the proxy held none)"
  flame=$(dock_flame) || failed "sim readout"
  [[ $flame == orange ]] || failed "the readout says dock flame $flame while the streak read waits, not orange"
  sim screenshot $picture >/dev/null || failed "sim screenshot"
  read_waits $since || failed "no streak read was waiting any more when the readout said orange"
  ok "dock flame orange while the proxy holds the streak read ($picture)"
  wait_for 10 eval '! has_streak' || failed "streak.json is still there after the app read it"
  ok "streak.json was taken"
  settle_on_server "after the release"
  ok "the read was let through and the dock fire is the server's ($SERVER_FLAME)"
}

wants() { [[ -z $only || $only == $1 ]]; }

# ---- the cases -------------------------------------------------------------------

if wants closed-icon; then
  CASE=closed-icon
  read_server
  settle_on_server "before the case"
  touch $HOLD
  # Found first, so the push leaves within a second or two of the shell closing.
  token=$($SIM push-token 2>$STEP_LOG) || failed "sim push-token"
  : >$STEP_LOG
  wait_quiet
  xcrun simctl terminate $device $BUNDLE >/dev/null 2>&1
  changed
  sent=$(sim sandbox-push $TMP/casey.json --token $token) || failed "sim sandbox-push: ${sent:-not sent}"
  [[ $sent == 'apns 200' ]] || failed "Apple answered '$sent'"
  wait_for 30 has_streak ||
    failed "no streak.json after the push: the notification extension did not save it, or $HELD"
  streak_is $FOLDER/streak.json $TMP/casey.json || failed "streak.json is not the pushed streak"
  ok "Apple answered 200 and streak.json holds the pushed streak, the shell closed"
  since=$(proxy_lines)
  sim launch >/dev/null || failed "sim launch"
  changed
  orange_then_server $since pushed-closed-icon.png
fi

if wants closed-banner; then
  CASE=closed-banner
  read_server
  settle_on_server "before the case"
  touch $HOLD
  since=$(proxy_lines)
  token=$($SIM push-token 2>$STEP_LOG) || failed "sim push-token"
  : >$STEP_LOG
  wait_quiet
  start_watch
  # The step closes the shell itself, right before it asks for the push.
  out=$(sim banner $TMP/casey.json --sandbox --tap cold --token $token)
  code=$?
  changed
  (( code == 0 )) || failed "sim banner --sandbox --tap cold: ${out:-no output}; when it says no banner, $HELD"
  seen_streak $TMP/casey.json || failed "streak.json never held the pushed streak before the tap"
  ok "the banner came, streak.json held the pushed streak, and the tap opened the closed shell"
  orange_then_server $since pushed-closed-banner.png
fi

if wants background-icon; then
  CASE=background-icon
  read_server
  settle_on_server "before the case"
  touch $HOLD
  since=$(proxy_lines)
  out=$(sim banner $TMP/casey.json --sandbox) || failed "sim banner --sandbox: ${out:-no output}"
  wait_for 30 has_streak || failed "no streak.json after the push, the shell behind Settings"
  streak_is $FOLDER/streak.json $TMP/casey.json || failed "streak.json is not the pushed streak"
  read_waits $since && failed "the shell read the streak while it was still behind Settings"
  ok "the banner came and streak.json holds the pushed streak, the shell behind Settings"
  sim launch >/dev/null || failed "sim launch"
  orange_then_server $since pushed-background-icon.png
fi

if wants background-banner; then
  CASE=background-banner
  read_server
  settle_on_server "before the case"
  touch $HOLD
  since=$(proxy_lines)
  start_watch
  out=$(sim banner $TMP/casey.json --sandbox --tap background) || failed "sim banner --sandbox --tap background: ${out:-no output}"
  seen_streak $TMP/casey.json || failed "streak.json never held the pushed streak before the tap"
  ok "the banner came, streak.json held the pushed streak, and the tap brought the shell back"
  orange_then_server $since pushed-background-banner.png
fi

if wants other-account; then
  CASE=other-account
  read_server
  settle_on_server "before the case"
  has_streak && failed "a streak.json was already there before the push"
  out=$(sim banner $TMP/harper.json --sandbox) || failed "sim banner --sandbox (Harper's push): ${out:-no output}"
  [[ $out == *banner:* ]] || failed "no banner for Harper's push"
  # The banner is the sign the push arrived and the extension had its turn.
  wait_for 5 has_streak && failed "a push for Harper wrote streak.json while Casey is signed in"
  [[ -f $FOLDER/account && $(<$FOLDER/account) == $CASEY ]] || failed "the account file no longer names Casey"
  sim launch >/dev/null || failed "sim launch"
  flame=$(dock_flame) || failed "sim readout"
  [[ $flame == $SERVER_FLAME ]] || failed "the dock fire is $flame after Harper's push, not $SERVER_FLAME"
  ok "the banner came, no streak.json was written, and the dock fire is still $SERVER_FLAME"
fi

if wants logout; then
  CASE=logout
  read_server
  settle_on_server "before the case"
  sent=$(sim sandbox-push $TMP/casey.json) || failed "sim sandbox-push, the shell in front: ${sent:-not sent}"
  [[ $sent == 'apns 200' ]] || failed "Apple answered '$sent'"
  wait_for 30 has_streak || failed "no streak.json after the push, the shell in front"
  ok "streak.json is waiting, the shell in front"
  token=$($SIM push-token 2>$STEP_LOG) || failed "sim push-token"
  sim signout >/dev/null || failed "sim signout"
  : >$STEP_LOG
  # The first look
  wait_for 15 eval '! has_account && ! has_streak' ||
    failed "the first look: after the log-out PushedStreak still holds ${$(ls $FOLDER 2>/dev/null):-nothing}"
  ok "the first look: neither account nor streak.json is left after the log-out"

  code=0
  out=$(sim banner $TMP/casey.json --sandbox --token $token) || code=$?
  came=0
  if (( code == 0 )) && [[ $out == *banner:* ]]; then
    arrived="the banner came" came=1
  elif [[ $out == *apns\ [0-9]* ]]; then
    arrived="Apple refused it (${${(M)${(f)out}:#apns *}[-1]})"
  else
    arrived="no banner came"
  fi
  : >$STEP_LOG
  wait_for 5 eval 'has_account || has_streak' &&
    failed "a push to the signed-out shell left ${$(ls $FOLDER 2>/dev/null):-nothing} in PushedStreak ($arrived)"
  if (( came )); then
    ok "a push for Casey reached the signed-out shell and nothing was written"
  else
    # Nothing arrived, so nothing here shows what the extension does with a
    # push while signed out: that rule is proven by scripts/pushed-streak/test.zsh.
    print -r -- "--   $CASE: a push for Casey to the signed-out shell: $arrived, so this run does not show that a signed-out shell keeps nothing (zsh scripts/pushed-streak/test.zsh proves that rule)"
  fi

  sim signin other >/dev/null || failed "sim signin other"
  # The second look
  wait_for 20 eval '[[ -f $FOLDER/account && $(<$FOLDER/account) == $HARPER ]]' ||
    failed "the second look: account does not name Harper after the sign-in"
  has_streak && failed "the second look: a streak.json is there after Harper signed in"
  flame=
  for try in 1 2 3; do
    flame=$(dock_flame) || failed "sim readout"
    [[ $flame == $HARPER_FLAME ]] && break
  done
  [[ $flame == $HARPER_FLAME ]] || failed "the second look: the dock fire is $flame, not the server's $HARPER_FLAME for Harper"
  ok "the second look: account names Harper only, no streak.json, the dock fire is the server's ($HARPER_FLAME)"
fi

CASE=done
print -r -- "check-pushed-streak: every case passed${only:+ (only $only)}; pictures in $shots"
