import { createContext, useContext, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { playSearch } from './play-search'
import type { Played, PlaySearch, Versioned } from './play-search'

interface PlayedVersions {
  /** Notes what is being played on a screen that has several versions. */
  remember: (screen: string, played: Played) => void
  /** How to open a screen from Play. */
  searchFor: (screen: (Versioned & { name: string }) | undefined) => PlaySearch
  /** The same, on a given version: next to the proposal while the user is comparing. */
  searchAt: (screen: Versioned, version: string) => PlaySearch
}

const Context = createContext<PlayedVersions | null>(null)

export function usePlayedVersions(): PlayedVersions {
  const value = useContext(Context)
  if (!value)
    throw new Error('usePlayedVersions needs a PlayedVersionsProvider')
  return value
}

/** The version chosen on each screen in Play, so that links and scenarios come back to it. Lasts until a reload. */
export function PlayedVersionsProvider({ children }: { children: ReactNode }) {
  const screens = useRef(new Map<string, Played>())
  const comparing = useRef(false)
  const value = useMemo<PlayedVersions>(
    () => ({
      remember: (screen, played) => {
        screens.current.set(screen, played)
        comparing.current = played.compare !== null
      },
      searchFor: (screen) =>
        screen
          ? playSearch(
              screen,
              screens.current.get(screen.name),
              comparing.current,
            )
          : {},
      searchAt: (screen, version) =>
        playSearch(screen, { version, compare: 'a' }, comparing.current),
    }),
    [],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}
