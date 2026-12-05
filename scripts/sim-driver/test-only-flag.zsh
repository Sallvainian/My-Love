#!/bin/zsh
# Checks, with no simulator, that --only on every check script in this folder
# takes a case's name exactly. zsh's (I) subscript reads its argument as a
# pattern, so "--only 'c*'" once passed the argument check, matched no case
# when the cases were run, and the script still printed that every case
# passed and exited 0; (Ie) compares the string.
#
# A check script is never run whole here: one whose --only let a bad value
# through would go on to build the shell and drive a simulator. Only its
# lines above "# ---- reporting" are run (the names, usage and the argument
# loop, with nothing started yet), under the script's own path as $0, with a
# line added that prints what was parsed. A script without that marker fails
# its case unrun. The three APNS_* variables are set to a placeholder for the
# run, so check-pushed-streak.zsh's missing-variable exit (also 2) cannot
# stand in for a refused --only, and no real value reaches the child.
# Run: zsh scripts/sim-driver/test-only-flag.zsh
emulate zsh
TOOL=${0:A:h}
MARK='# ---- reporting'
failed=0 scripts=0

# SCRIPT ARG...: runs SCRIPT's argument handling with ARG...; sets CODE, and
# OUT and ERR to its stdout and stderr.
parse() {
  local script=$1 tmp=$(mktemp -d)
  shift
  CODE=0
  APNS_KEY_P8=placeholder APNS_KEY_ID=placeholder APNS_TEAM_ID=placeholder \
    zsh -c "$(sed "/^$MARK/,\$d" $script)"$'\n''print -r -- "parsed only=$only"' \
    $script "$@" >$tmp/out 2>$tmp/err || CODE=$?
  OUT=$(<$tmp/out) ERR=$(<$tmp/err)
  rm -rf $tmp
}

fail() { print -r -- "FAIL $1"; failed=1; }

for script in $TOOL/check-*.zsh(N); do
  grep -q -- '--only' $script || continue
  (( ++scripts ))
  name=${script:t}
  if ! grep -q "^$MARK" $script; then
    fail "$name: no '$MARK' line to stop at, so its --only was not checked"
    continue
  fi
  # The case names, from the usage line: [--only a|b|c].
  parse $script --only
  names=(${(s:|:)${${ERR##*--only }%%\]*}})
  if (( CODE != 2 || $#names < 2 )) || [[ $ERR != *usage:* ]]; then
    fail "$name: --only with no value gave exit $CODE and '$ERR', wanted exit 2 and a usage line naming the cases"
    continue
  fi
  bad=0
  # Every case name is taken, so a refusal below is of the value, not of --only.
  for case in $names; do
    parse $script --only $case
    (( CODE == 0 )) && [[ $OUT == "parsed only=$case" ]] && continue
    fail "$name --only $case: exit $CODE, stdout '$OUT', stderr '$ERR'; wanted the case taken"
    bad=1
  done
  # Patterns that match a case name, a name no case has, and no name at all.
  for value in "${names[1][1]}*" "${names[1]}*" '*' '?*' '[a-z]*' "(${names[1]}|${names[2]})" \
    "${names[1]}x" no-such-case ''; do
    parse $script --only "$value"
    (( CODE == 2 )) && [[ $ERR == *usage:* && -z $OUT ]] && continue
    fail "$name --only '$value': exit $CODE, stdout '$OUT', stderr '$ERR'; wanted exit 2 and the usage line"
    bad=1
  done
  (( bad )) || print -r -- "ok   $name: --only takes each of ${(j:, :)names} and refuses patterns and other names"
done
(( scripts )) || fail "no check-*.zsh with --only found in $TOOL"
exit $failed
