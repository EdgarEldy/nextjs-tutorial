'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getProduct,
  getProducts,
  type GetProductsParams,
} from '@/features/products/api/products.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the paginated, filtered product list.
 * Products are public data, but the query key is still scoped by session
 * `jti` for consistency with every other list hook and so a create/update/
 * delete mutation (which always runs under a session) can invalidate it with
 * `runSessionGuardedSuccess`.
 * @param params Page, size, optional sort and optional category/name/price filters
 * @returns TanStack product list query
 */
export function useProducts(params: GetProductsParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['products', jti ?? 'anonymous', 'list', params],
    queryFn: ({ signal }) => getProducts(params, signal),
  })
}

/** Fetch one product.
 * @param id Product identifier
 * @returns TanStack product detail query, disabled for a non-positive id
 */
export function useProduct(id: number) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['products', jti ?? 'anonymous', 'detail', id],
    queryFn: ({ signal }) => getProduct(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
}
