---
name: setup-communication-rules
description: "Installs a short rule that makes Claude reply in plain language (ISO 24495-1:2023): answer first, simple and short, with an example when useful. Use when the user wants shorter or clearer replies from Claude, or invokes /setup-communication-rules."
disable-model-invocation: true
---

# Setup Communication Rules

Install `${CLAUDE_SKILL_DIR}/assets/communication.md` as a rule. It loads every session, so keep it under 600 bytes: when the user wants a change, reword or replace a line rather than adding one.

## Workflow

1. **Ask where**, with `AskUserQuestion`:

   | Choice | Target | Tracked by git |
   | ------ | ------ | -------------- |
   | All my projects (recommended) | `~/.claude/rules/communication.md` | no |
   | This project, only me | `<root>/.claude/rules/communication.md` | no: add it to the shared `.git/info/exclude` (under `git rev-parse --git-common-dir`) |
   | This project, whole team | `<root>/.claude/rules/communication.md` | yes |

2. **Check for an existing rule** at both locations. Same content at the target: say so and go to step 4. Different content: show the diff and ask before overwriting. Present at the other location: say that both would load, and offer to keep only one.

3. **Write** the asset's content to the target, unchanged unless the user asked for a change. For `~/.claude/rules/`, if the write is blocked (sandbox or guardrails), don't work around it: give the user this command, with the real path of the asset:

   ```bash
   ! mkdir -p ~/.claude/rules && cp <asset path> ~/.claude/rules/communication.md
   ```

4. **Report** the file written; it applies from the next session.
