'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from '@/features/orders/api/cart.service'
import type {
  CartItemRequest,
  CartItemUpdateRequest,
  CartResponse,
} from '@/features/orders/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'
import { useAuthStore } from '@/stores/auth.store'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/** Resource prefix invalidated after every cart mutation. The order list is
 * never invalidated from here: the cart and an order stay separate
 * resources until `useCheckoutOrderMutation` converts one into the other.
 */
const INVALIDATED_RESOURCES = ['cart']

/** Fetch the current user's cart.
 * @returns TanStack cart query
 */
export function useCart() {
  const jti = useAuthStore((state) => state.claims?.jti)
  return useQuery({
    queryKey: ['cart', jti ?? 'anonymous'],
    queryFn: ({ signal }) => getCart(signal),
  })
}

/** Add a product to the cart and invalidate only the matching session cache.
 * @returns TanStack cart-item creation mutation
 */
export function useAddCartItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CartItemRequest) => {
      const session = captureMutationSession()
      return addCartItem(request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CartResponse>) => {
      runSessionGuardedSuccess(queryClient, session, INVALIDATED_RESOURCES, () => {
        toast.success('Item added to cart')
      })
    },
  })
}

/** Change a cart item's quantity and invalidate only the matching session
 * cache.
 * @returns TanStack cart-item update mutation
 */
export function useUpdateCartItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ itemId, request }: { itemId: number; request: CartItemUpdateRequest }) => {
      const session = captureMutationSession()
      return updateCartItem(itemId, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CartResponse>) => {
      runSessionGuardedSuccess(queryClient, session, INVALIDATED_RESOURCES, () => {
        toast.success('Cart updated')
      })
    },
  })
}

/** Remove one item from the cart and invalidate only the matching session
 * cache.
 * @returns TanStack cart-item removal mutation
 */
export function useRemoveCartItemMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (itemId: number) => {
      const session = captureMutationSession()
      return removeCartItem(itemId).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CartResponse>) => {
      runSessionGuardedSuccess(queryClient, session, INVALIDATED_RESOURCES, () => {
        toast.success('Item removed from cart')
      })
    },
  })
}

/** Clear every item from the cart and invalidate only the matching session
 * cache.
 * @returns TanStack cart-clearing mutation
 */
export function useClearCartMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => {
      const session = captureMutationSession()
      return clearCart().then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CartResponse>) => {
      runSessionGuardedSuccess(queryClient, session, INVALIDATED_RESOURCES, () => {
        toast.success('Cart cleared')
      })
    },
  })
}
