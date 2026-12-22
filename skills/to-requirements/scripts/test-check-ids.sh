#!/usr/bin/env bash
# Tests check-ids.mjs in a throwaway repository: bash test-check-ids.sh
set -uo pipefail

here="$(dirname "${BASH_SOURCE[0]}")"
script="$here/check-ids.mjs"
work="$(mktemp -d "${TMPDIR:-/tmp}/check-ids.XXXXXX")"
trap 'rm -rf "$work"' EXIT
req="$work/design/requirements"
failures=0

run() {
  output="$(node "$script" "$work" 2>&1)"
  code=$?
}
expect_code() {
  if [ "$code" = "$2" ]; then echo "ok   $1"; else
    echo "FAIL $1: exit $code, expected $2"
    echo "$output"
    failures=$((failures + 1))
  fi
}
expect_text() {
  if grep -qF -- "$2" <<<"$output"; then echo "ok   $1"; else
    echo "FAIL $1: missing: $2"
    echo "$output"
    failures=$((failures + 1))
  fi
}
commit() {
  git -C "$work" add -A
  git -C "$work" -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false \
    -c core.hooksPath=/dev/null commit -qm "$1"
}

run
expect_code "no requirements" 2

mkdir -p "$req"
printf '%s\n' '- **APP-1** Sign in.' '- **APP-2** Sign out (INSTANCE-DETAIL-1).' '- **APP-Q1** Who? Blocks: APP-1.' >"$req/global.md"
printf '%s\n' '- **INSTANCE-DETAIL-1** Shows UTF-8 text (APP-1).' '- **INSTANCE-DETAIL-2** Last one.' >"$req/instance-detail.md"

run
expect_code "consistent files" 0
expect_text "says when there is no history" "No git history"

git -C "$work" init -q
commit first
printf '%s\n' '- **INSTANCE-DETAIL-1** Shows text (APP-1).' >"$req/instance-detail.md"
run
expect_code "a removed id nobody cites" 0
expect_text "the number of a removed id is not free" "INSTANCE-DETAIL-3"
expect_text "questions are numbered apart" "APP-Q2"

commit second
mkdir -p "$work/design"
printf '%s\n' 'Serves INSTANCE-DETAIL-2 and APP-9.' >"$work/design/stack.md"
run
expect_code "wrong citations" 1
expect_text "a removed id is cited by the stack" "design/stack.md:1: INSTANCE-DETAIL-2 is cited but was removed"
expect_text "an unknown id is cited by the stack" "APP-9 is cited but not defined"
rm "$work/design/stack.md"

printf '%s\n' '- **HOME-1** One.' '- **HOME-1** Two.' '- **APP-3** Misplaced.' >"$req/home.md"
run
expect_code "wrong definitions" 1
expect_text "an id defined twice" "home.md:2: HOME-1 is already defined"
expect_text "an id in the wrong file" "APP-3 should start with HOME-"

[ "$failures" = 0 ] && echo "All passed." || echo "$failures failed."
[ "$failures" = 0 ]
