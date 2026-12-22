import { useReview } from '#/review/review-state'
import { button } from './page-bar'
import { PlayVersions } from './play-versions'

/** The studio's own tools in Play: the design changes to review, when some wait, and the versions of the page. */
export function PlayTools() {
  const { items, active, start } = useReview()
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {!active && items.length > 0 && (
        <button type="button" className={button} onClick={start}>
          Design changes ({items.length})
        </button>
      )}
      <PlayVersions />
    </div>
  )
}
