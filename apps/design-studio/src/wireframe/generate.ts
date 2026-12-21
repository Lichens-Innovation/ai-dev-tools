/**
 * Draws a rendered page as an Excalidraw wireframe: one clean-lined shape per thing a person sees (boxes, text, buttons,
 * inputs, images, icons), placed where the page lays it out, grouped by the container it sits in. Each shape remembers
 * the element it stands for (`customData.source`), so Claude can tell what the user moved, resized, retexted or
 * deleted. Pure over a document and a probe (measures and computed styles), so jsdom tests can drive it; the browser
 * probe is `probeOf(window)`. The output is Excalidraw element skeletons, for `convertToExcalidrawElements`.
 */
import { selectorFor } from '#/inspector/trace'
import type { Box, ShapeSource } from '#/server/wireframe'

export interface Look {
  display: string
  visibility: string
  opacity: number
  backgroundColor: string
  backgroundImage: string
  borderWidth: number
  boxShadow: string
  fontSize: number
  fontWeight: number
}

/** How the generator sees the page: boxes in page pixels and the computed styles it needs. */
export interface Probe {
  box: (el: Element) => Box
  look: (el: Element) => Look
  /** The box of a text node (null when it cannot be measured). */
  textBox: (node: Text) => Box | null
}

/** An Excalidraw element skeleton (the subset this file writes). */
export interface Skeleton {
  id: string
  type: 'rectangle' | 'ellipse' | 'text' | 'line'
  x: number
  y: number
  width?: number
  height?: number
  text?: string
  fontSize?: number
  strokeColor?: string
  backgroundColor?: string
  fillStyle?: 'hachure' | 'cross-hatch' | 'solid'
  strokeWidth?: number
  strokeStyle?: 'solid' | 'dashed'
  roundness?: { type: number } | null
  roughness?: number
  fontFamily?: number
  groupIds?: string[]
  label?: {
    text: string
    fontSize?: number
    fontFamily?: number
    strokeColor?: string
    textAlign?: 'left' | 'center'
  }
  customData: { source: ShapeSource }
}

export interface Generated {
  skeletons: Skeleton[]
  /** Every generated shape and its element's selector (the scene's `studio.generated`). */
  generated: { id: string; selector: string }[]
  /** True when the page had more than `maxShapes` shapes: the rest were left out. */
  truncated: boolean
}

/** Excalidraw's "Normal" font (`FONT_FAMILY.Nunito`) and "Architect" sloppiness (`ROUGHNESS.architect`). */
export const FONT_FAMILY = 6
export const ROUGHNESS = 0

const INK = '#1e1e1e'
const MUTED = '#868e96'
const LINK = '#1971c2'
const FILL = '#a5d8ff'
const SURFACE = '#f1f3f5'
const IMAGE = '#ced4da'
const BADGE = '#e5dbff'

const INLINE = new Set([
  'A',
  'ABBR',
  'B',
  'BR',
  'CITE',
  'CODE',
  'EM',
  'I',
  'KBD',
  'LABEL',
  'MARK',
  'Q',
  'S',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'TIME',
  'U',
])
const SEMANTIC = new Set([
  'ARTICLE',
  'ASIDE',
  'DIALOG',
  'FIELDSET',
  'FOOTER',
  'FORM',
  'HEADER',
  'MAIN',
  'NAV',
  'SECTION',
  'TABLE',
])
const MEDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME'])
const SKIP = new Set([
  'SCRIPT',
  'STYLE',
  'TEMPLATE',
  'NOSCRIPT',
  'META',
  'LINK',
  'HEAD',
])

const transparent = (color: string) =>
  !color ||
  color === 'transparent' ||
  /^rgba\(.*,\s*0(?:\.0+)?\s*\)$/.test(color.replace(/\s+/g, ' '))

const clampFont = (px: number) =>
  Math.round(Math.min(48, Math.max(10, Number.isFinite(px) ? px : 16)))

const textOf = (el: Element) => el.textContent.replace(/\s+/g, ' ').trim()

/**
 * Text wrapped to the box, never cut: a box that holds one line of the page keeps the text on one line, and a word is
 * never shortened or dropped (a long one just overflows its line). The font's width is only estimated, so a wrong
 * guess costs a line break, never a lost character.
 */
export function fitText(
  text: string,
  width: number,
  height: number,
  fontSize: number,
): string {
  // One line with its padding is under ~2.5em, two lines over ~3.5em.
  if (height < fontSize * 3.2) return text
  const perLine = Math.max(4, Math.floor(width / (fontSize * 0.6)))
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (next.length <= perLine || !line) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  return lines.join('\n')
}

