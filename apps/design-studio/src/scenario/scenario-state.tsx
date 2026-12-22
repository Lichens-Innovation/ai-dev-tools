import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import type { CalmStartFile, Scenario, ScenarioFile } from './scenario'

interface ScenarioState {
  files: ScenarioFile[]
  /** How the pages look before a scenario changes them. */
  calmStart: CalmStartFile
  /** The scenario being played, and its current step; null shows the pages as designed. */
  playing: { scenario: Scenario; index: number } | null
  /** Plays a scenario from a step (the first by default), opening the step's page. */
  play: (name: string, index?: number) => void
  stop: () => void
  /** Selectors of the open page's calm start and steps that match nothing: the design changed since the scenario was written. */
  missing: string[]
  /** The alternate versions they are missing from, when only those lack them: scenarios are written for version A. */
  unmatched: string[]
  reportMissing: (selectors: string[], versions?: string[]) => void
  /** The current step's page, when the studio has no such page to show. */
  noPage: string | null
  /** The user wandered off the current step's page. */
  away: boolean
}

const Context = createContext<ScenarioState | null>(null)

export function useScenarios(): ScenarioState {
  const value = useContext(Context)
  if (!value) throw new Error('useScenarios needs a ScenarioProvider')
  return value
}

/** The scenarios of design/scenarios and the one being played in Play, kept while the user moves between pages. */
export function ScenarioProvider({
  files,
  calmStart,
  screens,
  page: openPage,
  open,
  children,
}: {
  files: ScenarioFile[]
  calmStart: CalmStartFile
  /** The screens that can be rendered. */
  screens: string[]
  /** The screen that is open, if one is. */
  page: string | null
  /** Opens a screen, at an element id. */
  open: (page: string, at?: string) => void
  children: ReactNode
}) {
  const [at, setAt] = useState<{ name: string; index: number } | null>(null)
  const [{ missing, unmatched }, setMissing] = useState<{
    missing: string[]
    unmatched: string[]
  }>({ missing: [], unmatched: [] })

  // Read from the files each time: an edited scenario shows at once, a deleted one stops.
  const scenario = files.find((f) => f.name === at?.name)?.scenario ?? null
  const index = Math.min(at?.index ?? 0, (scenario?.steps.length ?? 1) - 1)

  const play = (name: string, next = 0) => {
    const step = files.find((f) => f.name === name)?.scenario?.steps.at(next)
    if (!step) return
    setAt({ name, index: next })
    if (!screens.includes(step.page)) return
    if (step.page === openPage && !step.at) return
    open(step.page, step.at)
  }

  const reportMissing = useCallback(
    (selectors: string[], versions: string[] = []) => {
      const next = {
        missing: selectors,
        unmatched: versions.includes('a') ? [] : versions,
      }
      setMissing((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      )
    },
    [],
  )

  const playing = useMemo(
    () => (scenario ? { scenario, index } : null),
    [scenario, index],
  )
  const page = scenario?.steps[index].page
  const noPage = page && !screens.includes(page) ? page : null

  return (
    <Context.Provider
      value={{
        files,
        calmStart,
        playing,
        play,
        stop: () => setAt(null),
        missing,
        unmatched,
        reportMissing,
        noPage,
        away: Boolean(page && !noPage && page !== openPage),
      }}
    >
      {children}
    </Context.Provider>
  )
}
