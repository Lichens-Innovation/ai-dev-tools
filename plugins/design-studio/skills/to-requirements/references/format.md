# Format of the requirements files

Plain GitHub markdown in `design/requirements/`. The studio lists `global` first, then the pages, and turns
the `##` headings into the page's section menu, so keep them short. Raw HTML is not shown. Link by relative
path (`global.md`, `../stack.md`, `../proposals/screens/home.html`): the studio opens those links itself.

**Ids.** Each requirement is one bullet that starts with a bold id: `APP-<n>` in the global file, the page
name in capitals elsewhere (`HOME-<n>`, `INSTANCE-DETAIL-<n>`). Tasks and the stack file cite the ids, so an
id never changes and is never reused. One requirement per id: if half of it could ship without the other
half, it is two.

**Markers.** *(assumed)*: a default nobody confirmed, for a detail of something designed, never a new feature.
*(later)*: wanted by the user or the designer, not in the first version. One line per feature, without Data rows,
actions or states until its turn comes. One requirement of the global file says
that nothing marked *(later)* is shown until it is built; do not repeat it per section or per page. Open
questions have ids too (`APP-Q1`, `HOME-Q1`); a requirement or data row that depends on one cites it. Once
answered, move the answer to where it belongs and delete the question.

Leave out a section that would be empty.

## `global.md`

```markdown
# Requirements: <app name>

<What the app is for and the problem it solves, in two or three sentences.>

## Users and roles

| Role | Can | Cannot |
| ---- | --- | ------ |

- **APP-1** <How users sign in, where accounts and roles come from.>

## Pages

| Page | Route | Purpose | Requirements |
| ---- | ----- | ------- | ------------ |
| [Home](../proposals/screens/home.html) | `/` | … | [home](home.md) |

## Shared behavior

<What every page has: navigation, account menu, panels, notifications, theme. Stated here only.>

- **APP-2** What is marked *(later)* is not shown until it is built: no section, control, menu entry or link.

## Data and integrations

<One row per system the app talks to.>

| System | What for | Read or write | Access | Exists today |
| ------ | -------- | ------------- | ------ | ------------ |

<What the app must remember itself, if anything: what and for how long, not how it is stored. Changing it in
the app is a feature: only if designed or asked for.>

- **APP-3** Every deploy is remembered for 24 months, with who started it and its result.

## Capabilities

<What the stack must make possible, as needs and never as products: scheduled jobs, live updates, streaming
answers, file export, charts, search, long tables, offline use… Each cites the requirements that need it.>

- **APP-4** Refresh the costs once a day without a user present (COSTS-2, COSTS-7).

## Quality

<Accessibility, screen sizes, light and dark, languages, response times, expected volume, audit, privacy. With
numbers.>

- **APP-5** …

## Constraints

<Decisions already made outside this file: hosting, an imposed technology, a deadline, code to keep. Who or
what imposes each. An idea nobody has decided goes in Notes for the stack.>

## Needed elsewhere

<Work in another repo, system or team that the app depends on: what, where, who can do it, and which
requirements wait for it. No ids: these are not requirements of this app.>

- `<repo or system>`: <what must change>. Blocks: APP-3, HOME-1.

## Notes for the stack

<Solution ideas met on the way, from the user, a designer's note or an existing repo: the idea, where it comes
from, the requirements it would serve. Suggestions for `/select-stack` to weigh, not decisions. No ids.
`/select-stack` removes the section once each idea is settled in `design/stack.md`.>

- <Idea>. From: <source>. Serves: APP-3.

## Out of scope

## Open questions

<About what the app must do. How to build or host it is asked by `/select-stack`.>

- **APP-Q1** <Question.> Blocks: <which requirements>.
```

## `<page>.md`

```markdown
# <Page title>

[Design](../proposals/screens/<page>.html) · Route `/…` · <who opens it>

<What the user comes to do here, in one or two sentences.>

## Behavior

<What the page does that its design does not show, in reading order. A rule behind a value (how "outdated" is computed) is a requirement.>

- **HOME-1** The list shows every instance the user may see, sorted by name.

## Data

<Every value on the page that is not a fixed label. Group the values that share a source.>

| Shown | Source | Rule or format | Freshness |
| ----- | ------ | -------------- | --------- |
| Last heartbeat | <system and field> | relative time, warning after 5 min | live |
| Newest version | HOME-Q1 | … | … |

## Actions

<Every control with an effect: what it triggers, who may use it, confirmation, what success and failure look like.>

- **HOME-6** **Deploy** starts …; admins only, hidden for the others; asks for confirmation; on failure ….

## States

<Loading, empty, error, partial or stale data, no permission. Say which ones the design shows and which are
described here only.>

- **HOME-9** …

## Differences from the design

<Where the app must not copy the page: what an answer changed since the design, CSS-only stand-ins, frozen
states, sample content. Remove a line once the design is updated.>

## Open questions

- **HOME-Q1** …
```
