import {
  getRouteApi,
  useLocation,
  useNavigate,
  useRouter,
} from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { PageFrame } from '#/components/shell/page-frame'
import { swapToken } from '#/inspector/inspect'
import { NOTHING, useInspected } from '#/inspector/inspect-state'
import type { Picked } from '#/inspector/pick'
import { pushSelection } from '#/inspector/selection-client'
import type { TraceRow } from '#/inspector/trace'
import { isEmpty } from '#/palette/draft'
import { usePalette } from '#/palette/palette-state'
import { applySwap } from '#/proposal/swap'
import { useReview } from '#/review/review-state'
import { usePlay } from '#/scenario/use-play'
import type { PageSummary } from '#/server/design-project'
import {
  createPageProposal,
  getPageSource,
  savePageProposal,
} from '#/server/functions'
import { onStudioMessage } from '#/studio-events'
import { usePlayedVersions } from '#/studio/played-versions'
import { versionsOf } from '#/studio/play-search'
import type { PageRef } from '#/studio/render-path'
import { useShell } from '#/studio/shell-state'
import { PageBar, button } from './page-bar'
import { PlayControls } from './play-controls'
import { PlayTools } from './play-tools'
import { CompareHeader } from './play-versions'

const rootRoute = getRouteApi('__root__')

/** One swap the user can take back: the page before it, and the hash the swap left (undo only applies on top of it). */
interface Step {
  html: string
  after: string
}

/**
 * The realistic view: a reference or a proposal version, rendered as is. Claude edits it; the user only inspects it and,
 * on a proposal, swaps an element's token from the footer's Inspect tab. Each swap is saved at once against the hash
 * the page was read at, and can be undone. Mount it with a key per page, variant and version.
 */
