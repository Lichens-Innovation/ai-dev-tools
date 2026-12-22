import { InteractToggle } from '#/components/shell/interact-toggle'
import { ModeSwitch } from '#/components/shell/mode-switch'
import { useScenarios } from '#/scenario/scenario-state'
import type { ReactNode } from 'react'

/**
 * What floats over a page in Play, where it takes the whole window: a note when a clicked link has no page to open and,
 * with no footer to hold them, `tools` (the versions), light/dark and Inspect/Play. Those are faded until used, so they do not hide
 * the design, and sit where the footer's switch was.
 */
export function PlayControls({
  note,
  tools,
  covered = false,
}: {
  note: string | null
  /** Another footer is open and holds the controls. */
  covered?: boolean
  tools?: ReactNode
}) {
  const { files } = useScenarios()

  return (
    <div className="pointer-events-none fixed right-4 bottom-[calc(var(--ds-play-h,0px)+0.5rem)] z-20 flex items-center gap-2 text-sm text-(--ink)">
      <div role="status">
        {note && (
          <span className="block rounded-lg border border-(--line) bg-(--bg-elev) px-3 py-2 shadow-md">
            {note}
          </span>
        )}
      </div>
      {files.length === 0 && !covered && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-(--bg-elev) opacity-50 shadow-md transition-opacity focus-within:opacity-100 hover:opacity-100">
          {tools}
          <ModeSwitch className="size-8" />
          <InteractToggle />
        </div>
      )}
    </div>
  )
}
