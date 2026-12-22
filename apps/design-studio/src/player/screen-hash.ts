/** The address of a screen in the exported design, `#/costs` or `#/costs/<element id>`: any static host serves it. */
export const hashOf = (screen: string, at = '') =>
  `#/${screen}${at ? `/${encodeURIComponent(at)}` : ''}`

/** The screen an address opens; an unknown one opens the home page, else the first screen. */
export function screenAt(
  hash: string,
  screens: string[],
): { name: string; at: string } {
  const [name = '', at = ''] = hash.replace(/^#\/?/, '').split('/', 2)
  if (screens.includes(name)) return { name, at: decode(at) }
  const first = ['home', 'index'].find((n) => screens.includes(n))
  return { name: first ?? screens[0], at: '' }
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return ''
  }
}
