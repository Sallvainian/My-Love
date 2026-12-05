#!/bin/zsh
# Checks the runner kept running between steps with no simulator: sim's
# functions are loaded with a fake xcodebuild first on PATH that plays
# Serve.swift (it says ready, keeps a heartbeat, takes each request, appends
# the step's lines to its log and answers done), and each case runs steps
# through drive and notify as the commands do. It checks that steps in a row
# share one runner, that a step's lines, failures and exit codes come out as
# a runner started for one step gave them, and the restart path: a runner
# that is gone, that never takes a step, that stops during one, whose step
# runs past its limit, or that runs an older runner build is replaced, and
# no step waits past its limit. Faults are files in $FAKE that the next
# runner to see one removes, so only that runner has it.
# Run: zsh scripts/sim-driver/test-runner-server.zsh (about half a minute)
emulate zsh
zmodload zsh/datetime
SIM=${0:A:h}/sim
TMP=$(mktemp -d)
FAKE=$TMP/fake
mkdir -p $FAKE $TMP/bin
trap 'for d in $TMP/work/serve/*/s-*(N/); do kill -KILL $(<$d/xpid) 2>/dev/null; done; rm -rf $TMP' EXIT
failed=0

cat >$TMP/bin/xcodebuild <<'EOF'
#!/bin/zsh -f
# A runner started for one step (SIM_RUNNER_ONCE=1): its lines as xcodebuild's log has them.
if [[ $* != *Serve/testServe* ]]; then
  print -r -- "once $*" >>$FAKE/once
  print -r -- "DRIVE did $TEST_RUNNER_ACTION"
  exit 0
fi
dir=$TEST_RUNNER_CHANNEL
print -r -- "start $TEST_RUNNER_CHANNEL" >>$FAKE/starts
# Takes FAULT if it is there, so only the runner that saw it first has it.
fault() { [[ -e $FAKE/$1 ]] && rm -f $FAKE/$1; }
# The runner app's stand-in: a process of its own that keeps the heartbeat,
# whose pid goes in ready, as Serve.swift writes the runner app's.
runner() { ( while [[ -d $dir ]]; do : >$dir/heartbeat 2>/dev/null; sleep 0.5; done ) & print $! >$dir/ready; }
runner
while [[ -d $dir ]]; do
  if [[ -f $dir/request ]]; then
    # A runner that hangs, or whose step does: it waits until sim removes its
    # folder, as Serve.swift's loop would see it gone.
    fault hang && { while [[ -d $dir ]]; do sleep 0.2; done; exit 0; }
    lines=("${(@f)$(<$dir/request)}")
    id=$lines[1] kind=$lines[2] log=$lines[3] action=$lines[5]
    mv $dir/request $dir/ack-$id
    print -r -- "$kind $action" >>$FAKE/steps
    fault die && exit 3
    # The runner app crashes during the step and xcodebuild starts it again:
    # a new pid in ready, and this step never answered.
    if fault crash; then kill $(<$dir/ready); runner; continue; fi
    fault slow && { while [[ -d $dir ]]; do sleep 0.2; done; exit 0; }
    if [[ $action == front$'\t'* ]]; then
      print -r -- "NOTIFY front: none" >>$log
      print 0 >$dir/done-$id
    elif [[ $action == badge$'\t'* ]]; then
      print -r -- "NOTIFY badge: 3 new items" >>$log
      print 0 >$dir/done-$id
    elif [[ $action == fail* ]]; then
      print -r -- "${(U)kind} started $action" >>$log
      print -r -- "/x/RunnerUITests/$kind.swift:9: error: -[RunnerUITests.$kind testDrive] : failed - asked to fail" >>$log
      print 1 >$dir/done-$id
    else
      print -r -- "${(U)kind} did $action" >>$log
      print 0 >$dir/done-$id
    fi
  fi
  sleep 0.05
done
EOF
chmod +x $TMP/bin/xcodebuild

# The runner build a runner is from: ensure_runner's stamp.
mkdir -p $TMP/work/runner
: >$TMP/work/runner/built.stamp

# run NAME COMMAND...: runs sim's COMMAND (a function: drive, notify,
# cmd_badge...) in a subshell with the stubs, keeping its stdout, stderr and
# exit code in $TMP/NAME.{out,err,code}.
run() {
  local name=$1
  shift
  local code=0
  (
    export PATH=$TMP/bin:$PATH FAKE
    SIM_DRIVER_WORK=$TMP/work
    eval "$(sed '/^# ---- main/,$d' $SIM)"
    UDID=${UDID_FOR_TEST:-fake}
    require_booted() { :; }
    ensure_runner() { :; }
    "$@"
  ) >$TMP/$name.out 2>$TMP/$name.err || code=$?
  print $code >$TMP/$name.code
}

starts() { [[ -f $FAKE/starts ]] && wc -l <$FAKE/starts | tr -d ' ' || print 0; }
current() { cat $TMP/work/serve/${1:-fake}/current 2>/dev/null; }

