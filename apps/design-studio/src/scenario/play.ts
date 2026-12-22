import type { CalmStart, Scenario, SceneChange } from './scenario'

/** What a page shows at a step: every change made to it so far. `fresh` counts those of the step itself. */
export interface Scene {
  changes: SceneChange[]
  fresh: number
}

/**
 * Steps add up: a page shows the changes of every step up to the current one, so what happened on a page is still
 * there when the user comes back to it. The calm start comes before them, on every page. The first step on a page sets its stage, so nothing in it is news.
 */
export function sceneOf(
  scenario: Scenario,
  index: number,
  page: string,
  start: CalmStart = {},
): Scene {
  const here = scenario.steps.slice(0, index + 1).filter((s) => s.page === page)
  const isNews = scenario.steps[index].page === page && here.length > 1
  return {
    changes: [
      ...(Object.hasOwn(start, page) ? start[page] : []),
      ...here.flatMap((s) => s.changes),
    ],
    fresh: isNews ? scenario.steps[index].changes.length : 0,
  }
}

interface Played {
  /** The body as designed, taken before the first change. */
  designed: Node[]
  applied: string[]
  missing: string[]
}

const played = new WeakMap<Document, Played>()

const copy = (nodes: Iterable<Node>) =>
  [...nodes].map((node) => node.cloneNode(true))

function find(doc: Document, selector: string): Element[] {
  try {
    return [...doc.body.querySelectorAll(selector)]
  } catch {
    return []
  }
}

function applyChange(el: Element, change: SceneChange) {
  if (change.remove) {
    el.remove()
    return
  }
  if (change.text !== undefined) el.textContent = change.text
  if (change.html !== undefined) el.innerHTML = change.html
  if (change.append !== undefined)
    el.insertAdjacentHTML('beforeend', change.append)
  for (const [name, value] of Object.entries(change.attributes ?? {}))
    if (value === null) el.removeAttribute(name)
    else el.setAttribute(name, value)
}

/**
 * Shows a scene in a rendered page, or the page as designed (null). It runs in the studio on the iframe's copy, never
 * on the file. Going forward only adds the new changes, so what the user opened stays open; anything else starts
 * again from the designed page. Returns the selectors that match nothing, and the elements the current step changed.
 */
export function playScene(
  doc: Document,
  scene: Scene | null,
): { missing: string[]; touched: Element[] } {
  let state = played.get(doc)
  const changes = scene?.changes ?? []
  if (!state) {
    if (!changes.length) return { missing: [], touched: [] }
    state = { designed: copy(doc.body.childNodes), applied: [], missing: [] }
    played.set(doc, state)
  }
  const wanted = changes.map((c) => JSON.stringify(c))
  if (state.applied.some((c, i) => c !== wanted[i])) {
    doc.body.replaceChildren(...copy(state.designed))
    state.applied = []
    state.missing = []
  }
  const firstFresh = changes.length - (scene?.fresh ?? 0)
  const touched: Element[] = []
  for (let i = state.applied.length; i < changes.length; i += 1) {
    const found = find(doc, changes[i].select)
    if (!found.length) state.missing.push(changes[i].select)
    for (const el of found) applyChange(el, changes[i])
    if (i >= firstFresh) touched.push(...found)
  }
  state.applied = wanted
  return {
    missing: [...state.missing],
    touched: touched.filter((el) => el.isConnected),
  }
}

/** Whether a click on `target` is the one `selector` waits for. */
export function isTrigger(target: Element | null, selector: string): boolean {
  try {
    return Boolean(target?.closest(selector))
  } catch {
    return false
  }
}
