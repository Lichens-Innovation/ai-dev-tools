import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { Picked } from '#/inspector/pick'
import {
  guardNavigation,
  isInteractShortcut,
  otherInteract,
} from '#/inspector/interact'
import { attachPicker, clearMark, repick } from '#/inspector/picker'
import type { Mode } from '#/palette/draft'
import { focusChange } from '#/review/focus'
import type { Focus } from '#/review/focus'
import { themeDocument } from '#/palette/theme'
import { playScene } from '#/scenario/play'
import type { Scene } from '#/scenario/play'
import { onStudioMessage } from '#/studio-events'
import { renderPath } from '#/studio/render-path'
import type { PageRef, Variant } from '#/studio/render-path'
import { useShell } from '#/studio/shell-state'
import { useNavSections } from '#/studio/use-nav-sections'

/** One rendered copy of the page. */
interface Pane {
  id: string
  mode: Mode
  version: string
}
const paneOf = (mode: Mode, version: string): Pane => ({
  id: `${mode}-${version}`,
  mode,
  version,
})

const wired = new WeakSet<Document>()

/** Goes to `#hash` in a page as its own link would (`:target` included), without a history entry; no hash: the top. */
function scrollToHash(doc: Document, hash: string) {
  const win = doc.defaultView
  if (!win) return
  if (hash) win.location.replace(`${doc.URL.split('#', 1)[0]}#${hash}`)
  else win.scrollTo({ top: 0 })
}

/** Points at what a scenario step just changed: brings the first element into view and outlines them all for a moment. */
function showChanged(elements: Element[]) {
  if (!elements.length) return
  elements[0].scrollIntoView({ block: 'nearest' })
  for (const el of elements)
    el.animate(
      [
        { outline: '3px solid currentColor', outlineOffset: '2px' },
        { outline: '3px solid transparent', outlineOffset: '2px' },
      ],
      { duration: 1600, easing: 'ease-in' },
    )
}

/**
 * A rendered page in an iframe, in light, dark or both modes side by side (the page mounted twice), or two versions of it
 * side by side in the current mode (`compare`). The mode is set on
 * the page's <html> and, while there is a palette draft, the page is re-themed with it. Reloads when its file changes.
 */
