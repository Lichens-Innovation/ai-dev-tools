/** What a page has to choose from: `a` is the proposal, the others its alternates. */
export interface Versioned {
  hasProposal: boolean
  alternates: string[]
}

/** What was last played on a page: a version and, side by side, the one next to it. */
export interface Played {
  version: string
  compare: string | null
}

export interface PlaySearch {
  variant?: 'proposal'
  version?: string
  compare?: string
}

export const versionsOf = ({ hasProposal, alternates }: Versioned) => [
  ...(hasProposal ? ['a'] : []),
  ...alternates,
]

/** The version to show next to `version`: `wanted` when it can be, else the first other one; null when there is none. */
export const compareWith = (
  versions: string[],
  version: string,
  wanted?: string | null,
): string | null =>
  versions.find((v) => v === wanted && v !== version) ??
  versions.find((v) => v !== version) ??
  null

/**
 * How Play opens a page: on the version last played there, and side by side as long as the user is comparing. Without
 * either, as the studio opens it.
 */
export function playSearch(
  page: Versioned,
  last: Played | undefined,
  comparing: boolean,
): PlaySearch {
  const versions = versionsOf(page)
  const known = last && versions.includes(last.version) ? last : undefined
  if (versions.length < 2 || (!known && !comparing)) return {}
  const version = known?.version ?? versions[0]
  const compare = comparing
    ? compareWith(versions, version, known?.compare)
    : null
  return { variant: 'proposal', version, ...(compare && { compare }) }
}
