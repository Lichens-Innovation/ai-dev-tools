import { useState } from 'react'
import type { ReactNode } from 'react'
import { useScenarios } from '#/scenario/scenario-state'
import { Chevron } from './icons'
import { InteractToggle } from './interact-toggle'
import { ModeSwitch } from './mode-switch'
import { footerButton as button, usePlayFooter } from './play-footer'

/**
 * The footer in Play, in the place of the palette: the current step of the scenario with Previous and Next, opening
 * into the list of scenarios, then `tools` (the versions of the page, in the studio). The list covers the page instead of shrinking it. Mounted only when there are scenarios.
 */
export function ScenarioFooter({ tools }: { tools?: ReactNode }) {
  const {
    files,
    calmStart,
    playing,
    play,
    stop,
    missing,
    unmatched,
    noPage,
    away,
  } = useScenarios()
  const [open, setOpen] = useState(false)
  const bar = usePlayFooter()

  const steps = playing?.scenario.steps ?? []
  const index = playing?.index ?? 0
  const step = steps.at(index)
  const next = playing ? steps.at(index + 1) : undefined
  const go = (to: number) => playing && play(playing.scenario.name, to)

  return (
    <footer
      aria-label="Scenarios"
      className="fixed inset-x-0 bottom-0 z-30 bg-(--bg-elev) text-sm text-(--ink)"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      {open && (
        <ul
          id="scenario-list"
          className="absolute inset-x-0 bottom-full max-h-[50vh] overflow-y-auto border-t border-(--line) bg-(--bg-elev) p-2 shadow-md"
        >
          {calmStart.error && (
            <li className="px-3 py-2 text-(--ink-2)">
              _start.json cannot be read, so scenarios start from the pages as
              designed: {calmStart.error}
            </li>
          )}
          {files.map(({ name, scenario, error }) => (
            <li key={name}>
              {scenario ? (
                <button
                  type="button"
                  aria-current={playing?.scenario.name === name || undefined}
                  onClick={() => {
                    play(name)
                    setOpen(false)
                  }}
                  className="flex w-full cursor-pointer flex-wrap items-baseline gap-x-3 rounded-md px-3 py-2 text-left hover:bg-(--bg-2) aria-[current]:font-semibold"
                >
                  <span>{scenario.title}</span>
                  <span className="text-xs text-(--ink-3)">
                    {scenario.covers.join(', ')}
                  </span>
                </button>
              ) : (
                <p className="px-3 py-2 text-(--ink-2)">
                  {name}.json cannot be played: {error}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      <div
        ref={bar}
        className="flex items-center gap-4 border-t border-(--line) px-4 py-2"
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="scenario-list"
            onClick={() => setOpen(!open)}
            className="flex flex-none cursor-pointer items-center gap-2 font-medium"
          >
            <Chevron open={open} />
            {playing ? playing.scenario.title : `Scenarios (${files.length})`}
          </button>
          <div role="status" className="min-w-0 flex-1 basis-80">
            {step && (
              <p>
                <span className="text-(--ink-3)">
                  {index + 1}/{steps.length}
                </span>{' '}
                {step.text}
              </p>
            )}
            {next?.when && (
              <p className="font-medium">Your turn: {next.when.say}</p>
            )}
            {step?.undesigned && (
              <p className="text-(--ink-2)">
                Not designed yet: {step.undesigned}
              </p>
            )}
            {noPage && (
              <p className="text-(--ink-2)">No designed page named {noPage}</p>
            )}
            {playing && missing.length > 0 && (
              <p className="text-(--ink-2)">
                {unmatched.length > 0
                  ? `This step does not match version ${unmatched.map((v) => v.toUpperCase()).join(' and ')}. Not found:`
                  : 'The design changed. Not found on this page:'}{' '}
                <code>{missing.join(', ')}</code>
              </p>
            )}
          </div>
          {playing && (
            <div className="flex flex-none gap-2">
              {away && (
                <button
                  type="button"
                  className={button}
                  onClick={() => go(index)}
                >
                  Back to this step
                </button>
              )}
              <button
                type="button"
                className={button}
                disabled={index === 0}
                onClick={() => go(index - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className={button}
                disabled={!next}
                onClick={() => go(index + 1)}
              >
                Next
              </button>
              <button
                type="button"
                className={button}
                title="Show the pages as designed"
                onClick={stop}
              >
                Stop
              </button>
            </div>
          )}
        </div>
        {/* At the bottom of the bar, so it stays in place when the text takes several lines. */}
        <div className="flex flex-none items-center gap-2 self-end">
          {tools}
          <ModeSwitch className="size-8" />
          <InteractToggle />
        </div>
      </div>
    </footer>
  )
}