const near = (a: Box, b: Box, d = 2) =>
  Math.abs(a.x - b.x) <= d &&
  Math.abs(a.y - b.y) <= d &&
  Math.abs(a.width - b.width) <= d &&
  Math.abs(a.height - b.height) <= d

/** A small inline element with no text of its own: an icon. */
const isIcon = (el: Element, box: Box) =>
  box.width <= 32 &&
  box.height <= 32 &&
  (el.tagName.toLowerCase() === 'svg' ||
    (el.tagName === 'I' && !textOf(el)) ||
    el.getAttribute('role') === 'img')

const isButton = (el: Element) =>
  el.tagName === 'BUTTON' ||
  el.getAttribute('role') === 'button' ||
  (el.tagName === 'INPUT' &&
    ['button', 'submit', 'reset'].includes(
      (el.getAttribute('type') ?? '').toLowerCase(),
    ))

const isField = (el: Element) =>
  el.tagName === 'TEXTAREA' ||
  el.tagName === 'SELECT' ||
  (el.tagName === 'INPUT' &&
    !['hidden', 'button', 'submit', 'reset', 'checkbox', 'radio'].includes(
      (el.getAttribute('type') ?? 'text').toLowerCase(),
    ))

const isCheck = (el: Element) =>
  el.tagName === 'INPUT' &&
  ['checkbox', 'radio'].includes((el.getAttribute('type') ?? '').toLowerCase())