export function PageFrame({
  page,
  variant,
  version = 'a',
  base,
  css = null,
  onPick,
  reselect,
  onFollow,
  hash = '',
  scene = null,
  onMissing,
  onPlayClick,
  compare = null,
  focus = null,
  onUnfocused,
}: {
  page: PageRef
  variant: Variant
  version?: string
  /** Where design/ is served; the studio's /render by default. */
  base?: string
  /** The palette draft's stylesheet; null leaves the page's own theme. */
  css?: string | null
  /** When given, a click in the page picks that element (the token inspector's input). */
  onPick?: (picked: Picked) => void
  /** After a reload, pick this element again (the one the user had picked). */
  reselect?: string | null
  /** A link to somewhere else was clicked in Play; `scrollTo` moves the clicked page to an id, or to its top. */
  onFollow?: (href: string, scrollTo: (hash: string) => void) => void
  /** Open the page at this element id. */
  hash?: string
  /** What the page shows at the current step of a scenario; null shows it as designed. */
  scene?: Scene | null
  /** The selectors of the scene that match nothing in the page, and the versions they are missing from. */
  onMissing?: (selectors: string[], versions: string[]) => void
  /** A click in Play; true when it played the scenario's next step, so a clicked link must not open. */
  onPlayClick?: (target: Element | null) => boolean
  /** The version to show on the right of this one. Both are laid out at `width` and scaled down to fit. */
  compare?: {
    version: string
    width: number
    header: (side: 0 | 1) => ReactNode
  } | null
  /** The design change to point at, until it is null. A new object points at it again. */
  focus?: Focus | null
  /** The shown versions that lack the change of `focus`. */
  onUnfocused?: (versions: string[]) => void
}) {
  const playClickRef = useRef(onPlayClick)
  playClickRef.current = onPlayClick
  const followRef = useRef(onFollow)
  followRef.current = onFollow
  const hashed = useRef(new WeakMap<HTMLIFrameElement, string>())
  const reselectRef = useRef(reselect)
  reselectRef.current = reselect
  const shell = useShell()
  const playRef = useRef(shell.interact === 'play')
  playRef.current = shell.interact === 'play'
  const frames = useRef(new Map<string, HTMLIFrameElement>())
  const [loaded, setLoaded] = useState(0)
  const both: Mode[] = shell.sideBySide ? ['light', 'dark'] : [shell.mode]
  const panes: Pane[] = compare
    ? [version, compare.version].map((v) => paneOf(shell.mode, v))
    : both.map((mode) => paneOf(mode, version))
  const shown = panes.map((p) => p.id).join(' ')

  const grid = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const layoutWidth = compare?.width ?? null
  useEffect(() => {
    const el = grid.current
    if (!el || layoutWidth === null) return setScale(1)
    const observer = new ResizeObserver(() =>
      setScale(Math.min(1, el.clientWidth / 2 / layoutWidth)),
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [layoutWidth])

  const apply = ({ id, mode }: Pane) => {
    const doc = frames.current.get(id)?.contentDocument
    if (doc?.documentElement) themeDocument(doc, mode, css)
  }

  /** The picker (Inspect), the navigation guard and the mode shortcut of a loaded page; each attaches once. */
  const wire = (doc: Document) => {
    if (onPick) attachPicker(doc, onPick, () => !playRef.current)
    if (wired.has(doc)) return
    wired.add(doc)
    // Before the guard, which would follow the link. Anything but a link keeps its own behavior too.
    doc.addEventListener(
      'click',
      (e) => {
        const target = e.target as Element | null
        if (!playRef.current || !playClickRef.current?.(target)) return
        if (!target?.closest('a[href], area[href]')) return
        e.preventDefault()
        e.stopImmediatePropagation()
      },
      true,
    )
    guardNavigation(
      doc,
      () => playRef.current,
      (href) => followRef.current?.(href, (id) => scrollToHash(doc, id)),
    )
    doc.addEventListener('keydown', (e) => {
      if (!isInteractShortcut(e)) return
      e.preventDefault()
      shellRef.current.setInteract(otherInteract(shellRef.current.interact))
    })
  }
  const shellRef = useRef(shell)
  shellRef.current = shell

  // A frame can finish loading before the page hydrates, so its onLoad never reaches us: pick up such frames here.
  useEffect(() => {
    frames.current.forEach((frame) => {
      const doc = frame.contentDocument
      if (doc?.readyState === 'complete') wire(doc)
    })
  }, [])

  // Entering Play drops the selection outline.
  useEffect(() => {
    if (shell.interact !== 'play') return
    frames.current.forEach((frame) => {
      if (frame.contentDocument) clearMark(frame.contentDocument)
    })
  }, [shell.interact])

  // Re-theme on every change of mode, view or draft (a frame that is still loading is themed by its onLoad).
  useEffect(() => {
    panes.forEach(apply)
  }, [css, shown, loaded])

  // Play the scenario's step in every frame that is loaded; one still loading plays it once `loaded` changes.
  useEffect(() => {
    const missing = new Set<string>()
    const versions = new Set<string>()
    panes.forEach((pane) => {
      const doc = frames.current.get(pane.id)?.contentDocument
      if (doc?.readyState !== 'complete' || doc.URL === 'about:blank') return
      const played = playScene(doc, scene)
      played.missing.forEach((selector) => missing.add(selector))
      if (played.missing.length) versions.add(pane.version)
      showChanged(played.touched)
    })
    onMissing?.([...missing], [...versions])
  }, [scene, loaded, shown, onMissing])

  // Open at the hash of the link that led here: once per frame, so a reload keeps the user's scroll position.
  useEffect(() => {
    if (!hash) return
    frames.current.forEach((frame) => {
      const doc = frame.contentDocument
      if (hashed.current.get(frame) === hash) return
      if (doc?.readyState !== 'complete' || doc.URL === 'about:blank') return
      hashed.current.set(frame, hash)
      scrollToHash(doc, hash)
    })
  }, [hash, loaded])

  // Point at a design change in every frame that is loaded.
  useEffect(() => {
    if (!focus) return
    const pointed = panes.flatMap((pane) => {
      const doc = frames.current.get(pane.id)?.contentDocument
      if (doc?.readyState !== 'complete' || doc.URL === 'about:blank') return []
      return [{ version: pane.version, ...focusChange(doc, focus) }]
    })
    onUnfocused?.(pointed.filter((p) => !p.found).map((p) => p.version))
    return () => pointed.forEach((p) => p.clear())
  }, [focus, loaded, shown, onUnfocused])

  // Reload when the file changes: an MCP write, or an edit made outside the studio.
  useEffect(
    () =>
      onStudioMessage((message) => {
        if (message.type !== 'change' || message.event.kind !== 'page') return
        const { event } = message
        if (
          event.pageKind === page.kind &&
          event.name === page.name &&
          event.variant === variant &&
          event.hash !== null
        )
          panes
            .filter(
              (p) => variant === 'reference' || event.version === p.version,
            )
            .forEach((p) =>
              frames.current.get(p.id)?.contentWindow?.location.reload(),
            )
      }),
    [page.kind, page.name, variant, shown],
  )

  useNavSections(() => {
    const frame = frames.current.get(panes[0].id)
    const win = frame?.contentWindow as (Window & typeof globalThis) | null
    return win?.document.body ? { document: win.document, window: win } : null
  }, [page.kind, page.name, variant, loaded, shown])

  return (
    <div
      ref={grid}
      className="grid h-full"
      style={{ gridTemplateColumns: `repeat(${panes.length}, minmax(0, 1fr))` }}
    >
      {panes.map((pane, i) => (
        <div
          key={pane.id}
          className={`relative flex min-w-0 flex-col ${compare && i === 1 ? 'border-l border-(--line)' : ''}`}
        >
          {compare?.header(i === 0 ? 0 : 1)}
          {!compare && shell.sideBySide && (
            <div className="border-b border-(--line) bg-(--bg-2) px-3 py-1 text-xs font-medium text-(--ink-2) capitalize">
              {pane.mode}
            </div>
          )}
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <iframe
              ref={(node) => {
                if (node) frames.current.set(pane.id, node)
                else frames.current.delete(pane.id)
              }}
              title={`${page.name} ${variant}${variant === 'proposal' && pane.version !== 'a' ? ` ${pane.version.toUpperCase()}` : ''} (${pane.mode})`}
              src={renderPath(page, variant, pane.version, base)}
              onLoad={(e) => {
                apply(pane)
                setLoaded((n) => n + 1)
                const doc = e.currentTarget.contentDocument
                if (!doc) return
                wire(doc)
                if (!onPick) return
                const selector = reselectRef.current
                if (selector && i === 0 && !playRef.current) {
                  const again = repick(doc, selector)
                  if (again) onPick(again)
                }
              }}
              className="absolute top-0 left-0 origin-top-left border-0 bg-white"
              style={{
                width: `${100 / scale}%`,
                height: `${100 / scale}%`,
                transform: scale < 1 ? `scale(${scale})` : undefined,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
