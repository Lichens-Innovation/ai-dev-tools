#!/usr/bin/env bash
# Tests changes.mjs in a throwaway repository: bash test-changes.sh
set -uo pipefail

here="$(dirname "${BASH_SOURCE[0]}")"
script="$here/changes.mjs"
work="$(mktemp -d "${TMPDIR:-/tmp}/changes.XXXXXX")"
trap 'rm -rf "$work"' EXIT
failures=0

run() {
  output="$(node "$script" "$work" "$@" 2>&1)"
  code=$?
}
report() {
  if [ "$2" = 0 ]; then echo "ok   $1"; else
    echo "FAIL $1"
    echo "$output"
    failures=$((failures + 1))
  fi
}
expect_code() { [ "$code" = "$2" ]; report "$1" $?; }
expect_text() { grep -qF -- "$2" <<<"$output"; report "$1" $?; }
expect_none() { ! grep -qF -- "$2" <<<"$output"; report "$1" $?; }
commit() {
  git -C "$work" add -A
  git -C "$work" -c user.name=t -c user.email=t@example.com -c commit.gpgsign=false commit -qm "$1"
}

requirements="$work/design/requirements"
screens="$work/design/proposals/screens"

run nothing
expect_code "an unknown step is refused" 1
run scenarios
expect_code "no requirements" 2

mkdir -p "$requirements" "$screens" "$work/design/screens"
cat >"$requirements/home.md" <<'MD'
# Home

## Behavior

- **HOME-1** The list is sorted by name.
- **HOME-2** The count is red
  above ten.
- **HOME-3** Old rule.
- **HOME-4** *(later)* Export.

## Data

| Shown | Source |
| ----- | ------ |
| Count | API    |

## Open questions

- **HOME-Q1** Who?
MD
printf '%s\n' '# App' '' '## Shared behavior' '' '- **APP-1** Sign in.' '' '## Notes for the stack' '' '- A queue.' \
  >"$requirements/global.md"
echo '<style>p{color:red}</style><p>Home</p>' >"$screens/home.html"
echo '<p>Alternate</p>' >"$screens/home.b.html"
echo '<p>Captured</p>' >"$work/design/screens/old.html"

run stack
expect_text "a first run has no record" "No record for stack"
run tasks
expect_code "tasks need the stack" 2
printf '%s\n' '# Stack' '' '## Decisions' '' '### One server' '' '- **Why:** APP-1' '' '### Postgres' '' '- **Why:** HOME-1' \
  >"$work/design/stack.md"

git -C "$work" init -q
commit first
for step in requirements scenarios stack tasks; do run "$step" --done; done
expect_code "record" 0
run scenarios
expect_text "nothing changed after a record" "Nothing changed for scenarios"

# Formatting only.
cat >"$requirements/home.md" <<'MD'
# Home

## Behavior

- **HOME-2** The count is red above ten.
- **HOME-1** The list is sorted by name.

- **HOME-3** Old rule.
- **HOME-4** *(later)* Export.

## Data

| Shown    | Source   |
| -------- | -------- |
| Count    | API      |

## Open questions

- **HOME-Q1** Who, exactly?
MD
echo '<style>p{color:blue}</style><p>Home</p>' >"$screens/home.html"
echo '<p>Other alternate</p>' >"$screens/home.b.html"
for step in requirements scenarios stack tasks; do
  run "$step"
  expect_text "formatting, order, styles, questions and alternates do not count ($step)" "Nothing changed"
done

cat >"$requirements/home.md" <<'MD'
# Home

## Behavior

- **HOME-1** The list is sorted by name.
- **HOME-2** The count is red above twenty.
- **HOME-4** Export.
- **HOME-5** *(later)* Search.

## Data

| Shown | Source |
| ----- | ------ |
| Count | Cache  |
MD
printf '%s\n' '# App' '' '## Shared behavior' '' '- **APP-1** Sign in.' '' '## Notes for the stack' '' '- A cron.' \
  >"$requirements/global.md"
echo '<p>Captured again</p>' >"$work/design/screens/old.html"
echo '<!-- note --><p>Home</p>' >"$screens/home.html"

run scenarios
expect_text "a new id" "new      HOME-5 (later)"
expect_text "a changed id" "changed  HOME-2"
expect_text "its old text, from git" "was: - **HOME-2** The count is red above ten."
expect_text "a feature that no longer waits" "changed  HOME-4"
expect_text "a removed id" "removed  HOME-3"
expect_text "a section without ids" "changed  home.md > Data"
expect_text "a changed page" "changed  screens/home"
expect_none "an unchanged id is not listed" "HOME-1"
expect_none "stack notes only matter to the stack" "Notes for the stack"
run stack
expect_text "a changed note, for the stack" "changed  global.md > Notes for the stack"
expect_none "pages do not matter to the stack" "screens/"
run requirements
expect_text "pages, for the requirements" "2 changed"

printf '%s\n' '# Stack' '' '## Decisions' '' '### One server' '' '- **Why:** APP-1, HOME-2' '' '### Postgres' '' '- **Why:** HOME-1' \
  >"$work/design/stack.md"
run tasks
expect_text "a changed decision" "changed  stack.md > Decisions > One server"
expect_none "the other decisions" "Postgres"
expect_none "a captured page changes with the code" "screens/old"

run scenarios --done HOME-2 HOME-3
run scenarios
expect_none "a partial record: done" "HOME-2"
expect_none "a partial record: removed" "HOME-3"
expect_text "a partial record: the rest stays" "HOME-5"
run scenarios --done HOME-99
expect_code "an unknown key is refused" 1
run scenarios --done
run scenarios
expect_text "all recorded" "Nothing changed"
run stack
expect_text "each step has its own record" "changed  HOME-2"

echo '<<<<<<<' >"$work/design/sync.json"
run stack
expect_code "a broken record is not overwritten" 1

if [ "$failures" -gt 0 ]; then
  echo "$failures failed."
  exit 1
fi
echo "All passed."
