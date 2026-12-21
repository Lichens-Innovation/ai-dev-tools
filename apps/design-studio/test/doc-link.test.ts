import { describe, expect, it } from 'vitest'
import { resolveDocLink } from '../src/docs/doc-link'

describe('resolveDocLink', () => {
  it('follows the links between the documents', () => {
    expect(resolveDocLink('global.md', 'requirements')).toEqual({
      to: 'requirements',
      page: 'global',
    })
    expect(resolveDocLink('./home.md#data', 'requirements')).toEqual({
      to: 'requirements',
      page: 'home',
    })
    expect(resolveDocLink('../stack.md', 'requirements')).toEqual({
      to: 'stack',
    })
    expect(resolveDocLink('requirements/home.md', 'stack')).toEqual({
      to: 'requirements',
      page: 'home',
    })
  })

  it('opens a proposal at its version', () => {
    expect(
      resolveDocLink('../proposals/screens/home.html', 'requirements'),
    ).toEqual({ to: 'page', kind: 'screen', name: 'home', version: 'a' })
    expect(resolveDocLink('proposals/button.c.html', 'stack')).toEqual({
      to: 'page',
      kind: 'component',
      name: 'button',
      version: 'c',
    })
  })

  it('keeps web links and refuses the rest', () => {
    expect(resolveDocLink('https://vite.dev', 'stack')).toEqual({
      to: 'external',
      href: 'https://vite.dev',
    })
    for (const href of [
      'javascript:alert(1)',
      '/pages',
      '#top',
      '',
      '../apps/web/main.tsx',
    ])
      expect(resolveDocLink(href, 'stack')).toBeNull()
  })
})
