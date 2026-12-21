// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { fitText, generateWireframe } from '../src/wireframe/generate'
import type { Generated, Look, Probe } from '../src/wireframe/generate'
import type { Box } from '../src/server/wireframe'

/**
 * The "home" screen, version c, of a real project (an instance list of `<details>` rows whose summary is a grid), and
 * a probe that lays it out the way a browser does: rows stacked, a summary of four columns, open rows followed by a
 * grid of details. jsdom has no layout, so the boxes are computed here from the page's structure; display and looks
 * follow its stylesheet. Closed rows still report a box for their body, overlapping the next row (a browser's layout
 * can do that too): the generator must not trust it.
 */
const html = readFileSync(
  path.resolve(import.meta.dirname, 'fixtures/pages/home-c.html'),
  'utf8',
)

const WIDTH = 1280
const FLEX = new Set(['topbar', 'main', 'list'])
const BLOCK = new Set([
  'DIV',
  'P',
  'H1',
  'H2',
  'SECTION',
  'MAIN',
  'HEADER',
  'DL',
  'DETAILS',
  'DT',
  'DD',
])

const displayOf = (el: Element): string => {
  const open = el.closest('.inst[open]') !== null
  if (el.matches('.less')) return open ? 'inline' : 'none'
  if (el.matches('.more')) return open ? 'none' : 'inline'
  if (el.matches('summary, .detail')) return 'grid'
  if (el.matches('.name, .tags') || FLEX.has(el.id)) return 'flex'
  if (el.matches('.status, .toggle')) return 'inline-flex'
  if (el.matches('.chev, button')) return 'inline-block'
  const base = BLOCK.has(el.tagName) ? 'block' : 'inline'
  // A flex or grid item is blockified.
  const parent = el.parentElement
  return base === 'inline' && parent && /^(flex|grid)$/.test(displayOf(parent))
    ? 'block'
    : base
}

const filled = (el: Element) =>
  el.matches('#topbar, #refresh, .inst, .detail, .status, .tag')
const bordered = (el: Element) =>
  el.matches('#topbar, #refresh, .inst, .detail, .tag, .toggle')

const look = (el: Element): Look => ({
  display: displayOf(el),
  visibility: 'visible',
  opacity: 1,
  backgroundColor: filled(el) ? 'rgb(240, 240, 240)' : 'rgba(0, 0, 0, 0)',
  backgroundImage: 'none',
  borderWidth: bordered(el) ? 1 : 0,
  boxShadow: 'none',
  fontSize: el.matches('small, .status, .tag, .toggle, dt, dd') ? 14 : 16,
  fontWeight: 400,
})

const COLS = 5
const ITEM = { width: 176, height: 40, gap: 16 }

