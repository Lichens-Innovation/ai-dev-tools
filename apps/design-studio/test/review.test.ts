// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ReviewFooter } from '#/components/shell/review-footer'
import { focusChange } from '#/review/focus'
import { isAnswered, parseReview } from '#/review/review'
import type { ReviewItem } from '#/review/review'
import { ReviewProvider, useReview } from '#/review/review-state'
import { ShellProvider } from '#/studio/shell-state'

const item = (id: string, more: Partial<ReviewItem> = {}): ReviewItem => ({
  id,
  title: `Change ${id}`,
  page: 'home',
  version: 'b',
  covers: ['HOME-1'],
  ...more,
})

describe('parseReview', () => {
  it('reads the changes, with their answers', () => {
    const items = [
      item('one'),
      item('two', { answer: { verdict: 'keep', comment: '' } }),
    ]
    expect(parseReview(JSON.stringify({ items }))).toEqual({
      items,
      error: null,
    })
  })

  it('says why a file cannot be read', () => {
    const twice = { items: [item('one'), item('one')] }
    expect(parseReview(JSON.stringify(twice)).error).toContain('same id')
    const typo = { items: [{ ...item('one'), selector: '#x' }] }
    expect(parseReview(JSON.stringify(typo)).error).toContain('selector')
    expect(parseReview('{').error).not.toBeNull()
  })

  it('counts a verdict or a comment as an answer', () => {
    const answered = (verdict: 'drop' | null, comment: string) =>
      isAnswered(item('one', { answer: { verdict, comment } }))
    expect(answered('drop', '')).toBe(true)
    expect(answered(null, 'shorter')).toBe(true)
    expect(answered(null, ' ')).toBe(false)
    expect(isAnswered(item('one'))).toBe(false)
  })
})

describe('focusChange', () => {
  const cancel = vi.fn()
  beforeEach(() => {
    cancel.mockClear()
    // Not in jsdom.
    Element.prototype.animate = vi.fn(() => ({ cancel }) as never)
    Element.prototype.scrollIntoView = vi.fn()
  })
  const page = (html: string) => {
    const doc = document.implementation.createHTMLDocument()
    doc.body.innerHTML = html
    Object.defineProperty(doc, 'defaultView', { value: window })
    return doc
  }

  it('opens what holds the change, outlines it, and puts the page back', () => {
    const doc = page(
      '<details><input type="checkbox" id="more"><p id="new">New</p></details>',
    )
    const { found, clear } = focusChange(doc, { select: '#new', open: '#more' })
    expect(found).toBe(true)
    expect(doc.querySelector('details')?.open).toBe(true)
    expect(doc.querySelector('input')?.checked).toBe(true)
    expect(doc.getElementById('new')?.animate).toHaveBeenCalledOnce()
    clear()
    expect(doc.querySelector('input')?.checked).toBe(false)
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('closes a popover left open and opens the right one', () => {
    const doc = page('<div popover id="old"></div><div popover id="dlg"></div>')
    const calls: string[] = []
    for (const el of doc.querySelectorAll<HTMLElement>('[popover]')) {
      el.showPopover = () => calls.push(`show ${el.id}`) as never
      el.hidePopover = () => void calls.push(`hide ${el.id}`)
    }
    const { clear } = focusChange(doc, { select: '#dlg', open: '#dlg' })
    expect(calls).toEqual(['hide old', 'show dlg'])
    clear()
    expect(calls.at(-1)).toBe('hide dlg')
  })

  it('says when the change is not there', () => {
    const doc = page('<p>Old</p>')
    expect(focusChange(doc, { select: '#new' }).found).toBe(false)
    expect(focusChange(doc, { select: '][' }).found).toBe(false)
    expect(focusChange(doc, {}).found).toBe(true)
  })
})

describe('reviewing in Play', () => {
  let root: Root
  let box: HTMLElement
  const open = vi.fn()
  const save = vi.fn(() => Promise.resolve(null))
  let state: ReturnType<typeof useReview>

  function Probe() {
    state = useReview()
    return createElement(ReviewFooter)
  }
  const render = (
    items: ReviewItem[],
    shown: { page: string; versions: string[] } | null = null,
  ) =>
    act(() =>
      root.render(
        createElement(
          ShellProvider,
          { root: 'test', playOnly: true, children: null },
          createElement(
            ReviewProvider,
            {
              review: { items, error: null },
              versions: (page) => (page === 'home' ? ['a', 'b'] : null),
              shown,
              open,
              save,
              children: null,
            },
            createElement(Probe),
          ),
        ),
      ),
    )
  const press = (name: string) =>
    act(() => {
      const found = [...box.querySelectorAll('button')].find((b) =>
        b.textContent.startsWith(name),
      )
      if (!found) throw new Error(`No button "${name}"`)
      found.click()
    })

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    open.mockClear()
    save.mockClear()
    box = document.body.appendChild(document.createElement('div'))
    root = createRoot(box)
  })
  afterEach(() => {
    act(() => root.unmount())
    box.remove()
    vi.unstubAllGlobals()
  })

  it('starts on the first change without an answer, with the list open', () => {
    const items = [
      item('one', { answer: { verdict: 'keep', comment: '' } }),
      item('two', { question: 'For everyone?' }),
    ]
    render(items)
    expect(box.textContent).toBe('')
    act(() => state.start())
    expect(open).toHaveBeenCalledWith('home', 'b')
    expect(box.querySelectorAll('#review-list li')).toHaveLength(2)
    expect(box.textContent).toContain('1/2 answered')
    expect(box.textContent).toContain('For everyone?')
  })

  it('opens a change from the list, and points at it again when chosen again', () => {
    const items = [item('one', { select: '#new' }), item('two')]
    render(items, { page: 'home', versions: ['b'] })
    act(() => state.start())
    press('Change one')
    expect(box.querySelector('#review-list')).toBeNull()
    const first = state.focus
    expect(first).toMatchObject({ select: '#new' })
    act(() => state.show('one'))
    expect(state.focus).not.toBe(first)
  })

  it('saves the verdict, takes it back on a second press', () => {
    render([item('one')])
    act(() => state.start())
    press('Keep')
    expect(save).toHaveBeenLastCalledWith('one', { verdict: 'keep' })
    render([item('one', { answer: { verdict: 'keep', comment: '' } })])
    expect(box.textContent).toContain('tell Claude you are done')
    press('Keep')
    expect(save).toHaveBeenLastCalledWith('one', { verdict: null })
  })

  it('says when a change cannot be shown', () => {
    render([item('one', { page: 'gone' })])
    act(() => state.start())
    expect(open).not.toHaveBeenCalled()
    expect(state.problem).toContain('no page named gone')

    render([item('one')], { page: 'home', versions: ['b', 'a'] })
    act(() => state.reportUnfocused(['a']))
    expect(state.problem).toBeNull()
    act(() => state.reportUnfocused(['a', 'b']))
    expect(state.problem).toContain('not found')
  })

  it('offers the way back from another page or version', () => {
    render([item('one')], { page: 'home', versions: ['a'] })
    act(() => state.start())
    expect(state.away).toBe(true)
    press('Back to this change')
    expect(open).toHaveBeenCalledTimes(2)
    render([item('one')], { page: 'home', versions: ['b'] })
    expect(state.away).toBe(false)
  })
})
