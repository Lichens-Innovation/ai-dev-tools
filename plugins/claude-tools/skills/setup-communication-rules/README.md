# setup-communication-rules

Makes Claude reply in plain language: answer first, simple and short, with an example when useful. Run with `/setup-communication-rules`. It installs one rule, `communication.md`, for all your projects, for you in this project, or for the whole team.

## Files

| File | Role |
| ---- | ---- |
| `SKILL.md` | Install workflow (read only when the skill runs) |
| `assets/communication.md` | The rule; loads every session, so it stays under 600 bytes |

## Design choices

- **The standard's name plus three concrete lines.** "Respond in ISO 24495-1:2023" alone leaves Claude to decide what that means for a chat reply. The three lines settle the length, the examples and what to leave out.
- **The standard's text is not included.** It would load in every session, and ISO documents are copyrighted.
- **Short is not silent.** Risks, failures and skipped steps are still reported.

## Uninstall

Delete `communication.md` from `~/.claude/rules/` or the project's `.claude/rules/`.