/** Boxes of every element of the page, in page pixels. */
function layout(doc: Document): { boxes: Map<Element, Box>; height: number } {
  const boxes = new Map<Element, Box>()
  const at = (
    sel: string,
    x: number,
    y: number,
    width: number,
    height: number,
    root: ParentNode = doc,
  ) => {
    const el = root.querySelector(sel)
    if (el) boxes.set(el, { x, y, width, height })
  }
  at('#topbar', 0, 0, WIDTH, 64)
  at('#brand', 24, 16, 220, 32)
  at('#refresh', 1136, 12, 120, 40)
  at('#title', 152, 88, 976, 36)
  at('#lede', 152, 124, 976, 24)
  at('#list-h', 152, 172, 976, 28)

  let y = 216
  const list = doc.querySelector('#list') as Element
  for (const row of list.children) {
    const open = row.hasAttribute('open')
    const items = row.querySelectorAll('.detail > div')
    const rows =
      Math.ceil([...items].filter((d) => !d.matches('.note')).length / COLS) +
      (row.querySelector('.note') ? 1 : 0)
    const detailHeight =
      1 + 16 + rows * ITEM.height + (rows - 1) * ITEM.gap + 16
    boxes.set(row, {
      x: 152,
      y,
      width: 976,
      height: 74 + (open ? detailHeight : 0),
    })
    const s = row.querySelector('summary') as Element
    boxes.set(s, { x: 153, y: y + 1, width: 974, height: 72 })
    at('.name', 169, y + 17, 250, 40, s)
    at('.name strong', 169, y + 17, 250, 20, s)
    at('.name small', 169, y + 37, 250, 20, s)
    at('.status', 435, y + 22, 120, 28, s)
    at('.status > span', 443, y + 28, 12, 16, s)
    at('.tags', 571, y + 24, 300, 24, s)
    s.querySelectorAll('.tag').forEach((t, i) => {
      boxes.set(t, { x: 571 + i * 60, y: y + 24, width: 52, height: 24 })
    })
    at('.toggle', 999, y + 18, 112, 36, s)
    at('.toggle .chev', 1007, y + 28, 16, 16, s)
    at('.toggle .more', 1027, y + 28, 80, 16, s)
    at('.toggle .less', 1027, y + 28, 80, 16, s)

    const dl = row.querySelector('.detail') as Element
    // Open or closed, the body gets a box: the closed one lies over the next row.
    boxes.set(dl, { x: 153, y: y + 74, width: 974, height: detailHeight })
    let slot = 0
    dl.querySelectorAll(':scope > div').forEach((d) => {
      const note = d.matches('.note')
      if (note) slot = Math.ceil(slot / COLS) * COLS
      const col = slot % COLS
      const line = Math.floor(slot / COLS)
      const box: Box = {
        x: 169 + (note ? 0 : col * (ITEM.width + ITEM.gap)),
        y: y + 74 + 17 + line * (ITEM.height + ITEM.gap),
        width: note ? 944 : ITEM.width,
        height: note ? 24 : ITEM.height,
      }
      boxes.set(d, box)
      const dt = d.querySelector('dt')
      const dd = d.querySelector('dd')
      if (dt) boxes.set(dt, { ...box, height: 20 })
      if (dd) boxes.set(dd, { ...box, y: box.y + 20, height: 20 })
      slot += note ? COLS : 1
    })
    y += (open ? 74 + detailHeight : 74) + 8
  }
  const listBottom = y - 8
  at('#list', 152, 216, 976, listBottom - 216)
  at('section', 152, 172, 976, listBottom - 172)
  at('#main', 128, 64, 1024, listBottom + 24 - 64)
  at('#app', 0, 0, WIDTH, listBottom + 24)
  boxes.set(doc.body, { x: 0, y: 0, width: WIDTH, height: listBottom + 24 })
  return { boxes, height: listBottom + 24 }
}

let doc: Document
let out: Generated
let texts: string[]

const rectOf = (s: Generated['skeletons'][number]): Box => ({
  x: s.x,
  y: s.y,
  width: s.width ?? 0,
  height: s.height ?? 0,
})
const element = (s: Generated['skeletons'][number]) =>
  doc.querySelector(s.customData.source.selector)

beforeAll(() => {
  document.documentElement.innerHTML = html
  doc = document
  const { boxes } = layout(doc)
  const probe: Probe = {
    box: (el) => boxes.get(el) ?? { x: 0, y: 0, width: 0, height: 0 },
    look,
    textBox: (node) => {
      const parent = node.parentElement
      const box = parent && boxes.get(parent)
      return box ? { ...box, x: box.x + 20, width: box.width - 28 } : null
    },
  }
  out = generateWireframe(doc, probe, { width: WIDTH, idPrefix: 'h' })
  texts = out.skeletons.flatMap((s) =>
    [s.text, s.label?.text].filter((t): t is string => !!t),
  )
})

