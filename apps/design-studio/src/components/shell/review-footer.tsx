import { useState } from 'react'
import type { ReactNode } from 'react'
import { isAnswered } from '#/review/review'
import type { ReviewAnswer, ReviewItem } from '#/review/review'
import { useReview } from '#/review/review-state'
import { Chevron } from './icons'
import { InteractToggle } from './interact-toggle'
import { ModeSwitch } from './mode-switch'
import { footerButton, usePlayFooter } from './play-footer'

const answerOf = (item: ReviewItem) =>
  item.answer?.verdict === 'keep'
    ? 'Keep'
    : item.answer?.verdict === 'drop'
      ? 'Don’t keep'
      : isAnswered(item)
        ? 'Commented'
        : 'To review'

/**
 * The footer in Play while the user reviews design changes, in the place of the scenarios: the change being looked at
 * with its question and answer, opening into the list of changes, then `tools`.
 */
export function ReviewFooter({ tools }: { tools?: ReactNode }) {
  const { items, current, listOpen, setListOpen, show, close, problem, away } =
    useReview()
  const bar = usePlayFooter()
  if (!current) return null

  const index = items.indexOf(current)
  const previous = index > 0 ? items[index - 1] : undefined
  const next = items.at(index + 1)
  const answered = items.filter(isAnswered).length

  return (
    <footer
      aria-label="Design changes"
      className="fixed inset-x-0 bottom-0 z-30 bg-(--bg-elev) text-sm text-(--ink)"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setListOpen(false)
      }}
    >
      {listOpen && (
        <ul
          id="review-list"
          className="absolute inset-x-0 bottom-full max-h-[50vh] overflow-y-auto border-t border-(--line) bg-(--bg-elev) p-2 shadow-md"
        >
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-current={item === current || undefined}
                onClick={() => {
                  show(item.id)
                  setListOpen(false)
                }}
                className="flex w-full cursor-pointer flex-wrap items-baseline gap-x-3 rounded-md px-3 py-2 text-left hover:bg-(--bg-2) aria-[current]:font-semibold"
              >
                <span>{item.title}</span>
                <span className="text-xs text-(--ink-3)">
                  {[
                    `${item.page} ${item.version.toUpperCase()}`,
                    ...item.covers,
                  ].join(', ')}
                </span>
                <span className="ml-auto text-xs text-(--ink-2)">
                  {answerOf(item)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div
        ref={bar}
        className="flex items-center gap-4 border-t border-(--line) px-4 py-2"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
          <button
            type="button"
            aria-expanded={listOpen}
            aria-controls="review-list"
            onClick={() => setListOpen(!listOpen)}
            className="flex flex-none cursor-pointer items-center gap-2 font-medium"
          >
            <Chevron open={listOpen} />
            Design changes ({answered}/{items.length} answered)
          </button>
          <div className="min-w-0 flex-1 basis-80">
            <p>
              <span className="text-(--ink-3)">
                {index + 1}/{items.length}
              </span>{' '}
              {current.title}{' '}
              <span className="text-xs text-(--ink-3)">
                {current.covers.join(', ')}
              </span>
            </p>
            {current.question && (
              <p className="font-medium">{current.question}</p>
            )}
            <div role="status">
              {problem && <p className="text-(--ink-2)">{problem}</p>}
              {answered === items.length && (
                <p className="text-(--ink-2)">
                  All answered: tell Claude you are done.
                </p>
              )}
            </div>
          </div>
          <AnswerFields key={current.id} item={current} />
          <div className="flex flex-none gap-2">
            {away && (
              <button
                type="button"
                className={footerButton}
                onClick={() => show(current.id)}
              >
                Back to this change
              </button>
            )}
            <button
              type="button"
              className={footerButton}
              disabled={!previous}
              onClick={() => previous && show(previous.id)}
            >
              Previous
            </button>
            <button
              type="button"
              className={footerButton}
              disabled={!next}
              onClick={() => next && show(next.id)}
            >
              Next
            </button>
            <button
              type="button"
              className={footerButton}
              title="Your answers are kept"
              onClick={close}
            >
              Close
            </button>
          </div>
        </div>
        <div className="flex flex-none items-center gap-2 self-end">
          {tools}
          <ModeSwitch className="size-8" />
          <InteractToggle />
        </div>
      </div>
    </footer>
  )
}

/** Keep, Don't keep and a comment, each saved at once. Mount it with a key per change. */
function AnswerFields({ item }: { item: ReviewItem }) {
  const { answer } = useReview()
  const saved = item.answer?.comment ?? ''
  const verdict = item.answer?.verdict ?? null
  const [comment, setComment] = useState(saved)
  const [error, setError] = useState<string | null>(null)

  const save = async (given: Partial<ReviewAnswer>) =>
    setError(await answer(item.id, given))
  const choose = (choice: 'keep' | 'drop') =>
    void save({ verdict: verdict === choice ? null : choice })
  const saveComment = () => {
    if (comment !== saved) void save({ comment })
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <input
        aria-label="Comment on this change"
        placeholder={item.question ? 'Your answer' : 'Comment (optional)'}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        onBlur={saveComment}
        onKeyDown={(e) => {
          if (e.key === 'Enter') saveComment()
        }}
        className="h-8 w-72 max-w-full rounded-md border border-(--line-2) bg-(--bg) px-2 text-(--ink)"
      />
      {(
        [
          ['keep', 'Keep'],
          ['drop', 'Don’t keep'],
        ] as const
      ).map(([choice, label]) => (
        <button
          key={choice}
          type="button"
          aria-pressed={verdict === choice}
          onClick={() => choose(choice)}
          className={`${footerButton} aria-pressed:border-(--primary) aria-pressed:font-semibold aria-pressed:text-(--primary)`}
        >
          {label}
        </button>
      ))}
      {error && (
        <span role="alert" className="text-xs text-(--red)">
          Not saved: {error}
        </span>
      )}
    </div>
  )
}
