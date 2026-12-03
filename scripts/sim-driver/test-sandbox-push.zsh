#!/bin/zsh
# Checks `sim sandbox-push` and `sim banner --sandbox` with no simulator (story
# 16.5):
#
#   a. without the signing key's variables nothing is started and nothing is
#      sent: the step exits 2 naming each missing variable, and stub node, curl
#      and xcrun placed first on PATH are never run;
#   b. with the key, a push to a token Apple does not know (64 zeros) exits 1
#      printing Apple's status and reason, and none of the three values is in
#      what the step printed or in any file under the work dir the step ran
#      with; the logs earlier runs left in this checkout's own work dir are
#      read too, for the key and the key id (not the team id: it is the
#      DEVELOPMENT_TEAM the committed Xcode project signs with, so xcodebuild's
#      log there holds it whatever the driver does).
#
# Part b needs the key and the internet:
#   fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh
# Without the key it runs part a, then fails saying so. The three values are
# only ever compared inside this script: never printed, never an argument.
emulate zsh
SIM=${0:A:h}/sim
TMP=$(mktemp -d)
trap 'rm -rf $TMP' EXIT
failed=0
VARS=(APNS_KEY_P8 APNS_KEY_ID APNS_TEAM_ID)
ZEROS=${(l:64::0:):-}

mkdir -p $TMP/bin $TMP/work
print -r -- '{"aps":{"alert":{"title":"t","body":"b"}}}' >$TMP/payload.json
# Stubs that leave a mark when run; first on PATH in part a.
for tool in node curl xcrun; do
  print -rl -- '#!/bin/zsh -f' "print ran >>$TMP/ran-$tool" 'exit 0' >$TMP/bin/$tool
  chmod +x $TMP/bin/$tool
done

pass() { print -r -- "ok   $1"; }
fail() { print -r -- "FAIL $1: $2"; failed=1; }

# The stubs do leave their mark: without this, "never run" would prove nothing.
PATH=$TMP/bin:$PATH node -e 1
PATH=$TMP/bin:$PATH curl -s x
PATH=$TMP/bin:$PATH xcrun simctl list
marks=($TMP/ran-*(N:t))
if [[ ${(j: :)${(o)marks}} == 'ran-curl ran-node ran-xcrun' ]]; then
  pass 'each stub leaves a mark when it is run'
else
  fail 'the stubs' "marks found: ${(j:, :)marks}"
fi

