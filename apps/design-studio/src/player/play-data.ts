import type { PageRoute } from '#/inspector/page-link'
import type { CalmStart, ScenarioFile } from '#/scenario/scenario'

/** What an exported design plays: written into its index.html by `server/export-play.ts`, read by the player. */
export interface PlayData {
  name: string
  screens: { name: string; variant: 'reference' | 'proposal' }[]
  routes: PageRoute[]
  scenarios: ScenarioFile[]
  calmStart: CalmStart
}
