#!/usr/bin/env bash
# Tests check-scenarios.mjs in a throwaway folder: bash test-check-scenarios.sh
set -uo pipefail

here="$(dirname "${BASH_SOURCE[0]}")"
script="$here/check-scenarios.mjs"
work="$(mktemp -d "${TMPDIR:-/tmp}/check-scenarios.XXXXXX")"
trap 'rm -rf "$work"' EXIT
scenarios="$work/design/scenarios"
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

run
expect_code "no scenarios" 2

mkdir -p "$scenarios" "$work/design/requirements" "$work/design/proposals/screens"
printf '%s\n' '- **HOME-1** Shows the count. Nothing *(later)* is shown.' '- **HOME-2** *(later)* Export.' \
  >"$work/design/requirements/home.md"
echo '<body><p id="count">2</p><a class="more" href="#list">More</a></body>' >"$work/design/proposals/screens/home.html"

cat >"$scenarios/count.json" <<'JSON'
{
  "title": "The count goes up",
  "covers": ["HOME-1"],
  "steps": [
    { "page": "home", "text": "None yet.", "changes": [{ "select": "#count", "text": "0" }] },
    {
      "page": "home",
      "text": "One.",
      "when": { "click": "a.more", "say": "click More" },
      "at": "list",
      "undesigned": "the empty list",
      "changes": [{ "select": "body", "append": "<ul id=\"list\"></ul>", "attributes": { "class": null } }]
    }
  ]
}
JSON
run
expect_code "a good scenario" 0

echo '{ "home": [{ "select": "#count", "text": "0" }] }' >"$scenarios/_start.json"
run
expect_code "a good calm start" 0
expect_text "the calm start is not a scenario" "1 scenarios, 0 problem(s)"

echo '{ "costs": [], "home": [{ "select": "#count" }] }' >"$scenarios/_start.json"
run
expect_code "a wrong calm start" 1
expect_text "a calm start for an unknown page" '_start.json: no designed screen "costs"'
expect_text "a calm start without effect" "_start.json: home: #count: changes nothing"
rm "$scenarios/_start.json"

cat >"$scenarios/wrong.json" <<'JSON'
{
  "title": "Wrong",
  "covers": ["HOME-2", "HOME-9"],
  "steps": [
    { "page": "home", "text": "a", "when": { "click": "a", "say": "b" }, "at": "nowhere", "note": "x" },
    { "page": "costs", "text": "b", "changes": [{ "select": "#count" }, { "text": "1" }] }
  ]
}
JSON
run
expect_code "a wrong scenario" 1
expect_text "a later requirement" "wrong.json: HOME-2 is marked (later)"
expect_text "an unknown requirement" "HOME-9 is not a requirement"
expect_text "a first step with a click" "step 1: the first step cannot wait for a click"
expect_text "an unknown key" 'step 1: unknown key "note"'
expect_text "an unknown element id" 'no element with the id "nowhere" on home'
expect_text "an unknown page" 'step 2: no designed screen "costs"'
expect_text "a change without effect" "#count: changes nothing"
expect_text "a change without selector" 'a change needs "select"'

echo '{' >"$scenarios/wrong.json"
run
expect_text "a file that is not JSON" "wrong.json: cannot be read"

[ "$failures" = 0 ] && echo "All passed." || echo "$failures failed."
[ "$failures" = 0 ]
