import { describe, expect, it } from 'vitest'
import { compareWith, playSearch } from '#/studio/play-search'

const single = { hasProposal: true, alternates: [] }
const three = { hasProposal: true, alternates: ['b', 'c'] }

describe('compareWith', () => {
  it('keeps the wanted version, else takes the first other one', () => {
    expect(compareWith(['a', 'b', 'c'], 'a', 'c')).toBe('c')
    expect(compareWith(['a', 'b', 'c'], 'c', 'c')).toBe('a')
    expect(compareWith(['a', 'b'], 'a', 'z')).toBe('b')
    expect(compareWith(['a'], 'a')).toBeNull()
  })
})

describe('playSearch', () => {
  it('opens a page as the studio does when nothing was chosen', () => {
    expect(playSearch(three, undefined, false)).toEqual({})
  })

  it('opens the version last played, alone or side by side', () => {
    const last = { version: 'b', compare: 'c' }
    expect(playSearch(three, last, false)).toEqual({
      variant: 'proposal',
      version: 'b',
    })
    expect(playSearch(three, last, true)).toEqual({
      variant: 'proposal',
      version: 'b',
      compare: 'c',
    })
  })

  it('compares a page never played, and leaves one with a single version alone', () => {
    expect(playSearch(three, undefined, true)).toEqual({
      variant: 'proposal',
      version: 'a',
      compare: 'b',
    })
    expect(playSearch(single, undefined, true)).toEqual({})
  })

  it('forgets a version that was discarded', () => {
    expect(playSearch(three, { version: 'd', compare: null }, false)).toEqual(
      {},
    )
  })
})
