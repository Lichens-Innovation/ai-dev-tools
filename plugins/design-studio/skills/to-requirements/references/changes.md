# What changed since the last run

`design/sync.json` records, for each step, a fingerprint of what it last worked from. It is generated and committed with
the rest of `design/`. Never read or edit it: the script does.

```bash
node "<to-requirements skill>/scripts/changes.mjs" <repo root> <step>                  # list what changed
node "<to-requirements skill>/scripts/changes.mjs" <repo root> <step> --done [key...]  # record it
```

| Step           | Run by                              | Compares                                                      |
| -------------- | ----------------------------------- | ------------------------------------------------------------- |
| `requirements` | `/to-requirements`                  | the designed pages                                            |
| `scenarios`    | `/to-scenarios`                     | the requirements and the designed screens                     |
| `stack`        | `/select-stack`                     | the requirements, with the notes for the stack                |
| `tasks`        | `/select-stack`, for its last brief | the requirements, the stack and the proposals                 |

It lists new, changed and removed keys: a requirement id, a section without ids (`costs.md > Data`) or a page
(`screens/costs`). Under a changed or removed id, `was:` gives its earlier text when git has it.

- **No record**: a first run, or a project older than this record. Work from everything.
- **Changed is only a hint.** Compare with `was:`: a sentence reworded with the same meaning needs nothing.
- An id listed as changed without *(later)* may have been waiting until now: treat it as new.
- **Record only what was handled**, at the end, once the files are written. A run limited to some pages or ids names
  their keys after `--done`. What is not recorded is listed again next time, which is safe; the opposite hides a change.
- On Claude Design the pages are not in the repo, so they are not compared: read them.
