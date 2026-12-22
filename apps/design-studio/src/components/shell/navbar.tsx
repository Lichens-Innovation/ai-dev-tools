import { Link } from '@tanstack/react-router'
import { usePalette } from '#/palette/palette-state'
import { BAR_HEIGHT, useShell } from '#/studio/shell-state'
import {
  Burger,
  PaletteIcon,
  RequirementsIcon,
  SideBySideIcon,
  StackIcon,
} from './icons'
import { ModeSwitch } from './mode-switch'

const iconButton =
  'flex size-9 flex-none cursor-pointer items-center justify-center rounded-lg text-(--ink) hover:bg-(--bg-2)'

const iconLink =
  'flex size-9 flex-none items-center justify-center rounded-lg text-(--ink) hover:bg-(--bg-2) [&[aria-current=page]]:text-(--primary)'

/** The fixed bar of every page: sidebar toggle, the app's name, palette, requirements and stack links, side by side, light/dark switch. */
export function Navbar({ appName }: { appName: string | null }) {
  const shell = useShell()
  const palette = usePalette()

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
      {appName && (
        <Link
          to="/"
          title={appName}
          // `!`: the shared reset styles every link, outside the layers the utilities are in.
          className="max-w-[40vw] truncate text-[15px] font-semibold text-(--ink)! no-underline!"
        >
          {appName}
        </Link>
      )}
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
      <span className="flex-1" />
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
      <ModeSwitch className="size-9" />
    </header>
  )
}
