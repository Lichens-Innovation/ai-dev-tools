/** What to show of a design change: the elements it touches, and what must be opened to see them. */
export interface Focus {
  select?: string
  open?: string
}

const find = (doc: Document, selector: string): Element[] => {
  try {
    return [...doc.querySelectorAll(selector)]
  } catch {
    // Not a selector: as good as not found.
    return []
  }
}

/** Opens a popover, a dialog, a <details> or a check box as a click would; anything else is made the `:target`. */
function reveal(el: Element): (() => void) | null {
  const win = el.ownerDocument.defaultView
  if (!win) return null
  if (el.hasAttribute('popover')) {
    const popover = el as HTMLElement
    popover.showPopover()
    return () => popover.hidePopover()
  }
  if (el.tagName === 'DIALOG') {
    const dialog = el as HTMLDialogElement
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }
  if (el.tagName === 'DETAILS') {
    ;(el as HTMLDetailsElement).open = true
    return null
  }
  if (el.tagName === 'INPUT') {
    const input = el as HTMLInputElement
    const before = input.checked
    input.checked = true
    return () => {
      input.checked = before
    }
  }
  if (el.id) {
    const url = el.ownerDocument.URL.split('#', 1)[0]
    win.location.replace(`${url}#${el.id}`)
    return () => win.location.replace(`${url}#`)
  }
  return null
}

const attempt = (run: () => void) => {
  try {
    run()
  } catch {
    // Already open or closed, by the user or by the page.
  }
}

/**
 * Shows a design change on a rendered page: opens what holds it, brings it into view and outlines it until `clear`,
 * which closes again what was opened. `found` is false when a selector matches nothing on this page.
 */
export function focusChange(
  doc: Document,
  { select, open }: Focus,
): { found: boolean; clear: () => void } {
  const targets = select ? find(doc, select) : []
  const holder = open ? find(doc, open).at(0) : undefined
  const undo: (() => void)[] = []

  for (const el of [holder, ...targets]) {
    let details = el?.parentElement?.closest('details')
    while (details) {
      details.open = true
      details = details.parentElement?.closest('details')
    }
  }
  // A popover the user left open would cover the change.
  for (const el of find(doc, '[popover]'))
    if (el !== holder) attempt(() => (el as HTMLElement).hidePopover())
  if (holder)
    attempt(() => {
      const close = reveal(holder)
      if (close) undo.push(close)
    })

  const color = doc.defaultView?.getComputedStyle(doc.body).color
  for (const el of targets) {
    const line = { outline: `3px solid ${color}`, outlineOffset: '3px' }
    const outline = el.animate([line, line], { duration: 1, fill: 'forwards' })
    undo.push(() => outline.cancel())
  }
  targets.at(0)?.scrollIntoView({ block: 'center' })

  return {
    found: (!select || targets.length > 0) && (!open || Boolean(holder)),
    clear: () => undo.forEach(attempt),
  }
}
