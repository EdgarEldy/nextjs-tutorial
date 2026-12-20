'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getUser,
  getUsers,
  type GetUsersParams,
} from '@/features/users/api/users.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the paginated users query for an ADMIN session.
 * @param params Page, size and optional sort
 * @returns TanStack users query
 */
export function useUsers(params: GetUsersParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['users', jti ?? 'anonymous', params],
    queryFn: ({ signal }) => getUsers(params, signal),
  })
}

/** Fetch one user and keep the detail private to the active session.
 * @param id User identifier
 * @returns TanStack user detail query
 */
export function useUser(id: number) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['users', jti ?? 'anonymous', id],
    queryFn: ({ signal }) => getUser(id, signal),
  })
}