# NAME WANT_MISSING(space-separated) GONE(space-separated) -- SIM ARGS...
# Each variable in GONE is removed from the environment, or set to the empty
# string when written as VAR= ; the others get a dummy value, so the case does
# not depend on fnox.
no_key_case() {
  local name=$1 want=$2 gone=$3 code=0
  shift 4
  rm -f $TMP/ran-*(N)
  local -a drop give
  local v
  for v in $VARS; do
    if (( ${${=gone}[(I)$v=]} )); then
      give+=("$v=")
    elif (( ${${=gone}[(I)$v]} )); then
      drop+=(-u $v)
    else
      give+=("$v=dummy-value-for-the-test")
    fi
  done
  env $drop $give SIM_DRIVER_WORK=$TMP/work PATH=$TMP/bin:$PATH zsh $SIM "$@" \
    >$TMP/out 2>$TMP/err || code=$?
  local -a why
  (( code == 2 )) || why+="exit $code, wanted 2"
  for v in $VARS; do
    if (( ${${=want}[(I)$v]} )); then
      grep -q -- $v $TMP/err || why+="stderr does not name $v"
    else
      grep -q -- $v $TMP/err && why+="stderr names $v, which was set"
    fi
  done
  grep -q -- 'nothing was sent' $TMP/err || why+="stderr does not say nothing was sent"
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

# ---- a. no key: nothing started, nothing sent ----------------------------------

no_key_case 'sandbox-push with no key names all three' "$VARS" "$VARS" -- \
  sandbox-push $TMP/payload.json --token $ZEROS
no_key_case 'sandbox-push with one unset names only that one' APNS_KEY_ID APNS_KEY_ID -- \
  sandbox-push $TMP/payload.json --token $ZEROS
no_key_case 'sandbox-push with an empty variable counts it as missing' APNS_TEAM_ID APNS_TEAM_ID= -- \
  sandbox-push $TMP/payload.json --token $ZEROS
no_key_case 'sandbox-push with no key and no token looks nothing up' "$VARS" "$VARS" -- \
  sandbox-push $TMP/payload.json
no_key_case 'sandbox-push with no key does not read a missing payload file first' "$VARS" "$VARS" -- \
  sandbox-push $TMP/no-such-file.json --token $ZEROS
no_key_case 'banner --sandbox with no key names all three' "$VARS" "$VARS" -- \
  banner $TMP/payload.json --sandbox --token $ZEROS --tap cold

# The sender checks for itself too (a direct call, outside sim). Its own
# process is cleared of the three, so this holds wherever mise's shim for node
# does not put them back.
code=0
real_node=${commands[node]}
env -u APNS_KEY_P8 -u APNS_KEY_ID -u APNS_TEAM_ID $real_node ${SIM:h}/apns-send.mjs $ZEROS $TMP/payload.json \
  >$TMP/out 2>$TMP/err || code=$?
if (( code == 2 )) && grep -q 'not set' $TMP/err; then
  pass 'apns-send.mjs refuses to run without the key'
elif (( code == 1 )) && grep -q '^apns 400 BadDeviceToken$' $TMP/out; then
  # mise's shim loaded fnox's values into node itself: the reason the no-key
  # check lives in sim, which is plain zsh.
  pass 'apns-send.mjs got the key from the node shim (sim makes the no-key check)'
else
  fail 'apns-send.mjs without the key' "exit $code"
  sed 's/^/  stderr: /' $TMP/err
fi

# ---- b. with the key: Apple's refusal, and the key nowhere --------------------

missing=()
for v in $VARS; do [[ -n ${(P)v:-} ]] || missing+=$v; done
if (( $#missing )); then
  fail 'the sandbox send' "${(j:, :)missing} not set: run this as fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh"
  exit 1
fi

# The values to look for: each whole, and each line of the key's body.
needles=($APNS_KEY_ID $APNS_TEAM_ID)
key_lines=()
for line in ${(f)APNS_KEY_P8}; do
  [[ $line == -----* || ${#line} -lt 16 ]] || key_lines+=$line
done
needles+=($key_lines)
# A key held on one line with its header would give no line to look for, and
# the scans below would then pass without looking for the key at all.
if (( $#key_lines )); then
  pass "the key gives ${#key_lines} line(s) to look for"
else
  fail 'the scan' "APNS_KEY_P8 has no line of its own to look for (it is not PEM text on several lines), so the key's absence cannot be checked"
fi

# True when TEXT holds any of the values. Compared in this process only.
holds_text() {
  local needle
  for needle in $needles; do
    [[ $1 == *$needle* ]] && return 0
  done
  return 1
}
# True when FILE holds any of the values.
holds_a_value() {
  local content
  content=$(<$1) 2>/dev/null || return 1
  holds_text "$content"
}

code=0
SIM_DRIVER_WORK=$TMP/work zsh $SIM sandbox-push $TMP/payload.json --token $ZEROS \
  >$TMP/out 2>$TMP/err || code=$?
why=()
(( code == 1 )) || why+="exit $code, wanted 1"
[[ $(<$TMP/out) == 'apns 400 BadDeviceToken' ]] || why+="stdout is not 'apns 400 BadDeviceToken'"
if (( $#why )); then
  fail 'a push to an unknown token' ${(j:; :)why}
  # Shown only when it holds none of the values.
  holds_a_value $TMP/out || sed 's/^/  stdout: /' $TMP/out
  holds_a_value $TMP/err || sed 's/^/  stderr: /' $TMP/err
else
  pass 'a push to an unknown token exits 1 with apns 400 BadDeviceToken'
fi

leaks=()
holds_a_value $TMP/out && leaks+=stdout
holds_a_value $TMP/err && leaks+=stderr
for file in $TMP/work/**/*(N.); do
  holds_a_value $file && leaks+=${file#$TMP/}
done
if (( $#leaks )); then
  fail 'the key stays out of the output and the work dir' "found in ${(j:, :)leaks}"
else
  pass "the key, key id and team id are in no output and no file under the work dir (${#${(@f)$(print -l $TMP/work/**/*(N.))}} file(s) read)"
fi

# What earlier sandbox steps logged in this checkout's own work dir (the
# banner step's runner log, build logs): the key and the key id are in none.
repo=$(git -C ${SIM:h} rev-parse --show-toplevel)
logs=$HOME/Library/Caches/my-love-sim-driver/${repo:t}-$(print -rn -- $repo | shasum | cut -c1-8)/logs
all_needles=($needles)
needles=(${needles:#$APNS_TEAM_ID})
leaks=()
read_logs=0
for file in $logs/*(N.); do
  (( ++read_logs ))
  holds_a_value $file && leaks+=${file:t}
done
if (( $#leaks )); then
  fail "the key stays out of this checkout's driver logs" "found in ${(j:, :)leaks}"
else
  pass "the key and key id are in none of this checkout's driver logs ($read_logs file(s) read)"
fi
needles=($all_needles)

# The scan can find a value: text that holds the key id, and text that holds a
# line of the key, are each caught. Held in memory only: nothing is written.
if holds_text "x $APNS_KEY_ID y"; then
  pass 'the scan finds a planted key id'
else
  fail 'the scan' 'it missed a planted key id'
fi
if (( $#key_lines )); then
  if holds_text "x ${key_lines[1]} y"; then
    pass 'the scan finds a planted line of the key'
  else
    fail 'the scan' 'it missed a planted line of the key'
  fi
fi

exit $failed
