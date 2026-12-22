# Design updates

Whoever builds the app has the design beside the requirements: where they disagree, they have to guess. Once the
files are written, find the pages whose design no longer shows what the requirements say, and offer to draw the
changes as new versions that the user reviews one by one in the studio.

## What to update

The test: would the page **look different** if its design were up to date?

| Difference | Update? |
| --- | --- |
| A control, dialog, label or section that an answer of the user added or changed | yes |
| Something the design shows that was dropped, or a statement that is now wrong | yes |
| A page the first version needs and nobody designed | yes, as a new page |
| An empty, error or no-access state that needs a layout of its own | yes |
| A simple loading, empty or error state | no |
| A permission, a threshold, how fresh a value is | no: not visible |
| Sample data, or a static stand-in for a real control | no: normal in a design |
| A *(later)* feature, whether the design shows it or not | no: when its turn comes |

Look at every version `a` before saying that something is missing: a dialog may be drawn on another page. For
something shared by several pages, draw it once, on the page where it matters most, and name the others.

In the page's **Differences from the design**, each of these differences has a line that says what the app does, so
that the requirements stay right if the user does not update the design.

## Offer

In the report, after the open questions: one line per page with what would change and the requirement ids, the pages
that would mislead the most first. Nothing to update: one line that says so, and stop here. Otherwise ask
(`AskUserQuestion`): draw the changes to review in the studio, or leave the design as it is. They are optional and do
not block `/select-stack`.

With Claude Design, or when the studio's MCP tools do not answer (`/open-design-studio` starts it), give
[commands to paste](#commands-to-paste) instead.

## Draw

Through the studio's MCP, following `${CLAUDE_SKILL_DIR}/../../references/local-studio.md` for what a page may contain:

- **An existing page**: `get_page` on version `a`, then `create_alternate` with the changes, which returns the letter.
  Never write to `a`. An alternate that an earlier review left unfinished: `write_page` on it, with the `hash` you read.
- **A new page**: `create_alternate` too; it writes version `a`, since there is nothing to protect.
- Change only what a requirement and an answer of the user ask for, with the page's own tokens and markup. A problem
  you notice on the way goes in the report, not in the page.
- A dialog is a native `popover` opened by its button (`popovertarget`), so that it works in Play without scripts.
- Give each changed element a unique `id` when nothing else selects it.

## List the changes

Write `design/review.json`, one item per change the user can accept or refuse alone, in the order of the pages:

```json
{
  "items": [
    {
      "id": "deploy-dialog",
      "title": "Deploy asks for confirmation on a production instance",
      "page": "home",
      "version": "b",
      "covers": ["APP-88"],
      "select": "#dlg-deploy",
      "open": "#dlg-deploy",
      "question": "The wording is assumed. Is it right?"
    }
  ]
}
```

- `id`: kebab-case, unique. `title`: what changed, in one short sentence without an id.
- `select`: a CSS selector of the change, outlined on the page. Something removed: the section it was in. A new page:
  leave it out.
- `open`: what must be opened to see it: a popover, a dialog, a `<details>`, or the check box that shows it.
- `question`: only what you need the user to decide: an *(assumed)* the change relies on, or a choice with two
  reasonable answers. Most items have none.
- Never write `answer`: the studio does.

Check that each selector matches the page's HTML. Then call `open_review`: it checks the file and opens the list in the
studio's tab. Give the link too, `http://localhost:<port>/review` (`studio.port` in `design.manifest.json`), and say:
click a change to see it, **Compare** to have it beside the current design, answer **Keep**, **Don't keep** or a
comment, then come back here and say it is done. The answers are saved: they can stop and continue later. If the tool
does not exist, the studio is older: `/open-design-studio rebuild`, then the link.

## Take the answers

When the user says they are done, or when a new run finds answers in `design/review.json`, read the file again:

| Answer | What to do |
| --- | --- |
| `keep` | Nothing to draw. The answer to its question goes in the requirement, which is no longer *(assumed)* |
| `drop` | Put that part of the version back as in `a`, and correct or remove the requirement behind it. When the user may only dislike the drawing, not the feature, ask which one |
| a comment | Follow it, in the version and in the requirement, whatever the verdict |
| none | Not reviewed yet: leave the item in the list |

A page created for a change that is dropped: ask before deleting it. Edit the requirements under the rules of the
skill (ids never change) and run `check-ids.mjs` again.

Then rewrite `design/review.json` with only what still needs the user: the items without an answer, and the ones you
redrew from a comment, without their old `answer`. Call `open_review` again. Nothing left: delete the file, and tell the
user to press **Use this version** on each page, which makes it the design. Never do it for them. A version with nothing
left to keep: they can **Discard** it.

Once a version is chosen, `/to-requirements <page>` removes the differences that are gone.

## Commands to paste

When you do not draw, one command per page that is understood without the requirements:

```
/design-in-studio instance-detail Remove "Instance type" and "Running since". Add the confirmation dialog of Deploy: it names the application, the instance and the target, with the buttons "Deploy" and "Cancel".
```

- **A new page**: `/design-in-studio` does not create one. The user adds it with **New blank page** in the
  studio's sidebar, draws its wireframe and presses **Make real**.
- **Claude Design**: no command; give the same text for the user to paste in claude.ai/design.
