# to-requirements

Writes the requirements of the app from its designed pages. Only you can start it.

```
/to-requirements
/to-requirements costs and docs only
```

It reads the chosen version (`a`) of every designed page, including the notes the designer left in the HTML comments, then what the repo already documents. It asks you what is still missing (users and roles, where the data comes from, what an action really triggers). Then it shows the sections of every page with what each one depends on, and you choose which are in the first version, which wait for later and which are dropped. Only then it writes:

- `design/requirements/global.md`: users and roles, pages and routes, shared behavior, data and integrations, the capabilities the stack must offer, quality, constraints, work needed in other repos, and notes for the stack;
- `design/requirements/<page>.md`: behavior, the source of every displayed value, actions, states, and where the app must differ from the static page.

A requirement is a line that stays true whatever the stack. Solution ideas that come up (a queue, where a setting is stored) go in the notes, for `/select-stack` to weigh.

It adds no feature of its own: what a user can see or do comes from the design, the designer's notes or your answers. When something is needed but not designed, it asks you.

The files stay lean: they say what the design cannot show, a feature kept for later is one line, and a line that would not change what gets built is left out.

Every requirement has a stable id (`APP-4`, `HOME-6`) that the stack file and the tasks cite. What nobody knows yet is an open question, never a guess; a default nobody confirmed is marked *(assumed)*. Run it again after a design change: it updates the files and keeps the ids. `scripts/check-ids.mjs` finds ids that are defined twice or cited but missing, and gives the next free numbers (test: `bash scripts/test-check-ids.sh`).

**Changes are followed from step to step.** `design/sync.json` (generated, commit it) records what each step last worked from, so a new run of `/to-requirements`, `/to-scenarios` or `/select-stack` handles only what changed, and the brief for your tasks lists only the difference. You can edit a requirement by hand: it is found the same way ([details](./references/changes.md), test: `bash scripts/test-changes.sh`).

**Design changes to review.** When your answers add or change something visible, it offers to draw the changes as new versions of the pages (your chosen version is never touched) and opens the list in the studio, in Play. Click a change to see it on its page, answer **Keep**, **Don't keep** or a comment, then tell Claude you are done: it corrects the versions and the requirements, and asks again only about what is unclear. You then press **Use this version** on each page. The list is `design/review.json`, deleted when nothing is left, so you can stop and continue later. On Claude Design, or without the studio, you get commands or text to paste instead ([details](./references/design-updates.md)).

In the local studio, the **Requirements** icon in the sidebar (check boxes, right of the palette) shows the files and reloads when they change. On Claude Design the files are the same, without that page.

Next: [`/to-scenarios`](../to-scenarios/README.md) to play the core rules on the designed pages (optional), then [`/select-stack`](../select-stack/README.md). The file format is in [`references/format.md`](./references/format.md).
