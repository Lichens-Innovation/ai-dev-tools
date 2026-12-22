# design-studio

A local, single-user replacement for Claude Design in the design-studio plugin's loop (`plugins/design-studio`). It serves one target project's `design/` pages in the browser and exposes them to Claude Code over MCP. See `README.md` for running it.

## Stack

- **Framework**: TanStack Start (React 19, SSR-first, Vite-based), file-based routes in `src/routes/`
- **UI**: Tailwind CSS v4 through the shared `@repo/styles`, shared `@repo/ui` components (config lives in `styles.css`, not `tailwind.config.*`)
- **Tests**: Vitest (`test/`), node environment
- **Linting/formatting**: ESLint (`eslint.config.js`, the shared `@repo/eslint-config`) + Prettier (`prettier.config.js`)
- **Package manager**: pnpm (workspace `design-studio`)

## Architecture

One deep module, `src/server/design-project.ts` (`openProject(root)`), holds all the behaviour: pages, palette, watching. The UI server functions (`src/server/functions.ts`) and the MCP tools (`src/server/mcp.ts`) are thin over it. Keep it that way: a rule that matters to both belongs in `DesignProject`, not in a route or a tool.

| File                                          | What it does                                                                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server/design-project.ts`                    | `openProject`: `name`, `pages`, `palette`, `docs`, `watch`. Errors are `Conflict`, `NotFound`, `Invalid` (`errors.ts`)                                                       |
| `server/page-html.ts`                         | Checks a page loads only from `design/assets`; rebases asset links for `proposals/screens`                                                                                   |
| `server/native-import.mjs`                    | Node's own `import()` for the project's `palette.ts` (Vite cannot transform it)                                                                                              |
| `server/selection.ts`                         | In-memory editor selection: the browser pushes, MCP `get_selection` reads. Not part of DesignProject                                                                         |
| `server/hub.ts`                               | Fan-out of watch events and `open_page` to the `/events` stream                                                                                                              |
| `server/studio.ts`                            | The process-wide singleton (project at `PROJECT_ROOT`, default `/project`, selection, hub)                                                                                   |
| `palette/draft.ts`                            | Pure draft logic: a diff against the saved palette (`Draft`), merge, rebase, count, validation                                                                               |
| `palette/palette-state.tsx`                   | `PaletteProvider`/`usePalette`: the shared draft, debounced server preview, save, `design-studio:token`                                                                      |
| `palette/theme.ts`                            | Themes an iframe (`data-theme`, `color-scheme`, draft css) or scopes the css for the studio's own pages                                                                      |
| `studio/shell-state.tsx`                      | `ShellProvider`: mode, side by side, sidebar, footer tab and height, remembered in localStorage per project; Inspect/Play, always Inspect on load                            |
| `components/shell/`                           | Navbar, sidebar, section menu (`SectionNav`, fed by `useNavSections`), page frame (one iframe per mode), palette footer with its Inspect tab (`inspect-tab`, `token-select`) |
| `docs/doc-link.ts`, `components/docs/`        | `/requirements` and `/stack`: relative links of the markdown to studio routes (pure), `Markdown` (react-markdown)                                                            |
| `components/palette/`, `components/tailwind/` | The `/palette` and `/tailwind` pages                                                                                                                                         |
| `review/`, `parse-json.ts`                    | Design changes to review: format, focus on the page, state (`review.ts`, `focus.ts`, `review-state.tsx`); JSON file against a zod schema                                     |
| `server/render.ts`                            | Safe static serving of `design/` for `/render/*`                                                                                                                             |
| `inspector/`                                  | Token trace over the iframe CSSOM (`trace.ts`, pure), click picker, selection push to `/api/selection`                                                                       |
| `proposal/`                                   | `page-document.ts` (body + `<style data-studio>`), `swap.ts` (pure: write one token swap into the data-studio block)                                                         |
| `server/export-play.ts`                       | `exportPlay`: writes `design-export/` in the project, a static site that only plays the design (MCP `export_design`)                                                         |
| `player/`                                     | That site's app: Play alone, its own build (`vite.player.config.ts` -> `dist/player`)                                                                                        |
| `server/wireframe.ts`                         | Pure wireframe-file helpers: validate a scene, compact it for Claude (JSON only, no Excalidraw)                                                                              |
| `wireframe/`                                  | `generate.ts` (page DOM -> Excalidraw skeletons, pure behind a `Probe`), `build.ts` (scene from a page, PNG; browser)                                                        |
| `components/page/`                            | `PageBar` (views, version chips, Use this version), `HtmlView` (read-only page + swap), `WireframeWorkspace`                                                                 |

Rules of `DesignProject`:

- Pages are addressed by `{kind, name}` with `name` kebab-case, never by path. Nothing escapes `design/`.
- References are read only: there is no write for them. Proposals are written by `saveProposal` against a `baseHash` (stale = `Conflict`) or by `createAlternate`.
- A proposal has versions: `a` is the proposal (`<name>.html`, the implement-design target), `b`..`z` are alternates (`<name>.<v>.html`). `promote` swaps an alternate with `a`; `discard` deletes an alternate, never `a`.
- `docs` (`design/requirements/*.md`, `design/scenarios/*.json`, `design/stack.md`) is read only: Claude writes the files, through the plugin's `to-requirements`, `to-scenarios` and `select-stack` skills. `global` is listed first.
- `review` (`design/review.json`, the design changes `to-requirements` asks the user about): Claude writes and deletes the file, the studio writes only each item's `answer`. The format is `review/review.ts`; `review.check` (MCP `open_review`) validates it, so the plugin has no check script.
- Writes are atomic (tmp + rename). The watcher ignores `*.tmp`.
- `palette.save` imports the project's own `palette.ts` (manifest `palette.script`) and calls its exported functions, in the order its CLI does. If `palette.ts` changes its CLI flow, mirror it.
- The filesystem and `palette.ts` are used directly, with no ports. Tests copy `test/fixtures/project` to a temp dir.

## Palette in the UI

The browser never re-implements the engine: `palette.preview(draft)` (a `DesignProject` function, `previewPalette` server function) runs the project's own `palette.ts` and returns css, resolved tokens, semantic references, audit and Tailwind classes for a draft, without writing. The draft is a diff against the saved palette, kept in localStorage (`design-studio:<root>:draft`); Save sends it with the `baseHash` the inputs were read at. The project's tokens (`--bg`, `--primary`…) exist only inside iframes and `[data-studio-theme]`; the studio's own chrome uses the shared `--bg-elev`, `--ink`, `--line` tokens: do not mix them.

## Page views

`/pages/$kind/$name` has three views (search `variant`, `version`, `wireframe`): the **reference**, a **proposal version** (the HTML view) and the **wireframes**. The HTML view (`html-view.tsx`) is the realistic page and is read only: Claude changes it (`write_page`, `create_alternate`); the user only picks elements and swaps tokens. A swap is `applySwap` (`proposal/swap.ts`: gives the element a `ds-<6 hex>` id when it has no unique one, writes `property: var(--token)` into the `<style data-studio>` block), saved with `saveProposal` and the `baseHash`; on `Conflict` it refetches. Undo swap (Ctrl+Z) only applies on top of the hash the swap left. After a reload the frame re-picks the same selector (`repick`). `PageBar` shows the version chips; on an alternate, **Use this version** calls `promote` and **Discard** `discard`.

## Token inspector

**Inspect/Play**: `shell.interact` (`inspector/interact.ts`, pure, `test/interact.test.ts`). `attachPicker` stays attached for the life of the iframe document and reads an `isActive` gate at each click, since the mode flips without a reload; `guardNavigation` cancels off-page links and submits in Play, and hands the links to `HtmlView`, which opens the screen `resolvePageLink` finds (`inspector/page-link.ts`, pure, `test/page-link.test.ts`: the routes of `docs.routes()`, else the page names). In Play a reference or a proposal fills the window: the root layout hides the navbar, sidebar and footer (hidden, not unmounted). `InteractToggle` keeps one place, the bottom right: last in the palette footer, last in `ScenarioFooter`, else floating (`PlayControls`; no palette). `HtmlView` clears the pick and pushes a null selection in Play. **Scenarios** (`design/scenarios/*.json`, `docs.scenarios()`, in the root loader): `scenario/scenario.ts` parses a file (the plugin's `to-scenarios/scripts/check-scenarios.mjs` checks the same format: keep them in step), `scenario/play.ts` applies the calm start (`_start.json`, `docs.calmStart()`: changes by screen, before every scenario) then its steps to the iframe's DOM and restores the designed body (both pure, `test/scenario.test.ts`), `ScenarioProvider` keeps the scenario and step across pages, and `ScenarioFooter` replaces the palette footer in Play. They change the rendered copy only, never a file. **Versions in Play**: `PlayVersions` (in `PlayTools`, the `tools` of `ScenarioFooter` or `PlayControls`, studio only) sets the search `version` and `compare`; `PageFrame`'s `compare` shows the second version, both laid out at the page width and scaled; `PlayedVersionsProvider` remembers the version per screen for links and scenarios (`studio/play-search.ts`, pure, `test/play-search.test.ts`). **Design changes**: `ReviewProvider` (`review/review-state.tsx`) holds the list and the current change, and `ReviewFooter` takes the place of the scenario bar while reviewing; `/review` starts it, and so does the `review` hub message of `open_review`. `focusChange` (`review/focus.ts`, pure, `test/review.test.ts`) opens, scrolls to and outlines the change in the iframe, through `PageFrame`'s `focus`. The iframe has no `sandbox` (the studio reads its same-origin document); scripts are blocked by the `/render` CSP.

`inspector/trace.ts` is pure and unit-tested in jsdom (`test/trace.test.ts`): winning declaration per property (importance, specificity, order, inline last), `var()` chains through `:root` and `[data-theme]` per mode, `literal`/`off-token` flags. Clicking a token dispatches `design-studio:token` (the palette footer listens). The trace is shown by the footer's Inspect tab: the page publishes its selection to `inspector/inspect-state.tsx` (`InspectProvider`, in the root layout), with `swap` (a proposal) or `createProposal` (a reference). `inspector/inspect.ts` is pure and unit-tested: `swapCandidates` (tokens of the property's kind, filtered by a search) and `colorEditFor` (the palette input at the end of a chain, `--bg`/`--text` mapped to their neutral inputs, derived steps refused). Picking an element with the footer closed opens it on Inspect. A swap in a proposal writes `var(--other)` into the data-studio block for that element; the color square edits the palette draft instead. The selection (page, selector, excerpt, trace) is pushed to the selection holder for MCP `get_selection`. jsdom drops `!important` on `var()` values, so tests use raw values there.

## The exported design

`exportPlay` copies `dist/player` (built by `pnpm build`, and in the Dockerfile) into the project's `design-export/`, with the screens (proposal `a`, else the reference; comments removed, the `/render` CSP as a `<meta>`), the assets they use and the scenarios, whose data goes in `index.html` (`#play-data`, which also marks the folder as ours to replace). `player/` reuses `PageFrame`, `usePlay` (`scenario/use-play.ts`), `ScenarioProvider` and `ShellProvider playOnly`: keep those free of `#/server/functions` and of the router, or the player build pulls the server in. Screens are at `#/<name>`, all urls are relative. Tests: `export-play.test.ts`, `player.test.ts`.

## Wireframes and Make real

A page has several wireframes, `design/wireframes/<components|screens>/<page>/<name>.excalidraw`: Excalidraw's own JSON (it opens on excalidraw.com) plus a scene-level `studio` key `{base: {variant, version, hash} | null, width, generated: [{id, selector}]}`. `DesignProject` owns `wireframes.{list,read,save,remove}` (atomic, `baseHash` null creates, stale = `Conflict`), `pages.createBlank` (a page with no reference: an empty wireframe `main`) and `requests.{create,list,get,png,markSent,resolve}` (`design/requests/<id>.json` + `.png`, ids `rq-<8 hex>`, a `.gitignore` written there; updates are serialised so `sent` never overwrites `done`; `resolve` done needs the `version` written, which must exist).

A new wireframe is generated in the browser: `wireframe/build.ts` lays the page out in a hidden frame at the page width, `generate.ts` walks it (pure behind a `Probe` of boxes and computed looks, unit-tested in jsdom) into Excalidraw skeletons (boxes, text, fields, buttons, cross-hatched images, icons), each with `customData.source` `{selector, origin, text?, component?, group?}`; The generator draws only what is visible: the body of a closed `<details>` and anything `display:none`/hidden is skipped by the DOM, never by the box a browser reports for it. Text is the visible text with a space wherever the page lays two things apart. An element is one text leaf only when it is a flow of undecorated inline children (not flex/grid); otherwise each child is its own shape. A small filled run of text is a pill (badge, tag), a small outlined one in a link or summary a button. A container is drawn only when the page paints it (fill, border or shadow): a section, main or div that only lays out is invisible, so no shape; a painted band that spans its parent edge to edge is square. A container that is smaller than its children grows to hold them. `fitText` wraps at word boundaries and never cuts or ellipsises. `test/generate-home.test.ts` runs it on a real page (`test/fixtures/pages/home-c.html`) with a probe that lays it out. Excalidraw's `convertToExcalidrawElements` (`regenerateIds: false`) turns them into elements. `server/wireframe.ts` (pure, no Excalidraw) validates a file and compacts it for Claude: per shape its source, `changes` (moved, resized, retexted, with a 4px tolerance), `parent`; plus `removed`, the selectors of generated shapes that were deleted (whole-wireframe requests only).

`wireframe-workspace.tsx` is client only (Excalidraw is dynamically imported, fonts come from `/excalidraw-assets/`). It autosaves (700 ms debounce on a signature of element versions) with the `baseHash`, ignores the events of its own saves, and shows a banner on an external change or deletion. Excalidraw's `serializeAsJSON` drops the `studio` key: the workspace adds it back. Make real flushes the save, then sends the selected shapes (or none: the whole wireframe) and a PNG. Claude answers with `create_alternate`, so the result is a new version, never an overwrite of `a`.

Request events go out on `/events`. The channel (`plugins/design-studio/channel/design-channel.mjs`) consumes `/events`, `/api/requests` and `POST /api/requests/:id/sent`: keep them stable. Requests carry ids and file references only, never text from the page.

## Testing

`pnpm --filter design-studio test`. The fixture project ships a copy of the plugin's `palette.ts`; a test fails if it drifts from `plugins/design-studio/skills/design-palette/scripts/palette.ts`, so copy it again when the plugin's changes. `vitest.config.ts` loads `native-import.mjs` as an external module: do not remove that, the palette import breaks inside Vitest's sandbox.

## Docker

`docker-compose.yml` mounts `PROJECT_DIR` at `/project` (rw) and publishes `STUDIO_PORT` (default 3009) on `127.0.0.1` only: the MCP endpoint writes into the project, so never publish it on all interfaces. `/render` sends `script-src 'none'`, since pages share the origin of `/mcp`. Always start it with a per-project name: `PROJECT_DIR=… docker compose -p design-<name> up --build`. The image holds the app (no source mount), so rebuild after a change. The container runs as `HOST_UID:HOST_GID` so files it writes into the project are yours.

The app is listed in `Dockerfile.lockfile-check` (repo root): a new app or workspace package needs its `package.json` copied there.

## Known gotchas

- `src/routeTree.gen.ts` is auto-generated by the Vite plugin: commit it, never hand-edit.
- Server-side runtime checks in `design-project.ts` look redundant to the type checker (values come from MCP/HTTP), hence the file-level lint disable.
- MCP is stateless (a server and transport per request); `/events` is the only long-lived connection.
