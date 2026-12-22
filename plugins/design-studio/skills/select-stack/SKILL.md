---
name: select-stack
description: "Chooses the app's stack and skeleton with the user, from the designed pages, the requirements, related repos and web research, and writes design/stack.md, shown in the studio. Run it after /to-requirements, before creating tasks."
argument-hint: "[stack in mind, related repos]"
disable-model-invocation: true
---

# Select Stack

Settles, with the user, what the app is built with and how its code is laid out, and writes it to
`design/stack.md`. Whoever plans the epics and tasks, a person or an agent, then uses that file, the requirements and the
design without this conversation, so it must hold the decisions, their reasons and the skeleton.

Decides and documents only: installs nothing, scaffolds nothing, changes no code. Adds no feature either: a
page, control or capability that the requirements do not ask for is a question for the user, not a decision.

**Keep the file lean**: every task rereads it. If removing a line would not change what gets built, leave it out.
One line per point of a decision, a decision only where there was a real alternative, and requirement ids instead
of their text. Never cut a reason, a rule for new files or a risk to save space.

## Steps

1. **Inputs.** Read all of `design/requirements/` (missing: `/to-requirements` first, stop). The designed pages
   (`design/proposals/`) are there to settle a doubt about a requirement. `design/scenarios/` holds only examples: do not read it. If an open question blocks the stack, ask it
   now and write the answer in the requirements file it came from. **Notes for the stack** in `global.md` holds
   ideas, not decisions: weigh each against its alternatives in steps 5 to 7. Treat a solution that slipped into
   a requirement the same way (a queue, a table, where a setting is stored).

   **If `design/stack.md` exists, this is a revision.**
   `node "${CLAUDE_SKILL_DIR}/../to-requirements/scripts/changes.mjs" <repo root> stack` lists the requirements that changed
   since the last run ([how to read it](${CLAUDE_SKILL_DIR}/../to-requirements/references/changes.md)). Say which decisions, rows and
   foundations cite them or are affected, and go through steps 2 to 7 for those and for what the user asked, nothing
   else. Often nothing in the stack changes: say so, fix the ids it cites, and go to the end of step 8.

2. **What the repo already has.** Manifests and lockfiles, workspace layout, `design.manifest.json`, CI,
   containers, project rules. What is installed and working is the starting point: replacing it
   needs a reason from the requirements and the user's agreement.

3. **Ask the user** what `$ARGUMENTS` and the requirements do not say (`AskUserQuestion`; free text through "Other"):
   - **the stack they have in mind**, and how firm it is: a decision, a preference or an idea;
   - **related repos** to take inspiration from, as local paths or URLs, and what they like or regret in
     each. Suggest the sibling repos whose name or a system named in the requirements points to; do not
     open them before the user agrees;
   - where it will run, who will maintain it and what they know well.

4. **Explore the related repos.** One `Explore` agent per repo, in parallel (a single small repo: read it
   yourself). Brief each with the requirement ids that matter there, and ask for facts with file paths:
   stack and versions, folder layout, how data is fetched and shared, sign-in and permissions, jobs,
   tests, build and deployment, and what looks painful. Also ask for code or APIs this app could call or
   reuse instead of rebuilding. Read only; environment and credential files stay closed. A path outside the
   session's directories: ask the user to run `/add-dir <path>`. A private remote repo: `gh`, or a local
   clone from the user.

5. **List the decisions** the requirements force, hardest to reverse first: application shape (static client, server
   rendering, separate API), language and runtime, where data lives, sign-in, integrations and jobs, hosting,
   then UI, data fetching, forms, charts, tests, tooling. Skip a decision no requirement needs: the
   simplest stack that covers the requirements wins, and "none" is a valid answer (no database, no store).
   - **Choose for the first version only.** A requirement marked *(later)* forces no decision, no dependency and
     no folder: it goes in the file's Later table, with what it would add then. It only breaks a tie: between two
     options equal for the first version, take the one that does not block it.
   - **A decision that rests on an *(assumed)* value** (a volume, a delay, how long something is kept): list the
     value next to the decision and confirm it with the user in step 7 before settling. Then correct the
     requirement and remove its marker.

