import { z } from 'zod'
import { parseJson } from '#/parse-json'

/**
 * One change to a designed page. `select` is a CSS selector inside the page's body and every match changes; a selector
 * that matches nothing means that the design moved on, and is reported.
 */
const change = z
  .strictObject({
    select: z.string().min(1),
    /** Replaces the content with plain text. */
    text: z.string().optional(),
    /** Replaces the content with markup. */
    html: z.string().optional(),
    /** Adds markup at the end of the content. */
    append: z.string().optional(),
    /** Sets attributes; null removes one. */
    attributes: z.record(z.string(), z.string().nullable()).optional(),
    remove: z.literal(true).optional(),
  })
  .refine(
    (c) =>
      [c.text, c.html, c.append, c.attributes, c.remove].some(
        (v) => v !== undefined,
      ),
    'A change needs text, html, append, attributes or remove',
  )

const step = z.strictObject({
  /** The screen the step happens on. */
  page: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  /** What happens, in plain words. */
  text: z.string().min(1),
  /** The user causes this step by clicking `click` on the page before it; `say` tells them what to do. */
  when: z
    .strictObject({ click: z.string().min(1), say: z.string().min(1) })
    .optional(),
  /** Show the page at this element id. */
  at: z.string().optional(),
  /** What the step needs that no design shows yet: said to the user, never drawn. */
  undesigned: z.string().optional(),
  changes: z.array(change).default([]),
})

const scenario = z.strictObject({
  title: z.string().min(1),
  /** The requirements it plays, by id. */
  covers: z.array(z.string()).default([]),
  steps: z.array(step).min(1),
})

/** `_start.json`: by screen, the changes that calm it before any scenario. */
const calmStart = z.record(
  z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  z.array(change),
)

export type CalmStart = z.infer<typeof calmStart>
export type SceneChange = z.infer<typeof change>
export type ScenarioStep = z.infer<typeof step>
export type Scenario = z.infer<typeof scenario> & { name: string }

/** A file of design/scenarios: the scenario, or why it cannot be played. */
export type ScenarioFile =
  | { name: string; scenario: Scenario; error: null }
  | { name: string; scenario: null; error: string }

/** The calm start, or why it cannot be read: the scenarios then start from the pages as designed. */
export type CalmStartFile =
  { start: CalmStart; error: null } | { start: null; error: string }

export function parseScenario(name: string, source: string): ScenarioFile {
  const { data, error } = parseJson(scenario, source)
  return data
    ? { name, scenario: { ...data, name }, error: null }
    : { name, scenario: null, error }
}

export function parseCalmStart(source: string): CalmStartFile {
  const { data, error } = parseJson(calmStart, source)
  return data ? { start: data, error: null } : { start: null, error }
}