export function HtmlView({
  summary,
  variant,
  version,
  compare,
  source,
}: {
  summary: PageSummary
  variant: 'reference' | 'proposal'
  version: string
  /** The version to show next to this one in Play. */
  compare: string | null
  source: { html: string; hash: string }
}) {
  const router = useRouter()
  const navigate = useNavigate()
  const page: PageRef = { kind: summary.kind, name: summary.name }
  const editable = variant === 'proposal'
  const [picked, setPicked] = useState<Picked | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [undo, setUndo] = useState<Step[]>([])
  const loaded = useRef(source)
  const { publish } = useInspected()
  const selection = {
    ...page,
    variant,
    ...(editable && { version }),
  } as const

  const { interact } = useShell()
  const playing = interact === 'play'
  const { pages, routes } = rootRoute.useLoaderData()
  const openAt = useLocation({ select: (l) => l.hash })
  const palette = usePalette()
  const { remember, searchFor } = usePlayedVersions()
  const choosable =
    playing &&
    editable &&
    summary.kind === 'screen' &&
    versionsOf(summary).length > 1
  useEffect(() => {
    if (choosable) remember(summary.name, { version, compare })
  }, [choosable, summary.name, version, compare, remember])
  const screens = pages.filter(
    (p) => p.kind === 'screen' && (p.hasReference || p.hasProposal),
  )
  const {
    scene,
    note: linkNote,
    follow,
    playClick,
    reportMissing,
  } = usePlay({
    page,
    playing,
    screens: screens.map((p) => p.name),
    routes,
    // A linked screen opens as its reference when that is what is being played.
    open: (name, hash) =>
      void navigate({
        to: '/pages/$kind/$name',
        params: { kind: 'screen', name },
        search:
          variant === 'reference' &&
          screens.some((p) => p.name === name && p.hasReference)
            ? { variant: 'reference' }
            : searchFor(screens.find((p) => p.name === name)),
        hash,
      }),
  })

  const review = useReview()

  // In Play nothing is selected: not even the page is reported, so get_selection answers with nothing.
  useEffect(() => {
    if (playing) {
      setPicked(null)
      pushSelection(null, null)
      return
    }
    pushSelection(selection, null)
    return () => pushSelection(null, null)
  }, [page.kind, page.name, variant, version, playing])

  // Claude (or another tab) wrote this version: read it again, so the next swap starts from it.
  useEffect(() => {
    if (!editable) return
    return onStudioMessage((message) => {
      if (message.type !== 'change') return
      const { event } = message
      if (
        event.kind !== 'page' ||
        event.pageKind !== page.kind ||
        event.name !== page.name ||
        event.variant !== 'proposal' ||
        event.version !== version ||
        event.hash === null ||
        event.hash === loaded.current.hash
      )
        return
      void getPageSource({ data: { ...page, variant, version } }).then(
        (next) => {
          loaded.current = next
        },
      )
    })
  }, [editable, page.kind, page.name, version])

  /** Writes `html` over the version as last read. Returns the new hash, or null (and says why). */
  const write = async (html: string): Promise<string | null> => {
    const result = await savePageProposal({
      data: { ...page, html, baseHash: loaded.current.hash, version },
    })
    if (result.ok) {
      loaded.current = { html, hash: result.hash }
      return result.hash
    }
    if (result.error === 'Conflict') {
      loaded.current = await getPageSource({
        data: { ...page, variant, version },
      })
      setUndo([])
      setNote('The page changed meanwhile: it was reloaded, try again.')
    } else setNote(result.message)
    return null
  }

  const swap = async (row: TraceRow, token: string) => {
    if (!picked || busy) return
    setBusy(true)
    setNote(null)
    try {
      const before = loaded.current.html
      const next = applySwap(before, {
        selector: picked.selector,
        property: row.property,
        value: swapToken(row.declared, token),
      })
      const hash = await write(next.html)
      if (!hash) return
      setPicked({ ...picked, selector: next.selector })
      setUndo((steps) => [...steps.slice(-49), { html: before, after: hash }])
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error))
    } finally {
      setBusy(false)
    }
  }

  const takeBack = async () => {
    const step = undo.at(-1)
    if (!step || busy) return
    if (step.after !== loaded.current.hash) {
      setUndo([])
      setNote('The page changed since: nothing to undo.')
      return
    }
    setBusy(true)
    try {
      if (await write(step.html)) setUndo((steps) => steps.slice(0, -1))
    } finally {
      setBusy(false)
    }
  }

  const createProposal = async () => {
    const result = await createPageProposal({ data: page })
    // "Already exists" is fine: open it.
    if (!result.ok && result.error !== 'Conflict') {
      setNote(result.message)
      return
    }
    await router.invalidate()
    await navigate({
      to: '/pages/$kind/$name',
      params: page,
      search: { variant: 'proposal' },
    })
  }

  const swapRef = useRef(swap)
  swapRef.current = swap
  const createRef = useRef(createProposal)
  createRef.current = createProposal

  // The footer's Inspect tab shows the picked element and, on a proposal, swaps its tokens.
  useEffect(() => {
    publish({
      picked,
      swap: editable ? (row, token) => void swapRef.current(row, token) : null,
      createProposal:
        editable || summary.hasProposal ? null : () => void createRef.current(),
    })
  }, [picked, editable, summary.hasProposal, publish])
  useEffect(() => () => publish(NOTHING), [publish])

  useEffect(() => {
    if (!editable) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') {
        e.preventDefault()
        void takeBack()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="flex h-full flex-col">
      {!playing && (
        <PageBar
          summary={summary}
          view={variant === 'reference' ? { variant } : { variant, version }}
        >
          <span className="text-xs text-(--ink-3)" aria-live="polite">
            {busy ? 'Saving…' : (note ?? (editable ? null : 'Read only'))}
          </span>
          {editable && (
            <button
              type="button"
              className={button}
              title="Undo the last token swap (Ctrl+Z)"
              disabled={!undo.length || busy}
              onClick={() => void takeBack()}
            >
              Undo swap
            </button>
          )}
          {!editable && !summary.hasProposal && (
            <button
              type="button"
              className={button}
              onClick={() => void createProposal()}
            >
              Create proposal
            </button>
          )}
        </PageBar>
      )}
      <div className="min-h-0 flex-1">
        <PageFrame
          page={page}
          variant={variant}
          version={version}
          css={palette && !isEmpty(palette.draft) ? palette.preview.css : null}
          reselect={picked?.selector ?? null}
          onPick={(p) => {
            setPicked(p)
            pushSelection(selection, p)
          }}
          onFollow={follow}
          hash={openAt}
          scene={scene}
          onMissing={reportMissing}
          onPlayClick={playClick}
          focus={playing ? review.focus : null}
          onUnfocused={review.reportUnfocused}
          compare={
            playing && compare
              ? {
                  version: compare,
                  width: summary.width,
                  header: (side) => (
                    <CompareHeader
                      summary={summary}
                      shown={[version, compare]}
                      side={side}
                    />
                  ),
                }
              : null
          }
        />
      </div>
      {playing && (
        <PlayControls
          note={linkNote}
          covered={review.active}
          tools={<PlayTools />}
        />
      )}
    </div>
  )
}
