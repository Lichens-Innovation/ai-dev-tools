import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import type { Focus } from './focus'
import { isAnswered } from './review'
import type { ReviewAnswer, ReviewFile, ReviewItem } from './review'

interface ReviewState {
  items: ReviewItem[]
  error: string | null
  /** The user is going through the changes: the review footer is open. */
  active: boolean
  listOpen: boolean
  setListOpen: (open: boolean) => void
  /** The change being looked at. */
  current: ReviewItem | null
  /** Opens the list, on the first change that waits for an answer. */
  start: () => void
  /** Opens a change: its page, its version, and the change itself. */
  show: (id: string) => void
  close: () => void
  /** Saves part of the answer to a change; says why when it could not. */
  answer: (id: string, answer: Partial<ReviewAnswer>) => Promise<string | null>
  /** What the open page points at. */
  focus: (Focus & { key: number }) | null
  reportUnfocused: (versions: string[]) => void
  /** Why the current change cannot be seen. */
  problem: string | null
  /** The user wandered off the current change's page or version. */
  away: boolean
}

const Context = createContext<ReviewState | null>(null)

export function useReview(): ReviewState {
  const value = useContext(Context)
  if (!value) throw new Error('useReview needs a ReviewProvider')
  return value
}

const upper = (version: string) => version.toUpperCase()

/** The design changes of design/review.json and the one being looked at, kept while the user moves between pages. */
export function ReviewProvider({
  review: { items, error },
  versions,
  shown,
  open,
  save,
  children,
}: {
  review: ReviewFile
  /** The versions of a screen; null when there is no such screen. */
  versions: (page: string) => string[] | null
  /** The screen that is open and the versions it shows, if one is. */
  shown: { page: string; versions: string[] } | null
  /** Opens a screen on a version, in Play. */
  open: (page: string, version: string) => void
  save: (id: string, answer: Partial<ReviewAnswer>) => Promise<string | null>
  children: ReactNode
}) {
  // `key` grows on each click, so choosing the same change again points at it again.
  const [at, setAt] = useState<{ id: string; key: number } | null>(null)
  const [listOpen, setListOpen] = useState(false)
  const [unfocused, setUnfocused] = useState<string[]>([])

  // Read from the file each time: a change Claude removed is no longer shown.
  const current = items.find((i) => i.id === at?.id) ?? null
  const available = current ? versions(current.page) : null
  const gone = current
    ? available === null
      ? `There is no page named ${current.page} anymore.`
      : !available.includes(current.version)
        ? `${current.page} has no version ${upper(current.version)} anymore.`
        : null
    : null
  const onPage = Boolean(current && !gone && shown?.page === current.page)
  const here = Boolean(
    onPage && current && shown?.versions.includes(current.version),
  )

  const show = (id: string) => {
    const item = items.find((i) => i.id === id)
    if (!item) return
    setAt((last) => ({ id, key: (last?.key ?? 0) + 1 }))
    setUnfocused([])
    if (versions(item.page)?.includes(item.version))
      open(item.page, item.version)
  }

  const key = at?.key ?? 0
  const select = current?.select
  const holder = current?.open
  const focus = useMemo(
    () => (onPage ? { select, open: holder, key } : null),
    [onPage, select, holder, key],
  )
  const reportUnfocused = useCallback(
    (next: string[]) =>
      setUnfocused((last) => (last.join() === next.join() ? last : next)),
    [],
  )

  return (
    <Context.Provider
      value={{
        items,
        error,
        active: current !== null,
        listOpen,
        setListOpen,
        current,
        start: () => {
          const first = items.find((i) => !isAnswered(i)) ?? items.at(0)
          if (!first) return
          show(first.id)
          setListOpen(true)
        },
        show,
        close: () => {
          setAt(null)
          setListOpen(false)
        },
        answer: save,
        focus,
        reportUnfocused,
        problem:
          gone ??
          (here && current && unfocused.includes(current.version)
            ? 'This change was not found on the page: it may have been redrawn since.'
            : null),
        away: Boolean(current && !gone && !here),
      }}
    >
      {children}
    </Context.Provider>
  )
}