export function generateWireframe(
  doc: Document,
  probe: Probe,
  options: { width: number; maxShapes?: number; idPrefix?: string },
): Generated {
  const maxShapes = options.maxShapes ?? 600
  const prefix =
    options.idPrefix ?? Math.floor(Math.random() * 0xffffff).toString(36)
  const skeletons: Skeleton[] = []
  const generated: Generated['generated'] = []
  let truncated = false
  let n = 0
  const nextId = () => `${prefix}-${(n++).toString(36)}`

  const body = doc.body
  const page = probe.box(body)
  const pageArea = Math.max(1, options.width * Math.max(page.height, 1))

  /** What the person can see: not hidden by css, and not the body of a closed <details>. */
  const shown = (el: Element): boolean => {
    if (SKIP.has(el.tagName)) return false
    const parent = el.parentElement
    if (
      parent?.tagName === 'DETAILS' &&
      !parent.hasAttribute('open') &&
      el.tagName !== 'SUMMARY'
    )
      return false
    const look = probe.look(el)
    return (
      look.display !== 'none' &&
      look.visibility !== 'hidden' &&
      look.opacity !== 0
    )
  }

  /** The visible text of an element, with a space wherever the page lays two things apart (never glued, never hidden). */
  const visibleText = (el: Element): string => {
    let out = ''
    for (const node of el.childNodes) {
      if (node.nodeType === 3) out += node.textContent ?? ''
      else if (node.nodeType === 1) {
        const child = node as Element
        if (child.tagName === 'BR') out += ' '
        else if (shown(child)) {
          const inline = probe.look(child).display === 'inline'
          out += inline ? visibleText(child) : ` ${visibleText(child)} `
        }
      }
    }
    return out.replace(/\s+/g, ' ').trim()
  }

  const decorated = (el: Element) => {
    const look = probe.look(el)
    return (
      !transparent(look.backgroundColor) ||
      look.backgroundImage !== 'none' ||
      look.borderWidth > 0
    )
  }

  /** Only inline, undecorated children in a flow: text that reads as one run, not as a row of separate things. */
  const isTextLeaf = (el: Element, look: Look) =>
    visibleText(el) !== '' &&
    !/flex|grid/.test(look.display) &&
    [...el.children]
      .filter(shown)
      .every((c) => INLINE.has(c.tagName) && !decorated(c))

  // Containers being drawn: what their children cover, so a container that is too small grows to hold them.
  const open: { index: number; extent: Box }[] = []
  const cover = (a: Box, b: Box): Box => {
    const x = Math.min(a.x, b.x)
    const y = Math.min(a.y, b.y)
    return {
      x,
      y,
      width: Math.max(a.x + a.width, b.x + b.width) - x,
      height: Math.max(a.y + a.height, b.y + b.height) - y,
    }
  }
  const reach = (box: Box) => {
    for (const c of open) c.extent = cover(c.extent, box)
  }
  const close = () => {
    const done = open.pop()
    if (!done) return
    const s = skeletons[done.index]
    const own: Box = {
      x: s.x,
      y: s.y,
      width: s.width ?? 0,
      height: s.height ?? 0,
    }
    const grown = cover(own, done.extent)
    if (
      grown.x !== own.x ||
      grown.y !== own.y ||
      grown.width !== own.width ||
      grown.height !== own.height
    ) {
      Object.assign(s, grown)
      s.customData.source.origin = { ...grown }
    }
    reach(grown)
  }

  const add = (
    el: Element | null,
    box: Box,
    shape: Omit<Skeleton, 'id' | 'x' | 'y' | 'customData'>,
    extra: Partial<ShapeSource> = {},
    selector?: string,
  ): string | null => {
    if (skeletons.length >= maxShapes) {
      truncated = true
      return null
    }
    const id = nextId()
    const source: ShapeSource = {
      selector: selector ?? (el ? selectorFor(el) : 'body'),
      origin: { ...box },
      ...extra,
    }
    const component = el?.getAttribute('data-component')
    if (component) source.component = component
    skeletons.push({
      id,
      x: box.x,
      y: box.y,
      roughness: ROUGHNESS,
      ...shape,
      ...(shape.type === 'text' ? { fontFamily: FONT_FAMILY } : {}),
      ...(shape.label
        ? { label: { ...shape.label, fontFamily: FONT_FAMILY } }
        : {}),
      customData: { source },
    })
    generated.push({ id, selector: source.selector })
    reach(box)
    return id
  }

  const textShape = (
    el: Element,
    box: Box,
    text: string,
    look: Look,
    groups: string[],
    color = INK,
    selector?: string,
  ) => {
    const fontSize = clampFont(look.fontSize)
    const fitted = fitText(
      text,
      box.width,
      Math.max(box.height, fontSize * 1.25),
      fontSize,
    )
    add(
      el,
      box,
      {
        type: 'text',
        text: fitted,
        fontSize,
        strokeColor: color,
        groupIds: groups,
      },
      { text },
      selector,
    )
  }

  const walk = (
    el: Element,
    parent: Box,
    groups: string[],
    inLink: boolean,
  ) => {
    if (truncated || !shown(el)) return
    const look = probe.look(el)
    const box = probe.box(el)
    const children = () => {
      for (const child of el.children)
        walk(
          child,
          look.display === 'contents' ? parent : box,
          groups,
          inLink || el.tagName === 'A',
        )
    }
    if (look.display === 'contents' || box.width < 2 || box.height < 2) {
      children()
      return
    }
    const hasFill =
      !transparent(look.backgroundColor) || look.backgroundImage !== 'none'
    const tag = el.tagName.toLowerCase()

    if (MEDIA.has(el.tagName) || (tag === 'svg' && !isIcon(el, box))) {
      add(el, box, {
        type: 'rectangle',
        width: box.width,
        height: box.height,
        strokeColor: INK,
        backgroundColor: IMAGE,
        fillStyle: 'cross-hatch',
        groupIds: groups,
      })
      return
    }
    if (isIcon(el, box)) {
      add(el, box, {
        type: 'ellipse',
        width: box.width,
        height: box.height,
        strokeColor: INK,
        groupIds: groups,
      })
      return
    }
    if (isCheck(el)) {
      const radio = (el.getAttribute('type') ?? '').toLowerCase() === 'radio'
      add(el, box, {
        type: radio ? 'ellipse' : 'rectangle',
        width: box.width,
        height: box.height,
        strokeColor: INK,
        groupIds: groups,
      })
      return
    }
    if (isField(el)) {
      const input = el as HTMLInputElement
      const value =
        (typeof input.value === 'string' && input.value) ||
        el.getAttribute('value') ||
        el.getAttribute('placeholder') ||
        ''
      add(
        el,
        box,
        {
          type: 'rectangle',
          width: box.width,
          height: box.height,
          strokeColor: INK,
          roundness: { type: 3 },
          groupIds: groups,
          ...(value
            ? {
                label: {
                  text: fitText(
                    value,
                    box.width - 16,
                    box.height,
                    clampFont(look.fontSize),
                  ),
                  fontSize: clampFont(look.fontSize),
                  strokeColor: MUTED,
                  textAlign: 'left',
                },
              }
            : {}),
        },
        value ? { text: value } : {},
      )
      return
    }
    // A small decorated run of text: a badge or tag (filled) gets a pill, an outlined control in a link or summary a
    // button. Never a plain box with loose text on top.
    const ownText = visibleText(el)
    const compact =
      el !== body &&
      ownText !== '' &&
      box.height <= 44 &&
      box.width <= 320 &&
      !SEMANTIC.has(el.tagName) &&
      [...el.children].filter(shown).every((c) => INLINE.has(c.tagName))
    const outlined =
      compact &&
      !hasFill &&
      look.borderWidth > 0 &&
      el.closest('summary, a, label, [role=button]') !== null
    const pill = compact && hasFill && !isButton(el) && el.tagName !== 'A'

    if (pill) {
      const size = clampFont(look.fontSize)
      add(
        el,
        box,
        {
          type: 'rectangle',
          width: box.width,
          height: box.height,
          strokeColor: INK,
          roundness: { type: 2 },
          backgroundColor: BADGE,
          fillStyle: 'solid',
          groupIds: groups,
          label: {
            text: fitText(ownText, box.width - 8, box.height, size),
            fontSize: size,
          },
        },
        { text: ownText },
      )
      return
    }
    if (isButton(el) || (el.tagName === 'A' && hasFill) || outlined) {
      const label =
        ownText ||
        el.getAttribute('aria-label') ||
        el.getAttribute('value') ||
        ''
      add(
        el,
        box,
        {
          type: 'rectangle',
          width: box.width,
          height: box.height,
          strokeColor: INK,
          roundness: { type: 3 },
          groupIds: groups,
          ...(hasFill ? { backgroundColor: FILL, fillStyle: 'hachure' } : {}),
          ...(label
            ? {
                label: {
                  text: fitText(
                    label,
                    box.width - 8,
                    box.height,
                    clampFont(look.fontSize),
                  ),
                  fontSize: clampFont(look.fontSize),
                },
              }
            : {}),
        },
        label ? { text: label } : {},
      )
      return
    }

    // A box is drawn only when the page paints it (a fill, a border or a shadow). A section, main or div that only
    // lays its content out is invisible there, so it is invisible here too.
    const boxLike =
      hasFill ||
      look.borderWidth > 0 ||
      (look.boxShadow !== 'none' && look.boxShadow !== '')
    const coversPage =
      box.width >= options.width - 2 && box.height >= page.height - 2
    // A band that spans its parent edge to edge (a header, a card's detail area) is square there, not a second card.
    const flush =
      Math.abs(box.x - parent.x) <= 2 &&
      Math.abs(box.x + box.width - (parent.x + parent.width)) <= 2 &&
      ((el.parentElement !== null && decorated(el.parentElement)) ||
        parent.width >= options.width - 2)
    let inner = groups
    let opened = false
    if (el !== body && boxLike && !near(box, parent) && !coversPage) {
      const group =
        box.width * box.height <= pageArea * 0.5 ? nextId() : undefined
      const id = add(
        el,
        box,
        {
          type: 'rectangle',
          width: box.width,
          height: box.height,
          strokeColor: INK,
          roundness: flush ? null : { type: 3 },
          groupIds: groups,
          ...(hasFill ? { backgroundColor: SURFACE, fillStyle: 'solid' } : {}),
        },
        group ? { group } : {},
      )
      if (id && group) inner = [group, ...groups]
      if (id) {
        open.push({ index: skeletons.length - 1, extent: { ...box } })
        opened = true
      }
    }

    if (isTextLeaf(el, look)) {
      textShape(
        el,
        box,
        ownText,
        look,
        inner,
        inLink || el.tagName === 'A' ? LINK : INK,
      )
    } else {
      // Mixed content: text held directly next to other children, drawn per text node.
      for (const node of el.childNodes) {
        if (node.nodeType !== 3) continue
        const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim()
        const at = text ? probe.textBox(node as Text) : null
        if (at && at.width >= 2)
          textShape(el, at, text, look, inner, inLink ? LINK : INK)
      }
      for (const child of el.children)
        walk(child, box, inner, inLink || el.tagName === 'A')
    }
    if (opened) close()
  }

  for (const child of body.children) walk(child, page, [], false)
  return { skeletons, generated, truncated }
}

