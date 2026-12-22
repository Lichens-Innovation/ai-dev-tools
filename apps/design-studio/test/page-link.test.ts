import { describe, expect, it } from 'vitest'
import { parsePageRoutes, resolvePageLink } from '../src/inspector/page-link'

const screens = ['home', 'costs', 'instance-detail', 'instance-new']
const table = `# App

## Pages

| Page | Route | Purpose | Requirements |
| ---- | ----- | ------- | ------------ |
| [Home](../proposals/screens/home.html) | \`/\` | The fleet | [home](home.md) |
| [Instance](../proposals/screens/instance-detail.html) | \`/servers/$id\` | One | [x](x.md) |
| [New](../proposals/screens/instance-new.html) | \`/servers/new\` | Add | [y](y.md) |
| Settings | \`/settings\` | *(later)* | APP-12 |

See [Costs](../proposals/screens/costs.html) at \`/money\`.
`

const open = (name: string, hash = '') => ({ to: 'page', name, hash })

describe('parsePageRoutes', () => {
  it('reads the rows that have a designed screen, and nothing else', () => {
    expect(parsePageRoutes(table)).toEqual([
      { page: 'home', route: '/' },
      { page: 'instance-detail', route: '/servers/$id' },
      { page: 'instance-new', route: '/servers/new' },
    ])
    expect(parsePageRoutes('')).toEqual([])
  })
})

describe('resolvePageLink', () => {
  const routes = parsePageRoutes(table)

  it('follows the known routes, the most literal first', () => {
    expect(resolvePageLink('/servers/web-01#alarms', screens, routes)).toEqual(
      open('instance-detail', 'alarms'),
    )
    expect(resolvePageLink('/servers/new', screens, routes)).toEqual(
      open('instance-new'),
    )
    expect(resolvePageLink('/?tab=all', screens, routes)).toEqual(open('home'))
  })

  it.each(['$id', ':id', '[id]', '{id}'])(
    'takes %s as a parameter',
    (param) => {
      expect(
        resolvePageLink('/a/1/b', screens, [
          { route: `/a/${param}/b`, page: 'costs' },
        ]),
      ).toEqual(open('costs'))
    },
  )

  it('falls back to the page names without routes', () => {
    expect(resolvePageLink('/', screens, [])).toEqual(open('home'))
    expect(resolvePageLink('/costs/', screens, [])).toEqual(open('costs'))
    expect(resolvePageLink('/instances/web-01', screens, [])).toEqual(
      open('instance-detail'),
    )
    expect(resolvePageLink('/instance/new', screens, [])).toEqual(
      open('instance-new'),
    )
  })

  it('follows a page file', () => {
    expect(resolvePageLink('costs.html#top', screens, [])).toEqual(
      open('costs', 'top'),
    )
    expect(resolvePageLink('../screens/home.html', screens, [])).toEqual(
      open('home'),
    )
  })

  it('says when there is no designed page', () => {
    expect(resolvePageLink('/settings', screens, routes)).toEqual({
      to: 'missing',
      path: '/settings',
    })
    expect(resolvePageLink('gone.html', screens, routes).to).toBe('missing')
    // A route whose page the studio cannot show.
    expect(resolvePageLink('/servers/x', ['home'], routes).to).toBe('missing')
  })

  it.each(['https://example.com', '//example.com', 'mailto:a@example.com'])(
    'leaves %s alone',
    (href) => {
      expect(resolvePageLink(href, screens, routes)).toEqual({ to: 'external' })
    },
  )
})
