'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  deleteUser,
  lockUser,
  unlockUser,
  updateUserProfile,
  updateUserRoles,
} from '@/features/users/api/users.service'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'
import type {
  UpdateProfileRequest,
  UpdateUserRolesRequest,
  UserResponse,
} from '@/features/users/types'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/**
 * Build a role diff for one PATCH.
 * Both arrays are omitted when unchanged, and no-op payloads return undefined.
 * @param originalIds Original assigned role identifiers
 * @param selectedIds Current checkbox selections
 * @returns Contract payload or undefined when no role changed
 */
export function buildUserRoleDiff(
  originalIds: number[],
  selectedIds: number[],
): UpdateUserRolesRequest | undefined {
  const original = new Set(originalIds)
  const selected = new Set(selectedIds)
  const add = selectedIds.filter((id) => !original.has(id))
  const remove = originalIds.filter((id) => !selected.has(id))
  if (add.length === 0 && remove.length === 0) return undefined
  return {
    ...(add.length > 0 ? { add } : {}),
    ...(remove.length > 0 ? { remove } : {}),
  }
}

/** Update a user profile and invalidate only the matching session cache.
 * @returns TanStack profile mutation
 */
export function useUpdateUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: UpdateProfileRequest }) => {
      const session = captureMutationSession()
      return updateUserProfile(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ value, session }: TokenGuardedResult<UserResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['users'],
        () => toast.success('User updated'),
      )
      void value
    },
  })
}

/** Delete a user and preserve session isolation.
 * @returns TanStack delete mutation
 */
export function useDeleteUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deleteUser(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['users'],
        () => toast.success('User deleted'),
      )
    },
  })
}

/** Lock a user account and preserve session isolation.
 * @returns TanStack lock mutation
 */
export function useLockUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return lockUser(id).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<UserResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['users'],
        () => toast.success('User locked'),
      )
    },
  })
}

/** Unlock a user account and preserve session isolation.
 * @returns TanStack unlock mutation
 */
export function useUnlockUserMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return unlockUser(id).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<UserResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['users'],
        () => toast.success('User unlocked'),
      )
    },
  })
}

/** Send exactly one role diff PATCH and invalidate only the matching session.
 * @returns TanStack role mutation
 */
export function useUpdateUserRolesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: UpdateUserRolesRequest }) => {
      const session = captureMutationSession()
      return updateUserRoles(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<UserResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['users'],
        () => toast.success('User roles updated'),
      )
    },
  })
}
