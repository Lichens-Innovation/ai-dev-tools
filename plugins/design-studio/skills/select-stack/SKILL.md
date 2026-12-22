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

## Steps

1. **Inputs.** Read all of `design/requirements/` (missing: `/to-requirements` first, stop). The designed pages
   (`design/proposals/`) are there to settle a doubt about a requirement. If an open question blocks the stack, ask it
   now and write the answer in the requirements file it came from. **Notes for the stack** in `global.md` holds
   ideas, not decisions: weigh each against its alternatives in steps 5 to 7. Treat a solution that slipped into
   a requirement the same way (a queue, a table, where a setting is stored). If `design/stack.md` exists,
   this is a revision: keep the decisions nobody questions.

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
   - every note for the stack is taken up or turned down in a decision, and what **Needed elsewhere** blocks is in
     Risks or Foundations;
   - every page has a place in the skeleton, and every external system a single module that talks to it;
   - every decision has a reason and the alternative that was turned down;
   - the versions come from the repo or from step 6, not from memory;
   - a fact learned here that corrects a requirement is corrected in the requirements file, not only here.

9. **Report**: the stack in a few lines, the risks and spikes, and where to read it: the studio's **Stack** icon (local
   backend; an older studio needs `/open-design-studio rebuild`). Next step: the epics and tasks, with the tool of
   the user's choice (do not pick one for them). Give a brief they can paste into it:

   ```
   Build the app: design in design/proposals/, requirements in design/requirements/, stack and skeleton in design/stack.md. Plan epics. The Foundations of the stack file belong to the first epic. Leave out what is marked (later). Each task cites the requirement ids it covers and the design file of its page.
   ```
