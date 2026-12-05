#!/bin/zsh
# Checks `sim hold` with no simulator (epic 18, story 3): given no words (or
# only spaces, or only empty words) it exits 2 with its usage message, prints nothing on stdout and
# starts nothing, so stub xcrun, xcodebuild, xcodegen and ax placed first on
# PATH are never run; and `sim help` describes it.
# Run: zsh scripts/sim-driver/test-hold-args.zsh
emulate zsh
SIM=${0:A:h}/sim
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0
TOOLS=(ax xcodebuild xcodegen xcrun)

mkdir -p $TMP/bin $TMP/work
# Stubs that leave a mark when run.
for tool in $TOOLS; do
  print -rl -- '#!/bin/zsh -f' "print ran >>$TMP/ran-$tool" 'exit 0' >$TMP/bin/$tool
  chmod +x $TMP/bin/$tool
done

pass() { print -r -- "ok   $1"; }
fail() { print -r -- "FAIL $1: $2"; failed=1; }

# The stubs do leave their mark: without this, "never run" would prove nothing.
for tool in $TOOLS; do PATH=$TMP/bin:$PATH $tool; done
marks=($TMP/ran-*(N:t))
if [[ ${(j: :)${(o)marks}} == 'ran-ax ran-xcodebuild ran-xcodegen ran-xcrun' ]]; then
  pass 'each stub leaves a mark when it is run'
else
  fail 'the stubs' "marks found: ${(j:, :)marks}"
fi

# NAME -- SIM ARGS...: the step exits 2 naming the missing text, prints nothing
# on stdout and runs no stub.
refused() {
  local name=$1 code=0
  shift 2
  rm -f $TMP/ran-*(N)
  env SIM_DRIVER_WORK=$TMP/work PATH=$TMP/bin:$PATH zsh $SIM "$@" >$TMP/out 2>$TMP/err || code=$?
  local -a why
  (( code == 2 )) || why+="exit $code, wanted 2"
  grep -qx -- "sim: hold takes an element's TEXT" $TMP/err || why+="stderr lacks the usage message"
  [[ ! -s $TMP/out ]] || why+="it printed to stdout"
  local -a ran=($TMP/ran-*(N:t))
  (( $#ran == 0 )) || why+="it ran ${(j:, :)ran#ran-}"
  if (( $#why )); then
    fail $name ${(j:; :)why}
    sed 's/^/  stderr: /' $TMP/err
  else
    pass $name
  fi
}

refused 'hold with no words' -- hold
refused 'hold with only spaces' -- hold '   '
refused 'hold with two empty words' -- hold '' ''
refused 'hold with no words, a device named' -- --device 00000000-0000-0000-0000-000000000000 hold

# sim help describes the step and its limits.
help=$(env SIM_DRIVER_WORK=$TMP/work PATH=$TMP/bin:$PATH zsh $SIM help 2>&1)
if [[ $help == *'  hold TEXT '*'exactly TEXT'*'Selection handles'* ]]; then
  pass 'sim help describes hold'
else
  fail 'sim help' 'no hold TEXT entry naming its exact label and the selection-handle limit'
fi

if (( failed )); then print -r -- 'test-hold-args: FAILED'; exit 1; fi
print -r -- 'test-hold-args: all passed'
