'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  createPermission,
  deletePermission,
} from '@/features/permissions/api/permissions.service'
import type { PermissionRequest, PermissionResponse } from '@/features/permissions/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/** Create a permission and invalidate only the matching session cache.
 * @returns TanStack permission creation mutation
 */
export function useCreatePermissionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: PermissionRequest) => {
      const session = captureMutationSession()
      return createPermission(request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<PermissionResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['permissions', 'roles'],
        () => toast.success('Permission created'),
      )
    },
  })
}

/** Delete a permission while keeping inline 422 state in the caller.
 * @returns TanStack permission deletion mutation
 */
export function useDeletePermissionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deletePermission(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['permissions'],
        () => toast.success('Permission deleted'),
      )
    },
  })
}
