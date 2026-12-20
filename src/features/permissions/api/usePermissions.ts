'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getPermissions,
  type GetPermissionsParams,
} from '@/features/permissions/api/permissions.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the paginated permissions query for an ADMIN session.
 * @param params Page, size and optional sort
 * @returns TanStack permissions query
 */
export function usePermissions(params: GetPermissionsParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['permissions', jti ?? 'anonymous', params],
    queryFn: ({ signal }) => getPermissions(params, signal),
  })
}
