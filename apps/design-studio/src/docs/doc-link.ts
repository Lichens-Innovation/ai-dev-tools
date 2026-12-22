/** Where a link written in a requirements or stack file leads in the studio. */
export type DocLink =
  | { to: 'requirements'; page: string }
  | { to: 'stack' }
  | { to: 'page'; kind: 'component' | 'screen'; name: string; version: string }
  | { to: 'external'; href: string }

const NAME = '[a-z0-9]+(?:-[a-z0-9]+)*'
const DOC = new RegExp(`^requirements/(${NAME})\\.md$`)
const PROPOSAL = new RegExp(
  `^proposals/(screens/)?(${NAME})(?:\\.([b-z]))?\\.html$`,
)

/**
 * The files link to each other by relative path, so they also work in an editor and on GitHub: `global.md`,
 * `../stack.md`, `../proposals/screens/home.html`. Null when the studio has nothing to show for the link (another file
 * of the repo). A `#hash` is dropped: the studio gives headings no ids.
 */
export function resolveDocLink(
  href: string,
  from: 'requirements' | 'stack',
): DocLink | null {
  if (/^https?:\/\//i.test(href)) return { to: 'external', href }
  if (!href || /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(href)) return null
  const base = `http://doc/design/${from === 'requirements' ? 'requirements/' : ''}`
  const rel = new URL(href, base).pathname.replace(/^\/design\//, '')
  if (rel === 'stack.md') return { to: 'stack' }
  const doc = DOC.exec(rel)
  if (doc) return { to: 'requirements', page: doc[1] }
  const page = PROPOSAL.exec(rel)
  if (!page) return null
  // Groups 1 and 3 are optional, whatever their type says.
  const [, screens, name, version] = page as (string | undefined)[]
  return {
    to: 'page',
    kind: screens ? 'screen' : 'component',
    name: name ?? '',
    version: version ?? 'a',
  }
}
