import { useEffect, useRef } from 'react'

export const footerButton =
  'flex-none cursor-pointer rounded-md border border-(--line) px-3 py-1 hover:bg-(--bg-2) disabled:cursor-default disabled:opacity-40'

/** The bar of a footer in Play: the page leaves room for it (`--ds-play-h`), whatever its height. */
export function usePlayFooter() {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = bar.current
    if (!el) return
    const root = document.documentElement
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--ds-play-h', `${el.offsetHeight}px`),
    )
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--ds-play-h')
    }
  }, [])
  return bar
}
