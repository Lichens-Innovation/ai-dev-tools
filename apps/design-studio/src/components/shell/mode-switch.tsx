import { useShell } from '#/studio/shell-state'
import { MoonIcon, SunIcon } from './icons'

/** The light/dark switch: in the navbar, and next to the Inspect/Play switch when Play hides the navbar. */
export function ModeSwitch({ className }: { className: string }) {
  const shell = useShell()
  const dark = shell.mode === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label="Dark mode"
      title={dark ? 'Switch to light' : 'Switch to dark'}
      onClick={() => shell.setMode(dark ? 'light' : 'dark')}
      className={`flex flex-none cursor-pointer items-center justify-center rounded-lg text-(--ink) hover:bg-(--bg-2) ${className}`}
    >
      {dark ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}
