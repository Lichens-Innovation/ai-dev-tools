import {
  BAR_HEIGHT,
  SECTIONS_ROW_HEIGHT,
  SECTIONS_WIDTH,
  useShell,
} from '#/studio/shell-state'
import { jumpTo } from '#/studio/use-nav-sections'

/**
 * The open page's sections, following the scroll: a menu on the left of the page, or a row above it when there is no
 * room. Nothing when the page has no sections.
 */
export function SectionNav() {
  const { sections, activeSection, sectionsAside } = useShell()
  if (!sections.length) return null
  return (
    <nav
      aria-label="Sections of this page"
      className={
        sectionsAside
          ? 'sticky flex-none self-start overflow-y-auto border-r border-(--line) p-3'
          : 'overflow-x-auto border-b border-(--line) px-3'
      }
      style={
        sectionsAside
          ? {
              top: BAR_HEIGHT,
              width: SECTIONS_WIDTH,
              height: `calc(100vh - ${BAR_HEIGHT}px - var(--ds-footer-h, 0px))`,
            }
          : { height: SECTIONS_ROW_HEIGHT }
      }
    >
      <ul
        className={
          sectionsAside
            ? 'm-0 flex list-none flex-col gap-1 p-0'
            : 'm-0 flex h-full list-none items-center gap-1 p-0'
        }
      >
        {sections.map((section, i) => (
          <li key={`${i}-${section.label}`} className="flex-none">
            <button
              type="button"
              onClick={() => jumpTo(section)}
              aria-current={section.label === activeSection || undefined}
              className={`cursor-pointer rounded-lg px-3 text-left text-sm text-(--ink) hover:bg-(--bg-2) aria-[current]:bg-(--primary-dim) aria-[current]:font-semibold aria-[current]:text-(--primary) ${
                sectionsAside
                  ? 'min-h-10 w-full py-2 [overflow-wrap:anywhere]'
                  : 'h-8 whitespace-nowrap'
              }`}
            >
              {section.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
