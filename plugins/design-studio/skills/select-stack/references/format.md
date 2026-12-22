# Format of `design/stack.md`

Plain GitHub markdown. The studio turns the `##` headings into the page's section menu, so keep them short; raw
HTML is not shown. Link by relative path (`requirements/global.md`, `proposals/screens/home.html`). Cite the
requirement ids (`APP-4`) instead of repeating the requirements. Leave out a section that would be empty.

````markdown
# Stack: <app name>

<The application in one paragraph: its shape, where it runs, what it talks to.>

## Summary

| Need | Choice | Version | Status |
| ---- | ------ | ------- | ------ |
| Routing | … | … | in the repo / to add |

## Decisions

<One heading per decision that had a real alternative, hardest to reverse first, one line per point. Obvious
ones stay in the Summary.>

### <Decision, as a statement: "The API is a separate Node service">

- **Why:** <reason, with the requirement ids it serves>
- **Instead of:** <alternative, and why not>
- **Consequence:** <what it imposes on the code or the operations>
- **Source:** <related repo and path, or documentation link>

## Skeleton

<The folder tree to reach, down to the folders a task will name, each with what it holds. Mark what exists
already.>

```
apps/
  web/                  exists: Vite client
    src/routes/         one file per page
```

| Page | Route file | Feature folder |
| ---- | ---------- | -------------- |

<One row per external system: the single module that talks to it, and who may import it.>

| System | Module | Used by |
| ------ | ------ | ------- |

## Data flow

<How a value goes from its source to the screen, where it is cached, how an action goes back, where
permissions are enforced. One real example from a page.>

## Conventions

<Rules a new file must follow: naming, where state lives, error and loading handling, styling with the
project's palette, what is tested and how.>

## Environments

<Where it runs, how it is deployed, the configuration it needs (names of the settings, never values), and the
commands: install, dev, test, build.>

## Foundations

<What must exist before the first page can be built, in order: each item small enough to be a task, with how
to tell that it is done. Not the pages themselves.>

1. …

## Coverage

<Every Capabilities, Quality and Constraints entry of the global requirements, except the ones marked
*(later)*.>

| Requirement | Covered by |
| ----------- | ---------- |

## Later

<What is marked *(later)*, one line per feature: nothing here is chosen or built now.>

| Feature | Requirements | What it would add |
| ------- | ------------ | ----------------- |

## Risks

<What could prove the stack wrong, and the spike that would settle it: the question, how to test it, what
changes if the answer is no. Open questions still pending.>
````