describe('wireframe of the home screen (version c)', () => {
  it('skips the body of a closed <details> and keeps the open ones', () => {
    const joined = texts.join('\n')
    // Open rows: dev and demo.
    for (const kept of [
      '10.0.12.34',
      '10.0.12.58',
      'No heartbeat for 38 minutes',
    ]) {
      expect(joined).toContain(kept)
    }
    // Closed rows: staging, prod, sandbox.
    for (const dropped of [
      '10.0.14.7',
      '10.0.20.15',
      'm5.xlarge',
      '10.0.16.90',
      't3.small',
    ]) {
      expect(joined).not.toContain(dropped)
    }
    const bodies = out.skeletons.filter((s) => element(s)?.matches('.detail'))
    expect(bodies).toHaveLength(2)
    // A closed row is drawn as its summary only, and its toggle says "Show details".
    const rows = out.skeletons.filter((s) =>
      element(s)?.matches('details.inst'),
    )
    expect(rows).toHaveLength(5)
    expect(rows.map((r) => r.height)).toEqual([
      expect.any(Number),
      expect.any(Number),
      74,
      74,
      74,
    ])
    expect(texts.filter((t) => t.includes('Show details'))).toHaveLength(3)
    expect(texts.filter((t) => t.includes('Hide details'))).toHaveLength(2)
    expect(joined).not.toMatch(
      /Show details\s*Hide details|Hide details\s*Show details/,
    )
  })

  it('draws a grid summary as separate shapes at their own positions', () => {
    const row = doc.querySelector('details.inst') as Element
    const mine = out.skeletons.filter((s) => {
      const el = element(s)
      return el && row.contains(el) && el.closest('summary')
    })
    const text = (t: string) =>
      mine.find((s) => s.text === t || s.label?.text === t)
    const strong = text('bxl-dev-app-01')
    const small = text('i-0a1b2c3d4e5f60001')
    expect(strong).toBeDefined()
    expect(small).toBeDefined()
    // The name and the instance id are stacked, not one line.
    expect(small!.y).toBeGreaterThan(strong!.y)
    expect(small!.x).toBe(strong!.x)
    expect(
      texts.some((t) => t.includes('bxl-dev-app-01') && t.includes('i-0a1b')),
    ).toBe(false)

    // The status is a pill of its own, with its glyph spaced from its word.
    const status = text('● Running')!
    expect(status).toMatchObject({ type: 'rectangle', roundness: { type: 2 } })
    // Each tag is its own pill, side by side.
    const noa = text('Noa')!
    const yvan = text('Yvan')!
    expect(noa).toMatchObject({ type: 'rectangle', roundness: { type: 2 } })
    expect(yvan.y).toBe(noa.y)
    expect(yvan.x).toBeGreaterThan(noa.x + noa.width!)
    // The toggle is a button (outlined, rounded), not text.
    const toggle = text('▾ Hide details')!
    expect(toggle).toMatchObject({ type: 'rectangle', roundness: { type: 3 } })
    expect(toggle.backgroundColor).toBeUndefined()
    // Left to right: name, status, tags, toggle.
    expect(strong!.x).toBeLessThan(status.x)
    expect(status.x).toBeLessThan(noa.x)
    expect(noa.x).toBeLessThan(toggle.x)
  })

  it('keeps the rows apart, and parents around their children', () => {
    const rows = out.skeletons
      .filter((s) => element(s)?.matches('details.inst'))
      .map(rectOf)
      .sort((a, b) => a.y - b.y)
    rows.slice(1).forEach((r, i) => {
      expect(r.y).toBeGreaterThanOrEqual(rows[i].y + rows[i].height)
    })

    // An open row holds its summary and its details area, down to the last line of the details.
    const open = out.skeletons.find((s) => element(s)?.matches('details.inst'))!
    const details = out.skeletons.filter(
      (s) =>
        element(s)?.closest('details.inst') === element(open) &&
        s !== open &&
        s.customData.source.origin,
    )
    const bottom = Math.max(
      ...details.map((s) => {
        const o = s.customData.source.origin
        return o.y + o.height
      }),
    )
    expect(rectOf(open).y + rectOf(open).height).toBeGreaterThanOrEqual(bottom)

    // Every shape lies inside the container it is grouped under.
    const byGroup = new Map(
      out.skeletons
        .filter((s) => s.customData.source.group)
        .map((s) => [s.customData.source.group, s] as const),
    )
    for (const s of out.skeletons) {
      const parent = byGroup.get(s.groupIds?.[0])
      if (!parent) continue
      const p = rectOf(parent)
      const o = s.customData.source.origin
      expect(o.x).toBeGreaterThanOrEqual(p.x)
      expect(o.y).toBeGreaterThanOrEqual(p.y)
      expect(o.x + o.width).toBeLessThanOrEqual(p.x + p.width)
      expect(o.y + o.height).toBeLessThanOrEqual(p.y + p.height)
    }
  })

  it('frames regions the page does not outline faintly, and squares a band that spans its card', () => {
    const of = (sel: string) =>
      out.skeletons.find((s) => element(s)?.matches(sel))!
    // The section, main, the list and the plain divs are invisible in the page, so nothing is drawn for them.
    const invisible = out.skeletons.filter((s) =>
      element(s)?.matches('section, main, #list, #app, #main'),
    )
    expect(invisible).toEqual([])
    // A card is a rounded box; its details area (edge to edge inside it) and the top bar (edge to edge on the page) are square.
    expect(of('details.inst')).toMatchObject({ roundness: { type: 3 } })
    expect(of('.detail').roundness).toBeNull()
    expect(of('header').roundness).toBeNull()
  })

  it('never cuts or glues text', () => {
    const joined = texts.join('\n')
    for (const whole of [
      'Last checked 2 minutes ago. Sample data.',
      'bxl-racinette / AWS monitor',
      'eu-west-3',
      '10.0.12.34',
      'Refresh now',
      '▾ Hide details',
      '▾ Show details',
    ]) {
      expect(joined).toContain(whole)
    }
    expect(joined).not.toContain('…')
    expect(joined).not.toMatch(/Show detailsHi|Hide detailsHi|detailsHic/)
  })
})

