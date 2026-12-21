import { Link, useRouterState } from '@tanstack/react-router'
import { usePalette } from '#/palette/palette-state'
import { BAR_HEIGHT, useShell } from '#/studio/shell-state'
import { jumpTo } from '#/studio/use-nav-sections'
import {
  Burger,
  MoonIcon,
  PaletteIcon,
  RequirementsIcon,
  SideBySideIcon,
  StackIcon,
  SunIcon,
  TailwindIcon,
} from './icons'

const iconButton =
  'flex size-9 flex-none cursor-pointer items-center justify-center rounded-lg text-(--ink) hover:bg-(--bg-2)'

const iconLink =
  'flex size-9 flex-none items-center justify-center rounded-lg text-(--ink) hover:bg-(--bg-2) [&[aria-current=page]]:text-(--primary)'

function usePageTitle(): string {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const page = /^\/pages\/(component|screen)\/([^/]+)/.exec(pathname)
  if (page) return decodeURIComponent(page[2])
  return pathname === '/' ? 'Design studio' : ''
}

/** The fixed bar of every page: sidebar toggle, palette, requirements, stack and Tailwind links, title, sections, light/dark switch. */
export function Navbar() {
  const shell = useShell()
  const palette = usePalette()
  const title = usePageTitle()

  return (
    <header
      className="fixed inset-x-0 top-0 z-40 flex items-center gap-3 border-b border-(--line) bg-(--bg-elev) px-4 text-sm text-(--ink)"
      style={{ height: BAR_HEIGHT }}
    >
      <button
        type="button"
        title="Pages"
        aria-label="Toggle the page list"
        aria-expanded={shell.sidebar}
        onClick={() => shell.setSidebar(!shell.sidebar)}
        className="size-9 flex-none cursor-pointer rounded-lg hover:bg-(--bg-2)"
      >
        <Burger open={shell.sidebar} />
      </button>
      {palette && (
        <Link
          to="/palette"
          title="Palette"
          aria-label="Palette"
          className={iconLink}
        >
          <PaletteIcon />
        </Link>
      )}
      <Link
        to="/requirements"
        title="Requirements"
        aria-label="Requirements"
        className={iconLink}
      >
        <RequirementsIcon />
      </Link>
      <Link to="/stack" title="Stack" aria-label="Stack" className={iconLink}>
        <StackIcon />
      </Link>
      {palette?.namespace && (
        <Link
          to="/tailwind"
          title="Tailwind classes"
          aria-label="Tailwind classes"
          className={iconLink}
        >
          <TailwindIcon />
        </Link>
      )}
      <div className="max-w-[30vw] flex-none truncate text-[15px] font-semibold">
        {title}
      </div>
      <nav
        aria-label="Sections"
        className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]"
      >
        {shell.sections.map((section) => (
          <button
            key={section.label}
            type="button"
            onClick={() => jumpTo(section)}
            aria-current={section.label === shell.activeSection || undefined}
            className="h-8 flex-none cursor-pointer rounded-lg px-3 font-medium whitespace-nowrap hover:bg-(--bg-2) aria-[current]:bg-(--primary-dim) aria-[current]:font-semibold aria-[current]:text-(--primary)"
          >
            {section.label}
          </button>
        ))}
      </nav>
      <div
        role="group"
        aria-label="Page interaction"
        title="Inspect picks elements; Play lets the page react (Alt+Shift+P)"
        className="flex h-8 flex-none overflow-hidden rounded-lg border border-(--line)"
      >
        {(['inspect', 'play'] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={shell.interact === value}
            onClick={() => shell.setInteract(value)}
            className="cursor-pointer px-3 font-medium capitalize hover:bg-(--bg-2) aria-pressed:bg-(--primary) aria-pressed:text-white"
          >
            {value}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={shell.sideBySide}
        title="Show light and dark side by side"
        aria-label="Side by side"
        onClick={() => shell.setSideBySide(!shell.sideBySide)}
        className={`${iconButton} aria-pressed:bg-(--bg-3) aria-pressed:text-(--primary)`}
      >
        <SideBySideIcon />
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={shell.mode === 'dark'}
        aria-label="Dark mode"
        title={shell.mode === 'dark' ? 'Switch to light' : 'Switch to dark'}
        onClick={() => shell.setMode(shell.mode === 'dark' ? 'light' : 'dark')}
        className={iconButton}
      >
        {shell.mode === 'dark' ? <MoonIcon /> : <SunIcon />}
      </button>
    </header>
  )
}
