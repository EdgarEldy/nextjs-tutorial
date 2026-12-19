'use client'

import { useQuery } from '@tanstack/react-query'
import { getCustomers } from '@/features/customers/api/customers.service'
import { getProducts } from '@/features/products/api/products.service'
import {
  getOrder,
  getOrders,
  type GetOrdersParams,
} from '@/features/orders/api/orders.service'
import { useAuthStore } from '@/stores/auth.store'

/** Fetch the flat, paginated order list.
 * @param params Page, size and optional sort
 * @returns TanStack order list query
 */
export function useOrders(params: GetOrdersParams) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['orders', jti ?? 'anonymous', 'list', params],
    queryFn: ({ signal }) => getOrders(params, signal),
  })
}

/** Fetch one order, including its embedded customer, product and items.
 * @param id Order identifier
 * @returns TanStack order detail query, disabled for a non-positive id
 */
export function useOrder(id: number) {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['orders', jti ?? 'anonymous', 'detail', id],
    queryFn: ({ signal }) => getOrder(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
}

/**
 * Load every customer as flat picker options for `OrderFormDialog`'s
 * create and edit forms.
 *
 * WHY a dedicated hook instead of reusing `useCustomers` with a large page
 * size directly? Mirrors `useCategoryOptions` (`feature/categories`): one
 * large page (`size: 1000`) is requested and projected down to `content` so
 * the dialog's customer select does not need to know about paging at all.
 *
 * This is deliberately different from `OrdersPage`'s own customer filter,
 * which is scoped to the orders already loaded on the current page rather
 * than the full customer list -- see the README's feature/orders task list,
 * which asks for both: a page-scoped filter on the list, and a full,
 * cross-page option set for the create/edit picker.
 *
 * The queryKey shares the `'customers'` prefix with every other customer
 * query, so a customer create/update/delete mutation's invalidation of that
 * prefix also refreshes this option list.
 * @returns TanStack query resolving to the flat customer array
 */
export function useCustomerOptions() {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['customers', jti ?? 'anonymous', 'options'],
    queryFn: ({ signal }) => getCustomers({ page: 0, size: 1000 }, signal),
    select: (data) => data.content,
  })
}

/**
 * Load every product as flat picker options for `OrderFormDialog`'s create
 * and edit forms, mirroring `useCustomerOptions` above for the same reason.
 * @returns TanStack query resolving to the flat product array
 */
export function useProductOptions() {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['products', jti ?? 'anonymous', 'options'],
    queryFn: ({ signal }) => getProducts({ page: 0, size: 1000 }, signal),
    select: (data) => data.content,
  })
}
