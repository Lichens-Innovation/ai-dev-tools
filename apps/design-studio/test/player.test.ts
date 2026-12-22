// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayData } from '../src/player/play-data'
import { Player } from '../src/player/player'
import { hashOf, screenAt } from '../src/player/screen-hash'

describe('the address of a screen', () => {
  const screens = ['costs', 'home', 'instance-detail']

  it('names a screen and an element', () => {
    expect(hashOf('costs')).toBe('#/costs')
    expect(screenAt(hashOf('costs', 'a/b é'), screens)).toEqual({
      name: 'costs',
      at: 'a/b é',
    })
  })

  it('opens the home page, else the first screen', () => {
    expect(screenAt('', screens).name).toBe('home')
    expect(screenAt('#/gone/x', screens)).toEqual({ name: 'home', at: '' })
    expect(screenAt('#/costs/%', screens).at).toBe('')
    expect(screenAt('', ['about', 'team']).name).toBe('about')
  })
})

describe('the player', () => {
  const data: PlayData = {
    name: 'App',
    screens: [
      { name: 'costs', variant: 'reference' },
      { name: 'home', variant: 'proposal' },
    ],
    routes: [],
    scenarios: [
      {
        name: 'spike',
        error: null,
        scenario: {
          name: 'spike',
          title: 'Costs spike',
          covers: [],
          steps: [
            { page: 'home', text: 'All is well.', changes: [] },
            { page: 'costs', text: 'Costs go up.', at: 'daily', changes: [] },
          ],
        },
      },
    ],
    calmStart: {},
  }
  let root: Root
  const src = () => document.querySelector('iframe')?.getAttribute('src')
  const press = async (label: string) => {
    const found = [...document.querySelectorAll('button')].find((b) =>
      b.textContent.includes(label),
    )
    await act(async () => {
      found?.click()
      // jsdom sends hashchange in a later task.
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
  }

  beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    window.location.hash = ''
    document.body.innerHTML = '<div id="root"></div>'
    root = createRoot(document.getElementById('root') as HTMLElement)
    await act(async () => root.render(createElement(Player, { data })))
  })
  afterEach(async () => {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  })

  it('opens the home page, with relative urls and no Inspect', () => {
    expect(src()).toBe('design/proposals/screens/home.html')
    expect(document.querySelector('[aria-label="Dark mode"]')).not.toBeNull()
    expect(document.querySelector('[aria-label="Inspect"]')).toBeNull()
  })

  it('plays a scenario across the screens', async () => {
    await press('Scenarios (1)')
    await press('Costs spike')
    expect(document.body.textContent).toContain('All is well.')
    await press('Next')
    expect(document.body.textContent).toContain('Costs go up.')
    expect(window.location.hash).toBe('#/costs/daily')
    expect(src()).toBe('design/screens/costs.html')
  })
})
