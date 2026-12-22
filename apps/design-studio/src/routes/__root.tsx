import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useMatch,
  useNavigate,
  useRouter,
  useRouterState,
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { PlayTools } from '#/components/page/play-tools'
import { Navbar } from '#/components/shell/navbar'
import { PaletteFooter } from '#/components/shell/palette-footer'
import { ReviewFooter } from '#/components/shell/review-footer'
import { ScenarioFooter } from '#/components/shell/scenario-footer'
import { SectionNav } from '#/components/shell/section-nav'
import { Sidebar } from '#/components/shell/sidebar'
import { InspectProvider } from '#/inspector/inspect-state'
import { PaletteProvider } from '#/palette/palette-state'
import { ReviewProvider, useReview } from '#/review/review-state'
import { ScenarioProvider, useScenarios } from '#/scenario/scenario-state'
import { answerReview, getShell } from '#/server/functions'
import {
  BAR_HEIGHT,
  SECTIONS_ROW_HEIGHT,
  SIDEBAR_WIDTH,
  ShellProvider,
  useShell,
} from '#/studio/shell-state'
import {
  PlayedVersionsProvider,
  usePlayedVersions,
} from '#/studio/played-versions'
import { versionsOf } from '#/studio/play-search'
import { connectStudioStream, onStudioMessage } from '#/studio-events'

import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Design studio' },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  loader: () => getShell(),
  component: RootLayout,
  notFoundComponent: () => (
    <main className="p-6">
      <p>Not found.</p>
      <a href="/" className="underline">
        Back to the pages
      </a>
    </main>
  ),
  shellComponent: RootDocument,
})

function RootLayout() {
  return (
    <PlayedVersionsProvider>
      <RootProviders />
    </PlayedVersionsProvider>
  )
}

function RootProviders() {
  const { root, name, pages, palette, scenarios, calmStart } =
    Route.useLoaderData()
  const screens = pages
    .filter((p) => p.kind === 'screen' && (p.hasReference || p.hasProposal))
    .map((p) => p.name)
  const navigate = useNavigate()
  const { searchFor } = usePlayedVersions()
  const page = useRouterState({
    select: (s) =>
      /^\/pages\/screen\/([^/]+)$/.exec(s.location.pathname)?.[1] ?? null,
  })
  const open = (screen: string, at?: string) =>
    void navigate({
      to: '/pages/$kind/$name',
      params: { kind: 'screen', name: screen },
      // On the page already: stay on the version being played.
      search:
        screen === page
          ? (current) => current
          : searchFor(
              pages.find((p) => p.kind === 'screen' && p.name === screen),
            ),
      hash: at,
    })

  return (
    <ShellProvider root={root}>
      <PaletteProvider initial={palette}>
        <InspectProvider>
          <ScenarioProvider
            files={scenarios}
            calmStart={calmStart}
            screens={screens}
            page={page}
            open={open}
          >
            <Reviewing>
              <Studio
                appName={name}
                pages={pages}
                hasScenarios={scenarios.length > 0}
              />
            </Reviewing>
          </ScenarioProvider>
        </InspectProvider>
      </PaletteProvider>
    </ShellProvider>
  )
}

/** Connects the review of the design changes to the pages: opening one switches to Play and stops the scenario. */
function Reviewing({ children }: { children: React.ReactNode }) {
  const { review, pages } = Route.useLoaderData()
  const navigate = useNavigate()
  const router = useRouter()
  const { setInteract } = useShell()
  const { stop } = useScenarios()
  const { searchAt } = usePlayedVersions()
  const open = useMatch({
    from: '/pages/$kind/$name',
    shouldThrow: false,
    select: (match) => match.loaderData,
  })
  const screen = (name: string) =>
    pages.find((p) => p.kind === 'screen' && p.name === name)

  return (
    <ReviewProvider
      review={review}
      versions={(name) => {
        const found = screen(name)
        return found ? versionsOf(found) : null
      }}
      shown={
        open?.summary.kind === 'screen' && open.view.variant === 'proposal'
          ? {
              page: open.summary.name,
              versions: [
                open.view.version,
                ...(open.view.compare ? [open.view.compare] : []),
              ],
            }
          : null
      }
      open={(name, version) => {
        const found = screen(name)
        if (!found) return
        stop()
        setInteract('play')
        void navigate({
          to: '/pages/$kind/$name',
          params: { kind: 'screen', name },
          // A page with a single version opens on it by default.
          search: searchAt(found, version),
          // /review only leads here: Back must not land on it.
          replace: router.state.location.pathname === '/review',
        })
      }}
      save={async (id, answer) => {
        const result = await answerReview({ data: { id, ...answer } })
        await router.invalidate()
        return result.ok ? null : result.message
      }}
    >
      {children}
    </ReviewProvider>
  )
}

