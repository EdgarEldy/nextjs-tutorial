import type { AxiosResponse } from 'axios'
import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  OrderRequest,
  OrderResponse,
  OrderStatusUpdateRequest,
} from '@/features/orders/types'

/** Paginated order list parameters. The flat order list has no documented
 * filter query params (unlike products' category/name/price filters) -- see
 * the README's feature/orders task list, which scopes customer and product
 * filtering to the client-side, to the orders already loaded on the current
 * page. */
export interface GetOrdersParams {
  page: number
  size: number
  sort?: string
}

/** Fetch the flat, paginated order list through the authenticated client.
 * `GET /api/v1/orders` requires authentication.
 * @param params Page, size and optional sort
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Paginated order response
 */
export async function getOrders(
  params: GetOrdersParams,
  signal?: AbortSignal,
): Promise<PageResponse<OrderResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<OrderResponse>>> =
    await api.get('/orders', { params, signal })
  return response.data.data
}

/** Fetch one order, including its embedded customer, product and items.
 * @param id Order identifier
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Order detail
 */
export async function getOrder(
  id: number,
  signal?: AbortSignal,
): Promise<OrderResponse> {
  const response: AxiosResponse<ApiResponse<OrderResponse>> =
    await api.get(`/orders/${id}`, { signal })
  return response.data.data
}

/** Check out the current cart, creating an order from it.
 * `POST /api/v1/orders` takes no request body: the backend reads the
 * caller's existing cart (added to via `cart.service.ts`) and converts it
 * into an order. Calling this with an empty cart is a backend-validated
 * error, not something this client pre-checks beyond disabling the
 * checkout action while the cart is empty.
 * @returns The newly created order, including the server-computed `total_amount`
 */
export async function checkoutOrder(): Promise<OrderResponse> {
  const response: AxiosResponse<ApiResponse<OrderResponse>> =
    await api.post('/orders')
  return response.data.data
}

/** Directly replace an order's customer, product and quantity through the
 * authenticated client (ADMIN only). This bypasses the cart entirely --
 * unlike checkout, it is a single PUT with the full desired state.
 * @param id Order identifier
 * @param request Desired customer, product and quantity
 * @returns The updated order
 */
export async function updateOrder(
  id: number,
  request: OrderRequest,
): Promise<OrderResponse> {
  const response: AxiosResponse<ApiResponse<OrderResponse>> =
    await api.put(`/orders/${id}`, request)
  return response.data.data
}

/** Update an order's status through the authenticated client (ADMIN only).
 * @param id Order identifier
 * @param request Desired status
 * @returns The updated order
 */
export async function updateOrderStatus(
  id: number,
  request: OrderStatusUpdateRequest,
): Promise<OrderResponse> {
  const response: AxiosResponse<ApiResponse<OrderResponse>> =
    await api.patch(`/orders/${id}/status`, request)
  return response.data.data
}

/** Delete an order through the authenticated client (ADMIN only).
 * @param id Order identifier
 * @returns Promise that resolves after deletion
 */
export async function deleteOrder(id: number): Promise<void> {
  await api.delete(`/orders/${id}`)
}
