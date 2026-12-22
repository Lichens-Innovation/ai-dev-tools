// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { isTrigger, playScene, sceneOf } from '../src/scenario/play'
import { parseCalmStart, parseScenario } from '../src/scenario/scenario'

const source = {
  title: 'An alarm fires',
  covers: ['HOME-4'],
  steps: [
    {
      page: 'home',
      text: 'All is well',
      changes: [{ select: '#count', text: '0' }],
    },
    {
      page: 'home',
      text: 'An alarm fires',
      changes: [
        {
          select: '#count',
          text: '1',
          attributes: { class: 'bad', title: null },
        },
        { select: 'ul', append: '<li>High memory</li>' },
      ],
    },
    { page: 'detail', text: 'The user opens it', changes: [] },
    {
      page: 'home',
      text: 'It is over',
      changes: [{ select: 'li:last-child', remove: true }],
    },
  ],
}

const scenario = () => {
  const file = parseScenario('alarm', JSON.stringify(source))
  if (!file.scenario) throw new Error(file.error)
  return file.scenario
}

const page = () => {
  const doc = document.implementation.createHTMLDocument('page')
  doc.body.innerHTML =
    '<b id="count" title="t">2</b><ul><li>First</li></ul><details><summary>s</summary></details>'
  return doc
}

describe('parseScenario', () => {
  it('reads a scenario and names it after its file', () => {
    expect(scenario()).toMatchObject({ name: 'alarm', title: 'An alarm fires' })
  })

  it('says why a file cannot be played', () => {
    expect(parseScenario('x', '{').error).toBeTruthy()
    expect(parseScenario('x', '{"title":"T","steps":[]}').error).toMatch(
      /^steps/,
    )
    const step = { page: 'home', text: 'x', changes: [{ select: 'p' }] }
    expect(
      parseScenario('x', JSON.stringify({ title: 'T', steps: [step] })).error,
    ).toMatch(/^steps\.0\.changes\.0: A change needs/)
    expect(
      parseScenario(
        'x',
        JSON.stringify({ title: 'T', steps: [{ ...step, page: '../x' }] }),
      ).error,
    ).toMatch(/^steps\.0\.page/)
  })
})

describe('parseCalmStart', () => {
  it('reads the changes of each screen, or says why it cannot', () => {
    const home = [{ select: '#count', text: '0' }]
    expect(parseCalmStart(JSON.stringify({ home }))).toEqual({
      start: { home },
      error: null,
    })
    expect(parseCalmStart('{"home":[{"select":"p"}]}').error).toMatch(
      /^home\.0: A change needs/,
    )
    expect(parseCalmStart('{').error).toBeTruthy()
  })
})

describe('sceneOf', () => {
  it('puts the calm start before the steps, on every page, never as fresh', () => {
    const s = scenario()
    const calm = { select: 'p', text: 'calm' }
    const start = { home: [calm], costs: [calm] }
    const home = sceneOf(s, 1, 'home', start)
    expect(home.changes).toHaveLength(4)
    expect(home.changes[0]).toEqual(calm)
    expect(home.fresh).toBe(2)
    expect(sceneOf(s, 1, 'costs', start)).toEqual({ changes: [calm], fresh: 0 })
    expect(sceneOf(s, 1, 'docs', start).changes).toEqual([])
  })

  it('adds up the steps of a page, and only counts the current one as fresh', () => {
    const s = scenario()
    expect(sceneOf(s, 0, 'home')).toMatchObject({ fresh: 0 })
    expect(sceneOf(s, 1, 'home').changes).toHaveLength(3)
    expect(sceneOf(s, 1, 'home').fresh).toBe(2)
    expect(sceneOf(s, 2, 'home')).toMatchObject({ fresh: 0 })
    expect(sceneOf(s, 2, 'home').changes).toHaveLength(3)
    expect(sceneOf(s, 2, 'detail').changes).toEqual([])
  })

  it('counts nothing as fresh on the first visit to a page: it sets the stage', () => {
    const s = scenario()
    s.steps[2].changes = [{ select: '#count', text: '9' }]
    expect(sceneOf(s, 2, 'detail')).toMatchObject({ fresh: 0 })
    expect(sceneOf(s, 2, 'detail').changes).toHaveLength(1)
  })
})

describe('playScene', () => {
  it('changes the page, and gives the elements of the current step', () => {
    const doc = page()
    const { touched, missing } = playScene(doc, sceneOf(scenario(), 1, 'home'))
    const count = doc.getElementById('count')!
    expect(count.outerHTML).toBe('<b id="count" class="bad">1</b>')
    expect(doc.querySelectorAll('li')).toHaveLength(2)
    expect(touched).toEqual([count, doc.querySelector('ul')])
    expect(missing).toEqual([])
  })

  it('keeps what the user opened when going forward', () => {
    const doc = page()
    playScene(doc, sceneOf(scenario(), 0, 'home'))
    doc.querySelector('details')!.open = true
    playScene(doc, sceneOf(scenario(), 1, 'home'))
    expect(doc.querySelector('details')!.open).toBe(true)
    expect(doc.querySelectorAll('li')).toHaveLength(2)
  })

  it('does not apply a step twice', () => {
    const doc = page()
    playScene(doc, sceneOf(scenario(), 1, 'home'))
    expect(playScene(doc, sceneOf(scenario(), 1, 'home')).touched).toEqual([])
    expect(doc.querySelectorAll('li')).toHaveLength(2)
  })

  it('goes back, and returns to the page as designed', () => {
    const doc = page()
    const designed = doc.body.innerHTML
    playScene(doc, sceneOf(scenario(), 3, 'home'))
    playScene(doc, sceneOf(scenario(), 0, 'home'))
    expect(doc.getElementById('count')!.textContent).toBe('0')
    expect(doc.querySelectorAll('li')).toHaveLength(1)
    playScene(doc, null)
    expect(doc.body.innerHTML).toBe(designed)
    playScene(doc, sceneOf(scenario(), 1, 'home'))
    playScene(doc, null)
    expect(doc.body.innerHTML).toBe(designed)
  })

  it('reports the selectors that match nothing, invalid ones too', () => {
    const scene = {
      changes: [
        { select: '#gone', text: 'x' },
        { select: '##', text: 'x' },
      ],
      fresh: 2,
    }
    const doc = page()
    expect(playScene(doc, scene).missing).toEqual(['#gone', '##'])
    // Still true when nothing new is applied.
    expect(playScene(doc, scene).missing).toEqual(['#gone', '##'])
  })
})

describe('isTrigger', () => {
  it('takes a click inside the element', () => {
    const doc = page()
    const li = doc.querySelector('li')
    expect(isTrigger(li, 'ul')).toBe(true)
    expect(isTrigger(li, '#count')).toBe(false)
    expect(isTrigger(li, '##')).toBe(false)
    expect(isTrigger(null, 'ul')).toBe(false)
  })
})
