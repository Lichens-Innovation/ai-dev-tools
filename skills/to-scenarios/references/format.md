# Format of a scenario

`design/scenarios/<name>.json`, `<name>` in kebab-case. It holds changes to the designed pages, never a copy of one: when
a design is updated, its scenarios follow. The studio applies them to the page on screen, never to its file, and refuses
a file with an unknown key.

```json
{
  "title": "An alarm fires on an instance",
  "covers": ["HOME-4", "INSTANCE-DETAIL-16"],
  "steps": [
    {
      "page": "home",
      "text": "web-01 is running, with no alarm."
    },
    {
      "page": "home",
      "text": "Its memory stays above 80% for 10 minutes. The count goes to 1.",
      "changes": [
        {
          "select": "tr:has(a[href='/instances/web-01']) .alarms",
          "html": "<a class=\"alm bad\" href=\"/instances/web-01#alarms\">1</a>"
        }
      ]
    },
    {
      "page": "instance-detail",
      "text": "The instance opens at its alarms, the newest first.",
      "when": { "click": "a.alm[href='/instances/web-01#alarms']", "say": "click the alarm count of web-01" },
      "at": "alarms"
    }
  ]
}
```

| Key | What it is |
| --- | --- |
| `title` | What happens, as the list shows it |
| `covers` | The ids of the requirements it plays |
| `steps[].page` | The screen the step happens on |
| `steps[].text` | What happens and what to look at, in one or two short sentences, without ids |
| `steps[].when` | The user causes the step: `click`, a selector on the **previous** step's page, and `say`, what to do |
| `steps[].at` | The element id to show the page at |
| `steps[].undesigned` | What the step needs that no page shows yet |
| `steps[].changes[]` | `select`, a CSS selector in the body (every match changes), and one or more of `text`, `html`, `append` (markup added at the end), `attributes` (`null` removes one), `remove: true` |

## The calm start

`design/scenarios/_start.json`: by screen, the changes the studio makes before the first step of every scenario, on every
page the user opens while one plays. Same changes as in a step. The designs show all their states at once; a scenario
starts with all well, so that only its own events stand out.

```json
{
  "home": [
    { "select": "td.alarms", "text": "0" },
    { "select": ".notice", "remove": true }
  ]
}
```

- **Clear problems and warnings**: alarms, failures, notices, outdated marks, values over a threshold, work in progress.
  Counts, totals and the same item on the other pages follow.
- **Keep normal differences**: a stopped instance, an empty optional field, the roles. The page must still look real.
- **Remove what is marked *(later)***: its sections, and the links and buttons that lead there.
- A screen that is calm as designed is left out.

## Writing steps

- **Three to six steps.** The first one sets the scene, and has no `when`.
- **`when` for what the user does**, on the real control or link of the page. Without it the user presses **Next**: for
  what just happens (an alarm fires, a job ends, 15 minutes pass).
- **Changes add up.** A page keeps the changes of its earlier steps, also when the user leaves and comes back. Write only
  what is new, against the page as those steps left it.
- **The first step on a page adds only what the story needs** on top of the calm start: the failure that will be
  retried, or, on a page opened later, what the earlier steps caused there. Nothing else is wrong on screen.
- **Take the markup from the pages**: copy how a page already draws that state (its badge, its notice, its table
  row), classes and accessible text included. No new style, no script. A state no page draws goes in `undesigned`.
- **Selectors that survive a design change**: an id, an `href`, `aria-labelledby`, `:has()` on a name; avoid
  `:nth-child()` and generated classes when something else identifies the element.
- **The same item tells the same story everywhere**: when a count changes on the list, the detail page agrees.
- Fictional sample data only, the one of the pages: `design/` is committed.
