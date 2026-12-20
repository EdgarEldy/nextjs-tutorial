import { describe, expect, it } from 'vitest'
import { buildRolePermissionDiff } from './useRoleMutations'

describe('buildRolePermissionDiff', () => {
  it('returns add and remove lists for changed selections', () => {
    expect(buildRolePermissionDiff([1, 2], [2, 3])).toEqual({
      add: [3],
      remove: [1],
    })
  })

  it('omits unchanged fields and represents no-op as undefined', () => {
    expect(buildRolePermissionDiff([1, 2], [1, 2])).toBeUndefined()
    expect(buildRolePermissionDiff([1], [1, 2])).toEqual({ add: [2] })
    expect(buildRolePermissionDiff([1, 2], [1])).toEqual({ remove: [2] })
  })
})
