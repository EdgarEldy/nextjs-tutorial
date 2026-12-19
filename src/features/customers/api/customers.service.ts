import type { AxiosResponse } from 'axios'
import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  CustomerOrderResponse,
  CustomerRequest,
  CustomerResponse,
} from '@/features/customers/types'

/** Paginated, name-searchable customer list parameters. */
export interface GetCustomersParams {
  page: number
  size: number
  sort?: string
  search?: string
}

/** Paginated order-history list parameters for one customer. */
export interface GetCustomerOrdersParams {
  page: number
  size: number
  sort?: string
}

/**
 * Build the Axios query params for the customer list, omitting a blank
 * `search` filter.
 *
 * WHY a dedicated builder instead of passing `GetCustomersParams` straight to
 * Axios? A blank search string left over from a cleared input would still be
 * sent as `search=`, which asks the backend to match an empty name instead of
 * "no filter" -- the same reasoning `buildProductParams` documents in
 * `feature/products` for its name filter.
 *
 * @param params - Raw pagination and search state
 * @returns Axios-ready params object with an empty search removed
 */
export function buildCustomerParams(
  params: GetCustomersParams,
): Record<string, number | string> {
  const { page, size, sort, search } = params
  const trimmedSearch = search?.trim()

  return {
    page,
    size,
    ...(sort ? { sort } : {}),
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
  }
}

/** Fetch a paginated, name-searchable customer list through the
 * authenticated client. `GET /api/v1/customers` requires authentication;
 * unlike categories and products, nothing on this feature is public.
 * @param params Page, size, optional sort and optional name search
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Paginated customer response
 */
export async function getCustomers(
  params: GetCustomersParams,
  signal?: AbortSignal,
): Promise<PageResponse<CustomerResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<CustomerResponse>>> =
    await api.get('/customers', { params: buildCustomerParams(params), signal })
  return response.data.data
}

/** Fetch one customer, including rolled-up `products` and `total`.
 * @param id Customer identifier
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Customer detail
 */
export async function getCustomer(
  id: number,
  signal?: AbortSignal,
): Promise<CustomerResponse> {
  const response: AxiosResponse<ApiResponse<CustomerResponse>> =
    await api.get(`/customers/${id}`, { signal })
  return response.data.data
}

/** Fetch a customer's paginated order history.
 * @param id Customer identifier
 * @param params Page, size and optional sort
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Paginated order history
 */
export async function getCustomerOrders(
  id: number,
  params: GetCustomerOrdersParams,
  signal?: AbortSignal,
): Promise<PageResponse<CustomerOrderResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<CustomerOrderResponse>>> =
    await api.get(`/customers/${id}/orders`, { params, signal })
  return response.data.data
}

/** Create a customer through the authenticated client (ADMIN only).
 * The backend replies with a 422 (mapped to `AppError.kind === 'BUSINESS_RULE'`)
 * when `email` is already used by another customer.
 * @param request Customer payload
 * @returns Created customer
 */
export async function createCustomer(request: CustomerRequest): Promise<CustomerResponse> {
  const response: AxiosResponse<ApiResponse<CustomerResponse>> =
    await api.post('/customers', request)
  return response.data.data
}

/** Update a customer through the authenticated client (ADMIN only).
 * @param id Customer identifier
 * @param request Customer payload
 * @returns Updated customer
 */
export async function updateCustomer(
  id: number,
  request: CustomerRequest,
): Promise<CustomerResponse> {
  const response: AxiosResponse<ApiResponse<CustomerResponse>> =
    await api.put(`/customers/${id}`, request)
  return response.data.data
}

/** Delete a customer through the authenticated client (ADMIN only).
 * @param id Customer identifier
 * @returns Promise that resolves after deletion
 */
export async function deleteCustomer(id: number): Promise<void> {
  await api.delete(`/customers/${id}`)
}
