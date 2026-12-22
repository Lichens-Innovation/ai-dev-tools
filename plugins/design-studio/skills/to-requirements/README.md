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

Every requirement has a stable id (`APP-4`, `HOME-6`) that the stack file and the tasks cite. What nobody knows yet is an open question, never a guess; a default nobody confirmed is marked *(assumed)*. Run it again after a design change: it updates the files and keeps the ids. `scripts/check-ids.mjs` finds ids that are defined twice or cited but missing, and gives the next free numbers (test: `bash scripts/test-check-ids.sh`).

In the local studio, the **Requirements** icon in the sidebar (check boxes, right of the palette) shows the files and reloads when they change. On Claude Design the files are the same, without that page.

Next: [`/select-stack`](../select-stack/README.md). The file format is in [`references/format.md`](./references/format.md).
