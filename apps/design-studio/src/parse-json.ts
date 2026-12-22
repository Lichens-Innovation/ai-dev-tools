import type { z } from 'zod'

/** A JSON file as `schema` describes it, or why it cannot be read (the first problem). */
export function parseJson<T>(
  schema: z.ZodType<T>,
  source: string,
): { data: T; error: null } | { data: null; error: string } {
  let json: unknown
  try {
    json = JSON.parse(source)
  } catch (error) {
    return {
      data: null,
      error: error instanceof Error ? error.message : String(error),
    }
  }
  const parsed = schema.safeParse(json)
  if (parsed.success) return { data: parsed.data, error: null }
  const [issue] = parsed.error.issues
  const at = issue.path.length ? `${issue.path.join('.')}: ` : ''
  return { data: null, error: `${at}${issue.message}` }
}
