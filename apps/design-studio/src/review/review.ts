import { z } from 'zod'
import { parseJson } from '#/parse-json'

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const answer = z.strictObject({
  verdict: z.enum(['keep', 'drop']).nullable().default(null),
  comment: z.string().default(''),
})

const item = z.strictObject({
  id: z.string().regex(KEBAB),
  /** What changed, in one short sentence. */
  title: z.string().min(1),
  /** The screen that shows it, and the version drawn for it. */
  page: z.string().regex(KEBAB),
  version: z.string().regex(/^[a-z]$/),
  /** The requirements behind it, by id. */
  covers: z.array(z.string()).default([]),
  /** CSS selector of the change. Without one the page is only opened (something was removed, a new page). */
  select: z.string().min(1).optional(),
  /** CSS selector of what must be opened to see it: a popover, a dialog, a <details> or a check box. */
  open: z.string().min(1).optional(),
  /** What Claude needs to know about it. */
  question: z.string().min(1).optional(),
  /** Written by the studio. */
  answer: answer.optional(),
})

const review = z.strictObject({
  items: z
    .array(item)
    .refine(
      (items) => new Set(items.map((i) => i.id)).size === items.length,
      'Two items have the same id',
    ),
})

export type ReviewItem = z.infer<typeof item>
export type ReviewAnswer = z.infer<typeof answer>

/** design/review.json: the design changes waiting for the user, or why it cannot be read. No file: no items. */
export type ReviewFile =
  { items: ReviewItem[]; error: null } | { items: []; error: string }

export function parseReview(source: string): ReviewFile {
  const { data, error } = parseJson(review, source)
  return data ? { items: data.items, error: null } : { items: [], error }
}

/** A verdict settles a change; so does a comment, which tells Claude what to do instead. */
export const isAnswered = ({ answer: given }: ReviewItem) =>
  Boolean(given && (given.verdict || given.comment.trim()))
