'use client'

import { useQuery } from '@tanstack/react-query'
import { getRoles, type GetRolesParams } from '@/features/roles/api/roles.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the paginated role list for an ADMIN session.
 * @param params Page, size and optional sort
 * @returns TanStack roles query
 */
export function useRoles(params: GetRolesParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['roles', jti ?? 'anonymous', params],
    queryFn: ({ signal }) => getRoles(params, signal),
  })
}
