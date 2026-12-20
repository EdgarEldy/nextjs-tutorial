import { describe, expect, it } from 'vitest'
import { buildUserRoleDiff } from './useUserMutations'

describe('buildUserRoleDiff', () => {
  it('returns add and remove lists for changed selections', () => {
    expect(buildUserRoleDiff([1, 2], [2, 3])).toEqual({
      add: [3],
      remove: [1],
    })
  })

  it('omits unchanged fields and represents no-op as undefined', () => {
    expect(buildUserRoleDiff([1, 2], [1, 2])).toBeUndefined()
    expect(buildUserRoleDiff([1], [1, 2])).toEqual({ add: [2] })
    expect(buildUserRoleDiff([1, 2], [1])).toEqual({ remove: [2] })
  })
})