/** The probe of a live window (an iframe's): boxes in page pixels, computed styles. */
export function probeOf(win: Window): Probe {
  const scroll = () => ({ x: win.scrollX, y: win.scrollY })
  const toBox = (r: DOMRect): Box => {
    const s = scroll()
    return {
      x: Math.round(r.left + s.x),
      y: Math.round(r.top + s.y),
      width: Math.round(r.width),
      height: Math.round(r.height),
    }
  }
  return {
    box: (el) => toBox(el.getBoundingClientRect()),
    look: (el) => {
      const s = win.getComputedStyle(el)
      return {
        display: s.display,
        visibility: s.visibility,
        opacity: Number(s.opacity || 1),
        backgroundColor: s.backgroundColor,
        backgroundImage: s.backgroundImage || 'none',
        borderWidth: Math.max(
          parseFloat(s.borderTopWidth) || 0,
          parseFloat(s.borderRightWidth) || 0,
          parseFloat(s.borderBottomWidth) || 0,
          parseFloat(s.borderLeftWidth) || 0,
        ),
        boxShadow: s.boxShadow || 'none',
        fontSize: parseFloat(s.fontSize),
        fontWeight: Number(s.fontWeight) || 400,
      }
    },
    textBox: (node) => {
      const range = win.document.createRange()
      range.selectNodeContents(node)
      const r = range.getBoundingClientRect()
      return r.width || r.height ? toBox(r) : null
    },
  }
}
