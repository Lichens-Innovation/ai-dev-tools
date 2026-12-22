# select-stack

Chooses the stack and the skeleton of the app with you, once the pages are designed and the requirements written. Only you can start it.

```
/select-stack
/select-stack I'm thinking of TanStack Start and Postgres; look at ../billing-app
```

It reads [`design/requirements/`](../to-requirements/README.md) and what the repo already has, asks for the stack you have in mind and for related repos, and explores those repos (layout, data access, sign-in, deployment, code to reuse). It researches the open choices on the web, in general terms (never with the project's or a client's name), and takes the `react-stack` plugin's libraries as defaults when that plugin is installed. Then it settles the open decisions with you, one topic at a time, and writes `design/stack.md`:

- a summary, and each real decision with its reason and the alternative turned down;
- the skeleton: folder tree, where each page goes, which module talks to each external system;
- data flow, conventions, environments;
- the foundations to build before the pages, and a table showing what covers each global requirement;
- what the features marked *(later)* would add, without choosing anything for them now;
- the risks, with the spike that would settle each.

A choice that depends on an *(assumed)* value, such as a number of users, is made only once you confirm that value.

The file stays short, because every task rereads it. Once each idea in the requirements' "Notes for the stack" is settled there, the skill removes that section from `global.md`.

It installs and scaffolds nothing. In the local studio, the **Stack** icon in the sidebar (right of the palette) shows the file.

Next: create the epics and tasks from the design, the requirements and the stack. Use the tool you like: the skill ends with a short brief to paste into it.

**After a change in the requirements**, run it again: it reviews only the decisions that the change affects, and its brief lists only what is new, changed or removed since your tasks were created. It asks whether you created them, and until you say yes it keeps those changes in the next brief ([how it knows](../to-requirements/references/changes.md)).

 The file format is in [`references/format.md`](./references/format.md).
