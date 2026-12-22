import { useSyncExternalStore } from 'react'
import { PlayControls } from '#/components/page/play-controls'
import { PageFrame } from '#/components/shell/page-frame'
import { ScenarioFooter } from '#/components/shell/scenario-footer'
import { ScenarioProvider } from '#/scenario/scenario-state'
import { usePlay } from '#/scenario/use-play'
import { ShellProvider } from '#/studio/shell-state'
import type { PlayData } from './play-data'
import { hashOf, screenAt } from './screen-hash'

const onHashChange = (listener: () => void) => {
  window.addEventListener('hashchange', listener)
  return () => window.removeEventListener('hashchange', listener)
}
const open = (name: string, at?: string) => {
  window.location.hash = hashOf(name, at)
}

/** The exported design: the studio's Play on its own, with no server behind it. */
export function Player({ data }: { data: PlayData }) {
  const screens = data.screens.map((s) => s.name)
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash)
  const { name, at } = screenAt(hash, screens)

  return (
    <ShellProvider root="player" playOnly>
      <ScenarioProvider
        files={data.scenarios}
        calmStart={{ start: data.calmStart, error: null }}
        screens={screens}
        page={name}
        open={open}
      >
        <main style={{ height: 'calc(100dvh - var(--ds-play-h, 0px))' }}>
          <Screen key={name} data={data} name={name} at={at} />
        </main>
        {data.scenarios.length > 0 && <ScenarioFooter />}
      </ScenarioProvider>
    </ShellProvider>
  )
}

function Screen({
  data,
  name,
  at,
}: {
  data: PlayData
  name: string
  at: string
}) {
  const page = { kind: 'screen', name } as const
  const { scene, note, follow, playClick, reportMissing } = usePlay({
    page,
    playing: true,
    screens: data.screens.map((s) => s.name),
    routes: data.routes,
    open,
  })

  return (
    <>
      <PageFrame
        page={page}
        variant={
          data.screens.find((s) => s.name === name)?.variant ?? 'proposal'
        }
        base="design"
        onFollow={follow}
        hash={at}
        scene={scene}
        onMissing={reportMissing}
        onPlayClick={playClick}
      />
      <PlayControls note={note} />
    </>
  )
}
