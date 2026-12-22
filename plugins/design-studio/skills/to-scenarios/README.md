# to-scenarios

Turns the core requirements into short scenarios that you play on your designed pages, in the studio. Only you can start it, and it is optional.

```
/to-scenarios
/to-scenarios add one where a deploy fails
```

It reads [`design/requirements/`](../to-requirements/README.md) and the designed pages, and proposes about 5 to 10 scenarios where something changes: an alarm fires, an action fails, a role sees less. You keep, drop, add or change them. Then it writes one `design/scenarios/<name>.json` for each.

**Play one**: in the local studio, press **Play** (bottom right), open the scenario list in the footer and pick one. **Next** plays what happens by itself; when the footer says it is your turn, click the real control in the page.

**Every scenario starts calm.** The designs show all their states at once, alarms and failures included. The skill writes one shared `design/scenarios/_start.json` that clears them, so that only what the scenario changes stands out. The designs stay as they are; **Stop** shows them again.

**It flags contradictions.** While it prepares a scenario, it compares what the pages show with what the requirements say: a count that does not match its rows, a status that ignores its threshold. For each it gives both sides, and you decide whether the rule or the design changes. It never picks for you.

It adds no feature. A step that needs something nobody drew says "Not designed yet", and the skill gives you a `/design-in-studio` command to paste if you want to design it. What is marked *(later)* is left out.

A scenario is an example, not a rule: when playing shows that a rule is wrong or missing, the skill offers to correct the requirements, so that `/select-stack` and the tasks start from the right ones.

After a change in the requirements or the pages, run it again: it handles only the scenarios concerned ([how it knows](../to-requirements/references/changes.md)).

To change a scenario, run the skill again with what you want, or edit its file: the studio reloads it. A scenario holds changes to the pages, not copies, so it follows a design update; the footer names what it no longer finds. The file format is in [`references/format.md`](./references/format.md). `scripts/check-scenarios.mjs` checks the format, the pages and the ids (test: `bash scripts/test-check-scenarios.sh`).

It needs the local backend. Next: [`/select-stack`](../select-stack/README.md).
