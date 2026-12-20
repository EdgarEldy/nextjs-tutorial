import type { AxiosResponse } from 'axios'
import { api } from '@/lib/axios'
import type { ApiResponse } from '@/types/api'
import type {
  CartItemRequest,
  CartItemUpdateRequest,
  CartResponse,
} from '@/features/orders/types'

/** Fetch the current user's cart through the authenticated client.
 * `GET /api/v1/cart` requires authentication; there is no public cart.
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns The current cart
 */
export async function getCart(signal?: AbortSignal): Promise<CartResponse> {
  const response: AxiosResponse<ApiResponse<CartResponse>> =
    await api.get('/cart', { signal })
  return response.data.data
}

/** Add a product to the cart through the authenticated client.
 * @param request Product and quantity to add
 * @returns The updated cart
 */
export async function addCartItem(request: CartItemRequest): Promise<CartResponse> {
  const response: AxiosResponse<ApiResponse<CartResponse>> =
    await api.post('/cart/items', request)
  return response.data.data
}

/** Change a cart item's quantity through the authenticated client.
 * @param itemId Cart item identifier
 * @param request New quantity
 * @returns The updated cart
 */
export async function updateCartItem(
  itemId: number,
  request: CartItemUpdateRequest,
): Promise<CartResponse> {
  const response: AxiosResponse<ApiResponse<CartResponse>> =
    await api.patch(`/cart/items/${itemId}`, request)
  return response.data.data
}

/** Remove one item from the cart through the authenticated client.
 * @param itemId Cart item identifier
 * @returns The updated cart
 */
export async function removeCartItem(itemId: number): Promise<CartResponse> {
  const response: AxiosResponse<ApiResponse<CartResponse>> =
    await api.delete(`/cart/items/${itemId}`)
  return response.data.data
}

/** Clear every item from the cart through the authenticated client.
 * @returns The updated (empty) cart
 */
export async function clearCart(): Promise<CartResponse> {
  const response: AxiosResponse<ApiResponse<CartResponse>> =
    await api.delete('/cart')
  return response.data.data
}