/** Play on a rendered page: the page takes the whole window. Wireframes and the studio's own pages keep the bars. */
function useImmersive(): boolean {
  const { interact } = useShell()
  const variant = useMatch({
    from: '/pages/$kind/$name',
    shouldThrow: false,
    select: (match) => match.loaderData?.view.variant,
  })
  return (
    interact === 'play' && (variant === 'reference' || variant === 'proposal')
  )
}

function Studio({
  appName,
  pages,
  hasScenarios,
}: {
  appName: string | null
  pages: Awaited<ReturnType<typeof getShell>>['pages']
  hasScenarios: boolean
}) {
  const navigate = useNavigate()
  const router = useRouter()
  const shell = useShell()
  const immersive = useImmersive()
  const { active: reviewing } = useReview()
  const sectionsRow =
    !immersive && shell.sections.length > 0 && !shell.sectionsAside

  useEffect(() => {
    const close = connectStudioStream()
    const off = onStudioMessage((message) => {
      // A page, a version or a wireframe was added or removed, or a document was written: the sidebar and the views
      // read it again.
      if (
        message.type === 'change' &&
        (message.event.kind === 'page' ||
          message.event.kind === 'wireframe' ||
          message.event.kind === 'doc')
      )
        void router.invalidate()
      // Once the list is read again: Claude may have written it just before.
      if (message.type === 'review')
        void router.invalidate().then(() => navigate({ to: '/review' }))
      if (message.type !== 'open') return
      const { target } = message
      void navigate({
        to: '/pages/$kind/$name',
        params: { kind: message.kind, name: message.name },
        search:
          target.view === 'wireframe'
            ? { variant: 'wireframe', wireframe: target.wireframe }
            : target.view === 'proposal'
              ? { variant: 'proposal', version: target.version }
              : { variant: 'reference' },
      })
    })
    return () => {
      off()
      close()
    }
  }, [navigate, router])

  return (
    <>
      {/* Hidden, not unmounted, so the sidebar and the footer keep their state. */}
      <div hidden={immersive}>
        <Navbar appName={appName} />
        <Sidebar pages={pages} />
      </div>
      <main
        className="min-h-screen bg-(--bg) text-(--ink) transition-[padding] duration-200"
        style={
          immersive
            ? undefined
            : {
                paddingTop: BAR_HEIGHT,
                paddingBottom: 'var(--ds-footer-h, 0px)',
                paddingLeft: shell.sidebar && shell.wide ? SIDEBAR_WIDTH : 0,
              }
        }
      >
        <div
          className={shell.sectionsAside ? 'flex' : undefined}
          style={
            {
              '--ds-sections-h': sectionsRow
                ? `${SECTIONS_ROW_HEIGHT}px`
                : '0px',
            } as React.CSSProperties
          }
        >
          {!immersive && <SectionNav />}
          <div className="min-w-0 flex-1">
            <Outlet />
          </div>
        </div>
      </main>
      <div hidden={immersive}>
        <PaletteFooter />
      </div>
      {immersive && reviewing && <ReviewFooter tools={<PlayTools />} />}
      {immersive && !reviewing && hasScenarios && (
        <ScenarioFooter tools={<PlayTools />} />
      )}
    </>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="font-sans antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  )
}
