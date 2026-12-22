import { useMatch, useNavigate } from '@tanstack/react-router'
import type { PageSummary } from '#/server/design-project'
import { useReview } from '#/review/review-state'
import { compareWith, versionsOf } from '#/studio/play-search'
import { button, chip, primaryButton, usePromote } from './page-bar'

function VersionChips({
  versions,
  current,
  label,
  onChoose,
}: {
  versions: string[]
  current: string | null
  label: string
  onChoose: (version: string) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      {versions.map((v) => (
        <button
          key={v}
          type="button"
          aria-label={`Version ${v.toUpperCase()}`}
          aria-current={current === v}
          title={v === 'a' ? 'The proposal' : `Alternate ${v.toUpperCase()}`}
          onClick={() => onChoose(v)}
          className={`${chip} cursor-pointer`}
        >
          {v.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

/**
 * The versions of the page in Play: which one is shown, Compare (two side by side) and Use this version. Nothing on a
 * page with a single version. Side by side, each half has its own chips (`CompareHeader`) and only Compare stays here.
 */
export function PlayVersions() {
  // While its changes are reviewed a version is not final: some may not be kept.
  const { active: reviewing } = useReview()
  const navigate = useNavigate()
  const data = useMatch({
    from: '/pages/$kind/$name',
    shouldThrow: false,
    select: (match) => match.loaderData,
  })
  const promotion = usePromote(data?.summary)
  if (!data || data.view.variant === 'wireframe') return null
  const { summary, view } = data
  const versions = versionsOf(summary)
  if (versions.length < 2) return null

  const current = view.variant === 'proposal' ? view.version : null
  const show = (version: string, compare: string | null) =>
    void navigate({
      to: '/pages/$kind/$name',
      params: { kind: summary.kind, name: summary.name },
      search: { variant: 'proposal', version, ...(compare && { compare }) },
    })
  const left = current ?? versions[0]

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {promotion.error && (
        <span role="alert" className="text-xs text-(--red)">
          {promotion.error}
        </span>
      )}
      {!view.compare && (
        <>
          <VersionChips
            versions={versions}
            current={current}
            label="Version"
            onChoose={(v) => show(v, null)}
          />
          {current && current !== 'a' && !reviewing && (
            <button
              type="button"
              className={primaryButton}
              title="This version becomes the proposal (A), and A becomes the alternate"
              onClick={() =>
                void promotion.promote(current).then((ok) => {
                  if (ok) show('a', null)
                })
              }
            >
              Use this version
            </button>
          )}
        </>
      )}
      <button
        type="button"
        aria-pressed={Boolean(view.compare)}
        title="Show two versions side by side"
        onClick={() =>
          show(left, view.compare ? null : compareWith(versions, left))
        }
        className={`${button} aria-pressed:border-(--primary) aria-pressed:text-(--primary)`}
      >
        Compare
      </button>
    </div>
  )
}

/** Above each half of the comparison: which version it shows. Choosing the other half's version swaps them. */
export function CompareHeader({
  summary,
  shown,
  side,
}: {
  summary: PageSummary
  /** The versions on the left and on the right. */
  shown: [string, string]
  side: 0 | 1
}) {
  const navigate = useNavigate()
  const { promote, error } = usePromote(summary)
  const { active: reviewing } = useReview()
  const version = shown[side]

  const choose = (next: string) => {
    if (next === version) return
    const other = shown[1 - side] === next ? version : shown[1 - side]
    const [left, right] = side === 0 ? [next, other] : [other, next]
    void navigate({
      to: '/pages/$kind/$name',
      params: { kind: summary.kind, name: summary.name },
      search: { variant: 'proposal', version: left, compare: right },
    })
  }

  return (
    <div className="flex h-9 items-center gap-2 border-b border-(--line) bg-(--bg-2) px-3 text-xs text-(--ink)">
      <span className="text-(--ink-2)">Version</span>
      <VersionChips
        versions={versionsOf(summary)}
        current={version}
        label={side === 0 ? 'Left version' : 'Right version'}
        onChoose={choose}
      />
      {version !== 'a' && !reviewing && (
        <button
          type="button"
          className={primaryButton}
          title="This version becomes the proposal (A), and A becomes the alternate"
          onClick={() => void promote(version)}
        >
          Use this version
        </button>
      )}
      {error && (
        <span role="alert" className="truncate text-(--red)">
          {error}
        </span>
      )}
    </div>
  )
}