# check NAME WANT_EXIT WANT_STDOUT WANT_STARTS [STDERR_PATTERN]
check() {
  local name=$1 want=$2 stdout=$3 want_starts=$4 pattern=${5:-}
  local -a why
  (( $(<$TMP/$name.code) == want )) || why+="exit $(<$TMP/$name.code), wanted $want"
  [[ "$(<$TMP/$name.out)" == "$stdout" ]] || why+="stdout is '$(<$TMP/$name.out)', wanted '$stdout'"
  (( $(starts) == want_starts )) || why+="$(starts) runners started in all, wanted $want_starts"
  [[ -z $pattern ]] || grep -q -- "$pattern" $TMP/$name.err || why+="stderr does not say '$pattern'"
  if (( $#why )); then
    print -r -- "FAIL $name: ${(j:; :)why}"
    sed 's/^/  stderr: /' $TMP/$name.err
    failed=1
  else
    print -r -- "ok   $name"
  fi
}

# Steps in a row: one runner for all, each step's lines without the prefix.
run first drive tap 10 20
check first 0 'did tap 10 20' 1 'starting the runner'
run second drive dump
check second 0 'did dump' 1
run third notify front
check third 0 'front: none' 1
# badge runs two steps in one process: the lock is let go between them.
run badge-two-steps cmd_badge
check badge-two-steps 0 'badge: 3 new items' 1
[[ "$(tail -n 2 $FAKE/steps | cut -f1)" == $'Notify front\nNotify badge' ]] ||
  { print "FAIL badge-two-steps: the steps were $(tail -n 2 $FAKE/steps | cut -f1 | tr '\n' ',')"; failed=1; }

# A failed step: the failure on stderr and the driver's own line last, exit
# 1, as before; the runner stays for the next step.
run fails drive fail now
check fails 1 'started fail now' 1 "drive step 'fail' failed (full log: $TMP/work/logs/drive.log)"
grep -q 'error: -\[RunnerUITests.Drive testDrive\] : failed - asked to fail' $TMP/fails.err ||
  { print "FAIL fails: the failure line is not on stderr"; failed=1; }
run after-fail drive dump
check after-fail 0 'did dump' 1

# A runner that is gone: the next step starts another and runs on it.
xpid=$(<$(current)/xpid)
kill -KILL $xpid
while kill -0 $xpid 2>/dev/null; do sleep 0.05; done
run after-kill drive dump
check after-kill 0 'did dump' 2 'starting the runner'

# A runner that never takes the step: replaced within about 10 s, and the
# new one runs it.
: >$FAKE/hang
t0=$EPOCHSECONDS
run hang drive dump
check hang 0 'did dump' 3 'did not take the step in 10 s'
(( EPOCHSECONDS - t0 <= 20 )) || { print "FAIL hang: took $(( EPOCHSECONDS - t0 )) s"; failed=1; }

# A runner that stops during a step: the step fails at once, saying so; the
# next step starts a new runner.
: >$FAKE/die
run dies drive tap 1 1
check dies 1 '' 3 'the runner stopped during the step'
run after-die drive dump
check after-die 0 'did dump' 4

# A runner app that crashes during a step, which xcodebuild starts again: the
# step fails at once, and the runner is replaced for the next step.
: >$FAKE/crash
t0=$EPOCHSECONDS
run crash drive tap 2 2
check crash 1 '' 4 'the runner stopped during the step'
(( EPOCHSECONDS - t0 <= 10 )) || { print "FAIL crash: took $(( EPOCHSECONDS - t0 )) s"; failed=1; }
run after-crash drive dump
check after-crash 0 'did dump' 5

# A step that runs past its limit: it fails, the runner is stopped.
: >$FAKE/slow
t0=$EPOCHSECONDS
STEP_LIMIT=2 run slow drive dump
check slow 1 '' 5 'did not end in 2 s'
(( EPOCHSECONDS - t0 <= 10 )) || { print "FAIL slow: took $(( EPOCHSECONDS - t0 )) s"; failed=1; }
[[ -z $(current) ]] || { print "FAIL slow: a runner is still recorded as current"; failed=1; }
run after-slow drive dump
check after-slow 0 'did dump' 6

# A rebuilt runner: the running one is from the old build, so it is replaced.
rm $TMP/work/runner/built.stamp; : >$TMP/work/runner/built.stamp
touch -t 202001010000 $TMP/work/runner/built.stamp
run rebuilt drive dump
check rebuilt 0 'did dump' 7

# A step in the background (banner, swipe --hold) ended by TERM stops its
# runner, which would otherwise run the step on.
: >$FAKE/slow
(
  export PATH=$TMP/bin:$PATH FAKE
  SIM_DRIVER_WORK=$TMP/work
  eval "$(sed '/^# ---- main/,$d' $SIM)"
  UDID=fake
  BG=1 start_step Notify watch
  for i in {1..100}; do [[ -n $(ls $(serve_current)/ack-* 2>/dev/null) ]] && break; sleep 0.05; done
  kill $STEP_PID
  code=0
  wait $STEP_PID || code=$?
  print $code >$TMP/bg.code
) 2>$TMP/bg.err
dir=$(tail -n 1 $FAKE/starts | cut -d' ' -f2)
if [[ $(<$TMP/bg.code) == 143 && ! -d $dir && -z $(current) ]]; then
  print "ok   background-term"
else
  print "FAIL background-term: exit $(<$TMP/bg.code), folder there: $([[ -d $dir ]] && print yes || print no), current: $(current)"
  failed=1
fi

# Another device gets its own runner; this one's is untouched.
before=$(current)
UDID_FOR_TEST=other run other-device drive dump
check other-device 0 'did dump' 8
[[ -n $(current other) && $(current other) != $before ]] ||
  { print "FAIL other-device: no runner of its own"; failed=1; }

# SIM_RUNNER_ONCE=1: each step in its own xcodebuild, as before.
SIM_RUNNER_ONCE=1 run once drive dump
check once 0 'did dump' 8
grep -q 'only-testing:RunnerUITests/Drive/testDrive' $FAKE/once 2>/dev/null ||
  { print "FAIL once: no one-step xcodebuild ran"; failed=1; }

exit $failed
