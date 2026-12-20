'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  createRole,
  deleteRole,
  updateRole,
  updateRolePermissions,
} from '@/features/roles/api/roles.service'
import type {
  RoleRequest,
  RoleResponse,
  UpdateRolePermissionsRequest,
} from '@/features/roles/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/**
 * Build a permission diff for one PATCH.
 * Both arrays are omitted when unchanged, and no-op payloads return undefined.
 * @param originalIds Original assigned permission identifiers
 * @param selectedIds Current checkbox selections
 * @returns Contract payload or undefined when no permission changed
 */
export function buildRolePermissionDiff(
  originalIds: number[],
  selectedIds: number[],
): UpdateRolePermissionsRequest | undefined {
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

/** Create a role and invalidate only the matching session cache.
 * @returns TanStack role creation mutation
 */
export function useCreateRoleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: RoleRequest) => {
      const session = captureMutationSession()
      return createRole(request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<RoleResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['roles'],
        () => toast.success('Role created'),
      )
    },
  })
}

/** Update a role and invalidate only the matching session cache.
 * @returns TanStack role update mutation
 */
export function useUpdateRoleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: RoleRequest }) => {
      const session = captureMutationSession()
      return updateRole(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<RoleResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['roles'],
        () => toast.success('Role updated'),
      )
    },
  })
}

/** Delete a role and preserve 422 dialog state in the caller.
 * @returns TanStack role deletion mutation
 */
export function useDeleteRoleMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deleteRole(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['roles'],
        () => toast.success('Role deleted'),
      )
    },
  })
}

/** Send exactly one permission diff PATCH and invalidate matching role caches.
 * @returns TanStack role permission mutation
 */
export function useUpdateRolePermissionsMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ roleId, request }: {
      roleId: number
      request: UpdateRolePermissionsRequest
    }) => {
      const session = captureMutationSession()
      return updateRolePermissions(roleId, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<RoleResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['roles', 'permissions'],
        () => toast.success('Role permissions updated'),
      )
    },
  })
}