describe('generateWireframe containment', () => {
  const probe: Probe = {
    box: (el) => {
      const [x = 0, y = 0, width = 0, height = 0] = (
        el.getAttribute('data-box') ?? '0,0,720,1000'
      )
        .split(',')
        .map(Number)
      return { x, y, width, height }
    },
    look: (el) => ({
      display: 'block',
      visibility: 'visible',
      opacity: 1,
      backgroundColor: 'rgba(0, 0, 0, 0)',
      backgroundImage: 'none',
      borderWidth: el.tagName === 'SECTION' ? 1 : 0,
      boxShadow: 'none',
      fontSize: 16,
      fontWeight: 400,
    }),
    textBox: () => null,
  }

  it('grows a container that is shorter than its content', () => {
    document.body.innerHTML = `
      <section id="s" data-box="20,20,300,100">
        <p data-box="30,30,200,20">first</p>
        <p data-box="30,140,200,40">last row hangs outside</p>
      </section>`
    const { skeletons } = generateWireframe(document, probe, {
      width: 720,
      idPrefix: 'c',
    })
    const section = skeletons[0]
    expect(section.y + (section.height ?? 0)).toBeGreaterThanOrEqual(180)
    expect(section.customData.source.origin.height).toBe(section.height)
    expect(section.x).toBe(20)
  })
})

describe('fitText', () => {
  it('keeps a one-line box on one line, and never shortens a word', () => {
    expect(
      fitText('Last checked 2 minutes ago. Sample data.', 120, 20, 16),
    ).toBe('Last checked 2 minutes ago. Sample data.')
    expect(fitText('10.0.12.34', 20, 40, 16)).toBe('10.0.12.34')
    expect(fitText('eu-west-3 region', 30, 60, 16)).toBe('eu-west-3\nregion')
  })

  it('wraps a tall box at word boundaries without dropping text', () => {
    const wrapped = fitText('one two three four five six seven', 90, 120, 16)
    expect(wrapped.replace(/\n/g, ' ')).toBe(
      'one two three four five six seven',
    )
    expect(wrapped).toContain('\n')
    expect(wrapped).not.toContain('…')
  })
})
