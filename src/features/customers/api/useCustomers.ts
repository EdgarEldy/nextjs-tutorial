'use client'

import { useQuery } from '@tanstack/react-query'
import {
  getCustomer,
  getCustomerOrders,
  getCustomers,
  type GetCustomerOrdersParams,
  type GetCustomersParams,
} from '@/features/customers/api/customers.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the paginated, name-searchable customer list.
 * @param params Page, size, optional sort and optional name search
 * @returns TanStack customer list query
 */
export function useCustomers(params: GetCustomersParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['customers', jti ?? 'anonymous', 'list', params],
    queryFn: ({ signal }) => getCustomers(params, signal),
  })
}

/** Fetch one customer, including rolled-up `products` and `total`.
 * @param id Customer identifier
 * @returns TanStack customer detail query, disabled for a non-positive id
 */
export function useCustomer(id: number) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['customers', jti ?? 'anonymous', 'detail', id],
    queryFn: ({ signal }) => getCustomer(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
}

/** Fetch a customer's paginated order history.
 * @param id Customer identifier
 * @param params Page, size and optional sort
 * @returns TanStack order history query, disabled for a non-positive id
 */
export function useCustomerOrders(id: number, params: GetCustomerOrdersParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['customers', jti ?? 'anonymous', 'orders', id, params],
    queryFn: ({ signal }) => getCustomerOrders(id, params, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
}
