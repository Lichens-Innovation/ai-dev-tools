import { useEffect, useMemo, useState } from 'react'
import { resolvePageLink } from '#/inspector/page-link'
import type { PageRoute } from '#/inspector/page-link'
import { isTrigger, sceneOf } from './play'
import { useScenarios } from './scenario-state'

/**
 * What a page does in Play, in the studio and in the exported design: its links open the other screens, and the
 * scenario being played changes it and waits for clicks on it.
 */
export function usePlay({
  page,
  playing,
  screens,
  routes,
  open,
}: {
  page: { kind: 'component' | 'screen'; name: string }
  playing: boolean
  /** The screens a link can open. */
  screens: string[]
  routes: PageRoute[]
  open: (name: string, hash: string) => void
}) {
  const { playing: played, calmStart, play, reportMissing } = useScenarios()
  /** Why the last link clicked opened nothing. A new object per click, so each one restarts the timer. */
  const [deadLink, setDeadLink] = useState<{ note: string } | null>(null)
  useEffect(() => {
    if (!deadLink) return
    const timer = setTimeout(() => setDeadLink(null), 4000)
    return () => clearTimeout(timer)
  }, [deadLink])

  const follow = (href: string, scrollTo: (id: string) => void) => {
    const link = resolvePageLink(href, screens, routes)
    if (link.to !== 'page') {
      setDeadLink({
        note:
          link.to === 'external'
            ? 'This link leaves the app'
            : `No designed page for ${link.path}`,
      })
      return
    }
    setDeadLink(null)
    if (page.kind === 'screen' && link.name === page.name) scrollTo(link.hash)
    else open(link.name, link.hash)
  }

  const scene = useMemo(
    () =>
      playing && played && page.kind === 'screen'
        ? sceneOf(
            played.scenario,
            played.index,
            page.name,
            calmStart.start ?? {},
          )
        : null,
    [playing, played, calmStart, page.kind, page.name],
  )

  /** Clicking what the scenario's next step waits for, on the page of the current step, plays that step. */
  const playClick = (target: Element | null) => {
    if (!played || page.kind !== 'screen') return false
    const { scenario, index } = played
    const trigger = scenario.steps.at(index + 1)?.when?.click
    if (!trigger || scenario.steps[index].page !== page.name) return false
    if (!isTrigger(target, trigger)) return false
    play(scenario.name, index + 1)
    return true
  }

  return {
    scene,
    note: deadLink?.note ?? null,
    follow,
    playClick,
    reportMissing,
  }
}
