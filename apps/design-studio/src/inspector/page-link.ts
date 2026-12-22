/** The route a screen has in the app, as the requirements' Pages table gives it (`/instances/$id`). */
export interface PageRoute {
  route: string
  page: string
}

/** Where a link clicked in Play leads: a designed screen, or nowhere the studio can show. */
export type PageLink =
  | { to: 'page'; name: string; hash: string }
  | { to: 'external' }
  | { to: 'missing'; path: string }

const PAGE_CELL = /\]\([^)]*\bscreens\/([a-z0-9]+(?:-[a-z0-9]+)*)\.html\)/
const ROUTE_CELL = /`(\/[^`\s]*)`/
/** `$id`, `:id`, `[id]`, `{id}` and `*`: whatever the app's router writes. */
const PARAM = /^(?:[$:*].*|\[.+\]|\{.+\})$/

/** Reads the routes from the Pages table of `design/requirements/global.md`: the rows that link a designed screen. */
export function parsePageRoutes(markdown: string): PageRoute[] {
  return markdown.split('\n').flatMap((line) => {
    if (!line.trimStart().startsWith('|')) return []
    const page = PAGE_CELL.exec(line)?.[1]
    const route = ROUTE_CELL.exec(line)?.[1]
    return page && route ? [{ route, page }] : []
  })
}

const segmentsOf = (path: string) => path.split('/').filter(Boolean)

/** How many segments match literally, or -1 when the route is not this path. */
function matchRoute(route: string, path: string[]): number {
  const parts = segmentsOf(route)
  if (parts.length !== path.length) return -1
  let literal = 0
  for (const [i, part] of parts.entries()) {
    if (PARAM.test(part)) continue
    if (part !== path[i]) return -1
    literal += 1
  }
  return literal
}

const singular = (word: string) =>
  word.replace(/ies$/, 'y').replace(/([^s])s$/, '$1')

/** Without a known route, the screen's name decides: `/costs` is `costs`, `/instances/x` is `instance-detail`. */
function byName(path: string[], screens: string[]): string | undefined {
  if (!path.length) return ['home', 'index'].find((n) => screens.includes(n))
  const exact = [path.join('-'), path.at(-1) ?? ''].find((n) =>
    screens.includes(n),
  )
  if (exact || path.length < 2) return exact
  const parent = path.at(-2) ?? ''
  const one = singular(parent)
  const named = [`${one}-detail`, `${one}-details`, `${parent}-detail`, one]
  return named.find((n) => n !== parent && screens.includes(n))
}

/**
 * Resolves the `href` of a designed page, which is a route of the future app (`/instances/web-01#alarms`) or a page
 * file (`costs.html`). `screens` are the names the studio can show; `routes` win over the names.
 */
export function resolvePageLink(
  href: string,
  screens: string[],
  routes: PageRoute[],
): PageLink {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(href)) return { to: 'external' }
  const [beforeHash, hash = ''] = href.split('#', 2)
  const pathname = beforeHash.split('?', 1)[0]
  const path = segmentsOf(pathname).filter((s) => s !== '.' && s !== '..')
  const missing: PageLink = { to: 'missing', path: pathname }

  const file = /^(.+)\.html$/.exec(path.at(-1) ?? '')?.[1]
  if (file !== undefined)
    return screens.includes(file) ? { to: 'page', name: file, hash } : missing

  // The most literal route wins: `/instances/new` over `/instances/$id`.
  const known = routes
    .map((r) => ({ page: r.page, score: matchRoute(r.route, path) }))
    .filter((r) => r.score >= 0 && screens.includes(r.page))
    .sort((a, b) => b.score - a.score)
    .at(0)?.page
  const name = known ?? byName(path, screens)
  return name ? { to: 'page', name, hash } : missing
}
