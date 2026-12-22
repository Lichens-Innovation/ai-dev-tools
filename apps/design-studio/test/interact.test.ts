// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import {
  guardNavigation,
  isInteractShortcut,
  otherInteract,
} from '../src/inspector/interact'
import { attachPicker, clearMark } from '../src/inspector/picker'

const page = (body: string) => {
  const doc = document.implementation.createHTMLDocument('page')
  doc.body.innerHTML = body
  return doc
}

const setup = (body: string) => {
  const doc = page(body)
  let mode: 'inspect' | 'play' = 'inspect'
  const onPick = vi.fn()
  attachPicker(doc, onPick, () => mode === 'inspect')
  guardNavigation(doc, () => mode === 'play')
  return {
    doc,
    onPick,
    set: (m: 'inspect' | 'play') => (mode = m),
  }
}

describe('interact mode', () => {
  it('switches between inspect and play', () => {
    expect(otherInteract('inspect')).toBe('play')
    expect(otherInteract('play')).toBe('inspect')
  })

  it('recognises Alt+Shift+P only', () => {
    const key = {
      code: 'KeyP',
      altKey: true,
      shiftKey: true,
      ctrlKey: false,
      metaKey: false,
    }
    expect(isInteractShortcut(key)).toBe(true)
    expect(isInteractShortcut({ ...key, shiftKey: false })).toBe(false)
    expect(isInteractShortcut({ ...key, ctrlKey: true })).toBe(false)
    expect(isInteractShortcut({ ...key, code: 'KeyO' })).toBe(false)
  })

  it('picks and blocks the click in Inspect, then leaves it alone in Play', () => {
    const { doc, onPick, set } = setup(
      '<details><summary id="s">More</summary><p>Body</p></details>',
    )
    const details = doc.querySelector('details')!
    const summary = doc.getElementById('s')!

    summary.click()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(details.open).toBe(false)
    expect(summary.hasAttribute('data-ds-picked')).toBe(true)

    set('play')
    clearMark(doc)
    summary.click()
    expect(onPick).toHaveBeenCalledTimes(1)
    expect(summary.hasAttribute('data-ds-picked')).toBe(false)
  })

  it('toggles a <details> in Play', () => {
    const { doc, onPick, set } = setup(
      '<details><summary id="s">More</summary><p>Body</p></details>',
    )
    set('play')
    const details = doc.querySelector('details')!
    doc.getElementById('s')!.click()
    expect(details.open).toBe(true)
    doc.getElementById('s')!.click()
    expect(details.open).toBe(false)
    expect(onPick).not.toHaveBeenCalled()
  })

  it('hands a cancelled link to follow, in Play only', () => {
    const doc = page(
      '<a href="/costs#top"><b id="out">x</b></a><a id="in" href="#sec">s</a>',
    )
    let play = false
    const follow = vi.fn()
    guardNavigation(doc, () => play, follow)
    doc.addEventListener('click', (e) => e.preventDefault())
    doc.getElementById('out')!.click()
    play = true
    doc.getElementById('in')!.click()
    expect(follow).not.toHaveBeenCalled()
    doc.getElementById('out')!.click()
    expect(follow).toHaveBeenCalledTimes(1)
    expect(follow).toHaveBeenCalledWith('/costs#top')
  })

  it('cancels outside links and submits in Play, keeps #id links', () => {
    const { doc, set } = setup(
      '<a id="out" href="https://example.com/x">x</a><a id="in" href="#sec">s</a><form><button id="go">go</button></form>',
    )
    set('play')
    const fire = (id: string) => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      doc.getElementById(id)!.dispatchEvent(event)
      return event.defaultPrevented
    }
    expect(fire('out')).toBe(true)
    expect(fire('in')).toBe(false)
    const submit = new Event('submit', { bubbles: true, cancelable: true })
    doc.querySelector('form')!.dispatchEvent(submit)
    expect(submit.defaultPrevented).toBe(true)
  })
})
