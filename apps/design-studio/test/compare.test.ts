// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PageFrame } from '#/components/shell/page-frame'
import { ScenarioProvider, useScenarios } from '#/scenario/scenario-state'
import { ShellProvider } from '#/studio/shell-state'

let root: Root
let box: HTMLElement

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // Half of a 1400px window, for a page designed at 1400px.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly changed: () => void) {}
      observe(el: Element) {
        Object.defineProperty(el, 'clientWidth', { value: 1400 })
        this.changed()
      }
      disconnect() {}
    },
  )
  box = document.body.appendChild(document.createElement('div'))
  root = createRoot(box)
})
afterEach(() => {
  act(() => root.unmount())
  box.remove()
  vi.unstubAllGlobals()
})

const frame = (compare: string | null) =>
  createElement(
    ShellProvider,
    { root: 'test', playOnly: true, children: null },
    createElement(PageFrame, {
      page: { kind: 'screen', name: 'home' },
      variant: 'proposal',
      compare: compare
        ? {
            version: compare,
            width: 1400,
            header: (side) => createElement('header', null, `side ${side}`),
          }
        : null,
    }),
  )
const iframes = () => [...box.querySelectorAll('iframe')]

describe('comparing two versions', () => {
  it('shows both side by side, laid out at the page width and scaled to fit', () => {
    act(() => root.render(frame('b')))
    expect(iframes().map((f) => f.getAttribute('src'))).toEqual([
      '/render/proposals/screens/home.html',
      '/render/proposals/screens/home.b.html',
    ])
    expect(iframes()[0].style.width).toBe('200%')
    expect(iframes()[0].style.transform).toBe('scale(0.5)')
    expect(box.textContent).toBe('side 0side 1')
  })

  it('goes back to one full-size version without reloading it', () => {
    act(() => root.render(frame('b')))
    const [left] = iframes()
    act(() => root.render(frame(null)))
    expect(iframes()).toEqual([left])
    expect(left.style.width).toBe('100%')
    expect(left.style.transform).toBe('')
  })
})

describe('a step that does not match', () => {
  it('blames the alternate only when version A matches', () => {
    let state!: ReturnType<typeof useScenarios>
    const Probe = () => {
      state = useScenarios()
      return null
    }
    act(() =>
      root.render(
        createElement(
          ScenarioProvider,
          {
            files: [],
            calmStart: { start: {}, error: null },
            screens: [],
            page: null,
            open: () => {},
            children: null,
          },
          createElement(Probe),
        ),
      ),
    )
    act(() => state.reportMissing(['#x'], ['b']))
    expect(state.unmatched).toEqual(['b'])
    act(() => state.reportMissing(['#x'], ['a', 'b']))
    expect(state.unmatched).toEqual([])
    expect(state.missing).toEqual(['#x'])
  })
})
