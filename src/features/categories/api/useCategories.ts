'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getCategories,
  getCategory,
  type GetCategoriesParams,
} from '@/features/categories/api/categories.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the paginated category list.
 * Categories are public data, but the query key is still scoped by session
 * `jti` for consistency with every other list hook and so a create/update/
 * delete mutation (which always runs under a session) can invalidate it with
 * `runSessionGuardedSuccess`.
 * @param params Page, size and optional sort
 * @returns TanStack category list query
 */
export function useCategories(params: GetCategoriesParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['categories', jti ?? 'anonymous', 'list', params],
    queryFn: ({ signal }) => getCategories(params, signal),
  })
}

/** Fetch one category with its products filled in.
 * @param id Category identifier
 * @returns TanStack category detail query, disabled for a non-positive id
 */
export function useCategory(id: number) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['categories', jti ?? 'anonymous', 'detail', id],
    queryFn: ({ signal }) => getCategory(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
}

/**
 * Load every category as flat picker options.
 *
 * WHY a dedicated hook instead of reusing useCategories with a large size?
 * The future ProductFormDialog (feature/products) needs a full, unpaginated
 * list of categories for its category select, not one page of results. This
 * hook requests a single large page (mirroring the `size=1000` convention
 * already used by the role and permission pickers) and projects the response
 * down to the `content` array so consumers don't need to know about paging
 * at all.
 *
 * `staleTime` mirrors react-tutorial's `useAllCategories`, which caches the
 * flat option list for five minutes: it backs a picker, not a live table, so
 * refetching on every component mount would be wasted work.
 * @returns TanStack query resolving to the flat category array
 */
export function useCategoryOptions() {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['categories', jti ?? 'anonymous', 'options'],
    queryFn: ({ signal }) => getCategories({ page: 0, size: 1000 }, signal),
    select: (data) => data.content,
    staleTime: 5 * 60 * 1000,
  })
}
