import { useShell } from '#/studio/shell-state'
import { InspectIcon, PlayIcon } from './icons'

const modes = [
  {
    value: 'inspect',
    label: 'Inspect',
    title: 'Inspect: a click picks an element (Alt+Shift+P)',
    Icon: InspectIcon,
  },
  {
    value: 'play',
    label: 'Play',
    title: 'Play: the page reacts to clicks and keys (Alt+Shift+P)',
    Icon: PlayIcon,
  },
] as const

/** The Inspect/Play switch. Always the last thing at the bottom right, whichever footer shows, so it never moves. */
export function InteractToggle() {
  const shell = useShell()
  if (shell.playOnly) return null

  return (
    <div
      role="group"
      aria-label="Page interaction"
      className="flex h-8 flex-none overflow-hidden rounded-lg border border-(--line) bg-(--bg-elev) text-(--ink)"
    >
      {modes.map(({ value, label, title, Icon }) => (
        <button
          key={value}
          type="button"
          title={title}
          aria-label={label}
          aria-pressed={shell.interact === value}
          onClick={() => shell.setInteract(value)}
          className="flex w-9 cursor-pointer items-center justify-center hover:bg-(--bg-2) focus-visible:-outline-offset-2 aria-pressed:bg-(--primary) aria-pressed:text-white"
        >
          <Icon />
        </button>
      ))}
    </div>
  )
}