6. **Research the open ones.** For React libraries, use the `react-stack` skill when it is installed: its choices
   are the defaults. Search the web for the rest, and to confirm what memory cannot: current stable
   version, maintenance, compatibility between the chosen parts, limits of an external API the app depends
   on. Prefer official documentation, and keep the links. Queries go to an outside service: describe
   the need in general terms, never with the project's, client's or users' names or any internal detail.

7. **Refine with the user.** First show the whole proposal in short: a line per decision, what each related repo
   inspired, and where you disagree with the stack they had in mind and why. Then settle the
   decisions that are really open, one topic at a time (`AskUserQuestion`: two or three options, the
   recommended one first, with what each costs against the requirements). An answer can change later
   decisions: revisit them. Finish on the skeleton, shown as a folder tree. Do not write the file
   until the user agrees with the whole.

   A risk only code can settle (an API's real answer, a library in the target runtime) becomes a spike in the
   file's Risks: do not present it as decided.

8. **Write `design/stack.md`**, following [`format.md`](${CLAUDE_SKILL_DIR}/references/format.md), and check that:
   - every Capabilities, Quality and Constraints entry of `global.md` is in the Coverage table, or in the Later
     table when it is marked *(later)*;
   - nothing in the Summary, Skeleton or Foundations serves only *(later)* requirements;
   - no decision rests on a value still marked *(assumed)*, unless Risks says so;
   - the ids it cites exist: `node "${CLAUDE_SKILL_DIR}/../to-requirements/scripts/check-ids.mjs" <repo root>`;
   - every note for the stack is settled in the file: taken up or turned down in a decision, a line of Conventions
     for a small one, the Later table for one that serves only *(later)* requirements;
   - what **Needed elsewhere** blocks is in Risks or Foundations;
   - every page has a place in the skeleton, and every external system a single module that talks to it;
   - every entry under Decisions has a reason and the alternative that was turned down;
   - the versions come from the repo or from step 6, not from memory;
   - a fact learned here that corrects a requirement is corrected in the requirements file, not only here.

   Then reread the file with the lean test and cut what fails it. Last, once every note is settled, remove the
   **Notes for the stack** section from `global.md`: no task needs it any more. Then record the run, after that last edit:
   `changes.mjs <repo root> stack --done`.

9. **Report**: the stack in a few lines, the risks and spikes, and where to read it: the studio's **Stack** icon (local
   backend; an older studio needs `/open-design-studio rebuild`). Next step: the epics and tasks, with the tool of
   the user's choice (do not pick one for them). Give a brief they can paste into it.

   `changes.mjs <repo root> tasks` tells which one. **No record**: the whole app. On a revision, first ask
   whether tasks were already created from an earlier brief; if so, begin the brief with "Tasks exist already: look them up by
   the ids they cite, amend them, and add only what is missing."

   ```
   Build the app: design in design/proposals/, requirements in design/requirements/, stack and skeleton in design/stack.md. Plan epics. The Foundations of the stack file belong to the first epic. Leave out what is marked (later). Each task cites the requirement ids it covers and the design file of its page.
   ```

   **Changes listed**: only those. Leave out a change of wording alone and what is new and *(later)*, and say in a few
   words what differs for each changed one, from its `was:` text:

   ```
   Update the tasks: requirements in design/requirements/, stack in design/stack.md, design in design/proposals/. Only this changed:
   - New: HOME-12, COSTS-16 (no longer later)
   - Changed: APP-7 (sessions last 8 hours, not 24)
   - Removed: HOME-4
   - Stack: "One server" now also runs the daily job
   - Pages: costs (a period filter)
   Look up the existing tasks by the ids they cite. Changed: amend the task when it is not started, add a follow-up when it is started or done, create one when none cites the id. Removed: drop the task when it is not started, else add one that takes the feature out. New tasks cite their requirement ids and the design file of their page.
   ```

   **Nothing changed**: no brief, say that the tasks are up to date.

   After a brief, ask whether the tasks are created from it (`AskUserQuestion`: "Yes, they are created" or "Not yet"). Only
   on yes, `changes.mjs <repo root> tasks --done`. Otherwise record nothing: the next run gives a brief with these changes
   still in it. Never assume yes: a change recorded too early never reaches a task.
