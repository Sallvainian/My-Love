#!/bin/zsh
# Checks badge's guard with no simulator: sim's functions are loaded with the
# runner's steps stubbed, and cmd_badge runs once per case in a subshell.
# The badge is read from the app's icon on the Home Screen. With an app in
# front the icon is not on screen and has no value, which the runner's badge
# step prints as "badge: none" whatever the badge is (seen 2026-12-04 with
# the shell in front and badge 3). So badge asks the runner's front step
# first and, with an app that step knows in front, reads nothing and exits 5.
# Run: zsh scripts/sim-driver/test-badge-front.zsh
emulate zsh
SIM=${0:A:h}/sim
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0

# CASE FRONT BADGE WANT_EXIT [ARG...]: FRONT is what the stubbed front step
# answers (a bundle id, or none for the Home Screen), NOLINE for a step that
# prints no front line, or FAILS for a step that fails as a real one does
# (die 1). BADGE is what the stubbed badge step would print, and ARG... goes
# to badge. Each step that runs is noted in calls with the app it was for.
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
          [[ $in_front == FAILS ]] && die 1 "notify step 'front' failed"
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
check front-step-fails   FAILS  '3 new items' 1
check no-front-line      NOLINE '3 new items' 1
check extra-argument     none   '3 new items' 2 extra
exit $failed
