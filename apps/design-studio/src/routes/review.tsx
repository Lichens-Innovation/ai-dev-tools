import { createFileRoute } from '@tanstack/react-router'
import { useEffect } from 'react'
import { EmptyDoc } from '#/components/docs/markdown'
import { useReview } from '#/review/review-state'
import { useShell } from '#/studio/shell-state'

/** The way in from Claude (`open_review`) and from its link: goes to the first design change that waits for an answer. */
export const Route = createFileRoute('/review')({ component: ReviewPage })

function ReviewPage() {
  const { items, error, start } = useReview()
  const { ready } = useShell()
  useEffect(() => {
    // Not before the saved choices are read: they put the studio in Inspect.
    if (ready && items.length) start()
  }, [ready, items.length])

  if (items.length) return null
  return (
    <EmptyDoc title="Design changes" command="/to-requirements">
      {error
        ? `design/review.json cannot be read: ${error}`
        : 'No design change to review. They are listed here when the requirements ask for something the design does not show.'}
    </EmptyDoc>
  )
}
