'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  checkoutOrder,
  deleteOrder,
  updateOrder,
  updateOrderStatus,
} from '@/features/orders/api/orders.service'
import type {
  OrderRequest,
  OrderResponse,
  OrderStatusUpdateRequest,
} from '@/features/orders/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/** Resource prefixes invalidated after a successful checkout. Checkout both
 * creates an order from the cart and empties that cart server-side, so both
 * caches must refresh together -- unlike the admin mutations below, which
 * never touch the cart. */
const CHECKOUT_INVALIDATED_RESOURCES = ['orders', 'cart']

/** Resource prefix invalidated after an admin edit, status update or
 * delete. */
const ORDER_INVALIDATED_RESOURCES = ['orders']

/** Check out the current cart, creating an order from it, and invalidate
 * only the matching session's `orders` and `cart` caches.
 * @returns TanStack checkout mutation resolving to the created order
 */
export function useCheckoutOrderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => {
      const session = captureMutationSession()
      return checkoutOrder().then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<OrderResponse>) => {
      runSessionGuardedSuccess(queryClient, session, CHECKOUT_INVALIDATED_RESOURCES, () => {
        toast.success('Order placed')
      })
    },
  })
}

/** Directly replace an order's customer, product and quantity (ADMIN only,
 * no cart involved) and invalidate only the matching session cache.
 * @returns TanStack order update mutation
 */
export function useUpdateOrderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: OrderRequest }) => {
      const session = captureMutationSession()
      return updateOrder(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<OrderResponse>) => {
      runSessionGuardedSuccess(queryClient, session, ORDER_INVALIDATED_RESOURCES, () => {
        toast.success('Order updated')
      })
    },
  })
}

/** Update an order's status (ADMIN only) and invalidate only the matching
 * session cache.
 * @returns TanStack order status-update mutation
 */
export function useUpdateOrderStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: OrderStatusUpdateRequest }) => {
      const session = captureMutationSession()
      return updateOrderStatus(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<OrderResponse>) => {
      runSessionGuardedSuccess(queryClient, session, ORDER_INVALIDATED_RESOURCES, () => {
        toast.success('Order status updated')
      })
    },
  })
}

/** Delete an order (ADMIN only) while keeping inline error state in the
 * caller, and invalidate only the matching session cache.
 * @returns TanStack order deletion mutation
 */
export function useDeleteOrderMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deleteOrder(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(queryClient, session, ORDER_INVALIDATED_RESOURCES, () => {
        toast.success('Order deleted')
      })
    },
  })
}
