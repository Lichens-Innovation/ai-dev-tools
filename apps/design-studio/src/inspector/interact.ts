/** How clicks in a page are treated: `inspect` picks the element, `play` leaves the page to its native behavior. */
export type Interact = 'inspect' | 'play'

export const otherInteract = (mode: Interact): Interact =>
  mode === 'play' ? 'inspect' : 'play'

/** Alt+Shift+P (by physical key: Option changes the typed character on a Mac). Not a key a page or a field needs. */
export const isInteractShortcut = (e: {
  code: string
  altKey: boolean
  shiftKey: boolean
  ctrlKey: boolean
  metaKey: boolean
}) => e.code === 'KeyP' && e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey

/**
 * In Play the page keeps its own behavior but cannot leave by itself: a link that goes anywhere but an `#id` of the
 * page is cancelled and handed to `follow`, and any form submit is cancelled. Nothing else is touched
 * (details/summary, buttons, :hover and :focus keep working).
 * Pages stay script-free (the server's CSP), so this runs in the studio, never in the page.
 */
export function guardNavigation(
  doc: Document,
  isPlay: () => boolean,
  follow?: (href: string) => void,
) {
  doc.addEventListener(
    'click',
    (event) => {
      if (!isPlay()) return
      const target = event.target as Element | null
      const link = target?.closest('a[href], area[href]')
      if (!link) return
      const href = link.getAttribute('href') ?? ''
      if (href.startsWith('#')) return
      event.preventDefault()
      if (href) follow?.(href)
    },
    true,
  )
  doc.addEventListener(
    'submit',
    (event) => {
      if (isPlay()) event.preventDefault()
    },
    true,
  )
}
