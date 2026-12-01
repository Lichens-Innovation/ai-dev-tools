# Secret scan findings

Used when `/fix-cve` gets a list of secret scan findings instead of (or next to) a report issue. Each finding is one line from the scanner, columns separated by whitespace:

```
<type> <path> <line> <commit8> <date> <author> <sha256>
jwt    plugins/x/test.sh  176  0fd3c72e  2026-10-10T01:35:42Z  Jane Doe  7c5b0229…1f1b1
```

`<sha256>` is the SHA-256 of the secret string itself, so one secret found in several files or commits has one hash. The scanner reads git history: the path may no longer exist, and a rename or a synced copy gives several lines for one secret.

## 1. Group and locate

- Parse the lines and group them by `<sha256>`. One group = one decision.
- For each line, read the secret in its context: `git show <commit8>:<path>` (the path can be gone from the working tree; if the commit doesn't have it, try `git log --all --oneline -S'<fragment>' -- <path>`). Show the finding's line number ± a few lines, never more.
- Confirm the hash: split the line on quotes, whitespace, `=`, `:` and commas, and for each candidate run `printf '%s' '<candidate>' | sha256sum`. No candidate matches (e.g. the secret spans two lines, or it was in an older revision): say so and treat the group as **Unverified**.
- Is the file still there under another path? `git log --all --diff-filter=DR --oneline -- <path>`, then search the working tree for the same string (`grep -rn -F '<fragment>' --include=<file name>`). List where it lives now: the same fixture will be flagged there with the same hash.

## 2. Classify each group

| Class | Signs | Recommendation |
| --- | --- | --- |
| **Fixture** | In a test, fixture, example or docs file; a decoded JWT has placeholder claims (`sub: 1234567890`, `name: John Doe`), or a key is an obvious dummy (`AKIAIOSFODNN7EXAMPLE`, `abcdef0123…`); a test plants it to exercise a scrubber or validator | **Ignore** |
| **Rotated** | The user says it was revoked and gives the date | **Ignore**, with the date in the comment |
| **Live or unknown** | In app code, a config, a script or an env file; a real host, tenant, account id or real-looking claims; the user can't say it is dummy | **Rotate**: tell the user to revoke it with its owner, then remove it from the code. Never ignore it. |
| **Unverified** | The hash doesn't match what you found | **Ask**: show what you found, ask for the secret's origin |

A JWT can be decoded to judge it (`header.payload` are base64url JSON): look at the claims, never trust the signature part, and don't paste a real token's claims into the table.

## 3. Show one table and ask once

```
| Secret (type, hash prefix) | Where | Class | Recommendation | Why |
| --- | --- | --- | --- | --- |
| jwt 7c5b0229 | plugins/design-studio/skills/implement-design/scripts/test-capture.sh:176 (+3 older paths) | Fixture | Ignore | Placeholder claims; test plants it for the anonymizer |
```

- Never print a secret's value in the table or the commit; show the type, the first 8 characters of the hash and the places.
- The user answers "agree" or names the rows to change. Never ignore a group the user did not approve, and never ignore a **Live or unknown** one on a hunch: ask for proof (who owns it, that it is revoked).

## 4. Write the ignore entries

Entries go in `.lichens.yaml` at the repo root (create it if missing), under `analysis.secrets.ignore`, one hash per group, each with a comment that says what it is and why it is safe:

```yaml
analysis:
  secrets:
    ignore:
      # Fake JWT used as a fixture in the anonymize test (header {"alg":"HS256"},
      # payload {"sub":"1234567890"}). Found in test-capture.sh, in several paths.
      - 7c5b0229189828de2e99ca33b64d64b3430252dcfbf4b55a344f5cfdb1d1f1b1
```

- Add to the existing file with Edit; keep entries already there, and skip a hash that is already listed.
- Use the full 64-character hash from the scan, not a prefix.
- The file's layout comes from the Lichens scanner configuration the team uses; if the repo has docs for it, they win over this example.
- Ignoring does not remove the string from git history. For a fixture that is fine; for anything **Rotated** the rotation is what made it safe.

## 5. Verify

- Every ignored hash in the file matches a finding in the list (`grep -c '<hash>' .lichens.yaml`).
- `node_modules/.bin/prettier --check .lichens.yaml`.
- Tell the user to re-run the scan and confirm the findings are gone. If the same fixture comes back under a different hash, add that hash too.

Commit like step 7 of `SKILL.md`, title `chore: ignore test fixture secrets in scan` (or `fix(security): …` when something was rotated), body one line per group: ignored, rotated or left.
