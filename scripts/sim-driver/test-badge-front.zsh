#!/bin/zsh
# Checks badge's guard with no simulator: sim's functions are loaded with the
# runner's steps stubbed, and cmd_badge runs once per case in a subshell.
# The badge is read from the app's icon on the Home Screen. With an app in
# front the runner's badge step finds no icon and fails (exit 1); before
# 2026-12-05 it read the app switcher's card instead and printed "badge:
# none" whatever the badge was (seen 2026-12-04 with the shell in front and
# badge 3). badge asks the runner's front step first and, with an app that
# step knows in front, reads nothing and exits 5 naming it.
# Run: zsh scripts/sim-driver/test-badge-front.zsh
emulate zsh
SIM=${0:A:h}/sim
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0

# CASE FRONT BADGE WANT_EXIT [ARG...]: FRONT is what the stubbed front step
# answers (a bundle id, or none for the Home Screen), NOLINE for a step that
# prints no front line, FAILS for a step that fails as a real one does
# (finish_step: the failed assertion, then die 1 naming the step and its log),
# or NOTBOOTED for one that never starts because the simulator is not booted
# (require_booted: die 4). BADGE is what the stubbed badge step would print,
# and ARG... goes to badge. Each step that runs is noted in calls with the app
# it was for.
# The names in_front and value are not cmd_badge's own locals, which the
# stub, called from inside it, would otherwise read instead.
check() {
  local name=$1 in_front=$2 value=$3 want=$4 dev=$TMP/$1
  shift 4
  mkdir -p $dev/work
  : >$dev/calls
  local code=0
  (
    SIM_DRIVER_WORK=$dev/work
    eval "$(sed '/^# ---- main/,$d' $SIM)"
    UDID=fake
    notify() {
      print -r -- "$1 $TARGET" >>$dev/calls
      case $1 in
        front)
          if [[ $in_front == FAILS ]]; then
            print -u2 -r -- \
              "Notify.swift:1: error: -[RunnerUITests.Notify testStep] : XCTAssertTrue failed"
            die 1 "notify step 'front' failed (full log: $WORK/logs/notify.log)"
          fi
          [[ $in_front == NOTBOOTED ]] && die 4 "simulator $UDID is not booted"
          [[ $in_front == NOLINE ]] || print -r -- "front: $in_front" ;;
        badge) print -r -- "badge: $value" ;;
      esac
    }
    cmd_badge "$@"
  ) >$dev/out 2>$dev/err || code=$?
  local target=dev.sallvain.mylove
  [[ -n ${(M)@:#--host} ]] && target=dev.sallvain.simdriver.runner
  local -a why want_calls
  (( code == want )) || why+="exit $code, wanted $want"
  case $want in
    0)
      want_calls=("front $target" "badge $target")
      [[ "$(<$dev/out)" == "badge: $value" ]] || why+="stdout is '$(<$dev/out)', wanted 'badge: $value'" ;;
    2) ;;
    *) want_calls=("front $target") ;;
  esac
  # A refused read prints no badge line at all: "none" would read as no badge.
  (( want == 0 )) || [[ ! -s $dev/out ]] || why+="a refused read printed '$(<$dev/out)' on stdout"
  [[ "$(<$dev/calls)" == ${(F)want_calls} ]] ||
    why+="ran the steps '${(j:, :)${(f)"$(<$dev/calls)"}}', wanted '${(j:, :)want_calls}'"
  if (( want == 5 )); then
    grep -q -- "$in_front is in front" $dev/err || why+="the refusal does not name $in_front"
    grep -q 'sim background' $dev/err || why+="the refusal does not say to press Home (sim background)"
  fi
  (( want == 0 )) || [[ -s $dev/err ]] || why+="a refused read said nothing on stderr"
  # A front step that failed keeps its own line last: check-sign-out.zsh's
  # why() gives the cause of a failed step (the lines above the driver's
  # "failed (full log: ...)" line) only when that line is the last one.
  local want_last=
  case $in_front in
    FAILS) want_last="sim: notify step 'front' failed (full log: $dev/work/logs/notify.log)" ;;
    NOTBOOTED) want_last='sim: simulator fake is not booted' ;;
  esac
  [[ -z $want_last || "$(tail -n 1 $dev/err)" == "$want_last" ]] ||
    why+="the last stderr line is '$(tail -n 1 $dev/err)', wanted the front step's, '$want_last'"
  if (( $#why )); then
    print -r -- "FAIL $name: ${(j:; :)why}"
    sed 's/^/  stderr: /' $dev/err
    failed=1
  else
    print -r -- "ok   $name"
  fi
}

# An app the front step knows is in front: nothing is read.
check shell-in-front     dev.sallvain.mylove           '3 new items' 5
check settings-in-front  com.apple.Preferences         '3 new items' 5
check safari-in-front    com.apple.mobilesafari        none          5
check host-in-front      dev.sallvain.simdriver.runner '3 new items' 5 --host
check shell-over-host    dev.sallvain.mylove           '3 new items' 5 --host
# The Home Screen: the badge step's line is passed on as it is.
check home-badge         none '3 new items' 0
check home-no-badge      none none          0
check home-host-badge    none '1 new item'  0 --host
# Without an answer about the front, the icon is not read either.
# It ends with the front step's own exit code and nothing said after the step.
check front-step-fails   FAILS     '3 new items' 1
check front-not-booted   NOTBOOTED '3 new items' 4
check no-front-line      NOLINE    '3 new items' 1
check extra-argument     none      '3 new items' 2 extra
exit $failed
