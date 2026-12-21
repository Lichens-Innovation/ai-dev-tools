import { useEffect, useRef, useState } from 'react'
import type { Picked } from '#/inspector/pick'
import {
  guardNavigation,
  isInteractShortcut,
  otherInteract,
} from '#/inspector/interact'
import { attachPicker, clearMark, repick } from '#/inspector/picker'
import { isEmpty } from '#/palette/draft'
import type { Mode } from '#/palette/draft'
import { usePalette } from '#/palette/palette-state'
import { themeDocument } from '#/palette/theme'
import { onStudioMessage } from '#/studio-events'
import { useShell } from '#/studio/shell-state'
import { useNavSections } from '#/studio/use-nav-sections'

const wired = new WeakSet<Document>()

export type Variant = 'reference' | 'proposal'
export interface PageRef {
  kind: 'component' | 'screen'
  name: string
}

/** The URL of a page file: a reference, or a proposal version (`a`, the default, is the proposal itself). */
export const renderPath = (
  { kind, name }: PageRef,
  variant: Variant,
  version = 'a',
) => {
  const dir =
    variant === 'reference'
      ? kind === 'component'
        ? 'components'
        : 'screens'
      : kind === 'component'
        ? 'proposals'
        : 'proposals/screens'
  const suffix = variant === 'proposal' && version !== 'a' ? `.${version}` : ''
  return `/render/${dir}/${name}${suffix}.html`
}

/**
 * A rendered page in an iframe, in light, dark or both modes side by side (the page mounted twice). The mode is set on
 * the page's <html> and, while there is a palette draft, the page is re-themed with it. Reloads when its file changes.
 */
export function PageFrame({
  page,
  variant,
  version = 'a',
  onPick,
  reselect,
}: {
  page: PageRef
  variant: Variant
  version?: string
  /** When given, a click in the page picks that element (the token inspector's input). */
  onPick?: (picked: Picked) => void
  /** After a reload, pick this element again (the one the user had picked). */
  reselect?: string | null
}) {
  const reselectRef = useRef(reselect)
  reselectRef.current = reselect
  const shell = useShell()
  const playRef = useRef(shell.interact === 'play')
  playRef.current = shell.interact === 'play'
  const palette = usePalette()
  const frames = useRef(new Map<Mode, HTMLIFrameElement>())
  const [loaded, setLoaded] = useState(0)
  const modes: Mode[] = shell.sideBySide ? ['light', 'dark'] : [shell.mode]
  const css = palette && !isEmpty(palette.draft) ? palette.preview.css : null

  const apply = (mode: Mode) => {
    const doc = frames.current.get(mode)?.contentDocument
    if (doc?.documentElement) themeDocument(doc, mode, css)
  }

  /** The picker (Inspect), the navigation guard and the mode shortcut of a loaded page; each attaches once. */
  const wire = (doc: Document) => {
    if (onPick) attachPicker(doc, onPick, () => !playRef.current)
    if (wired.has(doc)) return
    wired.add(doc)
    guardNavigation(doc, () => playRef.current)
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
    modes.forEach(apply)
  }, [css, shell.mode, shell.sideBySide, loaded])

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
          event.hash !== null &&
          (variant === 'reference' || event.version === version)
        )
          frames.current.forEach((f) => f.contentWindow?.location.reload())
      }),
    [page.kind, page.name, variant, version],
  )

  useNavSections(() => {
    const frame = frames.current.get(modes[0])
    const win = frame?.contentWindow as (Window & typeof globalThis) | null
    return win?.document.body ? { document: win.document, window: win } : null
  }, [page.kind, page.name, variant, version, loaded, shell.sideBySide])

  return (
    <div
      className="grid h-full"
      style={{ gridTemplateColumns: `repeat(${modes.length}, minmax(0, 1fr))` }}
    >
      {modes.map((mode) => (
        <div key={mode} className="relative flex min-w-0 flex-col">
          {shell.sideBySide && (
            <div className="border-b border-(--line) bg-(--bg-2) px-3 py-1 text-xs font-medium text-(--ink-2) capitalize">
              {mode}
            </div>
          )}
          <iframe
            ref={(node) => {
              if (node) frames.current.set(mode, node)
              else frames.current.delete(mode)
            }}
            title={`${page.name} ${variant}${variant === 'proposal' && version !== 'a' ? ` ${version.toUpperCase()}` : ''} (${mode})`}
            src={renderPath(page, variant, version)}
            onLoad={(e) => {
              apply(mode)
              setLoaded((n) => n + 1)
              const doc = e.currentTarget.contentDocument
              if (!doc) return
              wire(doc)
              if (!onPick) return
              const selector = reselectRef.current
              if (selector && mode === modes[0] && !playRef.current) {
                const again = repick(doc, selector)
                if (again) onPick(again)
              }
            }}
            className="w-full flex-1 border-0 bg-white"
          />
        </div>
      ))}
    </div>
  )
}
