import type { AxiosResponse } from 'axios'
import { api, publicApi } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { ProductRequest, ProductResponse } from '@/features/products/types'

/** Paginated, filtered product list parameters.
 * Every filter is optional; see `buildProductParams` for how an unset or
 * empty filter is kept out of the actual Axios request.
 */
export interface GetProductsParams {
  page: number
  size: number
  sort?: string
  categoryId?: number
  productName?: string
  minPrice?: number
  maxPrice?: number
}

/**
 * Build the Axios query params for the product list, omitting every empty
 * or undefined filter.
 *
 * WHY a dedicated builder instead of passing `GetProductsParams` straight to
 * Axios? Axios serializes `undefined` values by skipping them already, but a
 * blank string filter (e.g. `productName: ''` left over from a cleared input)
 * would still be sent as `productName=`. Sending that changes the backend's
 * behaviour from "no name filter" to "match an empty name", which is not the
 * same query. Trimming and dropping blank strings here keeps the request
 * minimal and matches what the user actually asked for.
 *
 * @param params - Raw pagination and filter state
 * @returns Axios-ready params object with empty filters removed
 */
export function buildProductParams(
  params: GetProductsParams,
): Record<string, number | string> {
  const { page, size, sort, categoryId, productName, minPrice, maxPrice } = params
  const trimmedName = productName?.trim()

  return {
    page,
    size,
    ...(sort ? { sort } : {}),
    ...(categoryId !== undefined ? { categoryId } : {}),
    ...(trimmedName ? { productName: trimmedName } : {}),
    ...(minPrice !== undefined ? { minPrice } : {}),
    ...(maxPrice !== undefined ? { maxPrice } : {}),
  }
}

/** Fetch a paginated, filtered product list through the public client.
 * `GET /api/v1/products` requires no authentication.
 * @param params Page, size, optional sort and optional category/name/price filters
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Paginated product response
 */
export async function getProducts(
  params: GetProductsParams,
  signal?: AbortSignal,
): Promise<PageResponse<ProductResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<ProductResponse>>> =
    await publicApi.get('/products', { params: buildProductParams(params), signal })
  return response.data.data
}

/** Fetch one product through the public client.
 * @param id Product identifier
 * @param signal Optional abort signal forwarded by TanStack Query
 * @returns Product detail
 */
export async function getProduct(
  id: number,
  signal?: AbortSignal,
): Promise<ProductResponse> {
  const response: AxiosResponse<ApiResponse<ProductResponse>> =
    await publicApi.get(`/products/${id}`, { signal })
  return response.data.data
}

/** Create a product through the authenticated client (ADMIN only).
 * The backend replies with a 404 (mapped to `AppError.kind === 'NOT_FOUND'`)
 * when `category_id` does not reference an existing category.
 * @param request Product payload
 * @returns Created product
 */
export async function createProduct(request: ProductRequest): Promise<ProductResponse> {
  const response: AxiosResponse<ApiResponse<ProductResponse>> =
    await api.post('/products', request)
  return response.data.data
}

/** Update a product through the authenticated client (ADMIN only).
 * The backend replies with a 409 (mapped to `AppError.kind === 'CONFLICT'`)
 * when the product was changed elsewhere since it was loaded. Callers should
 * offer the user a reload of the latest data instead of resubmitting the
 * same stale payload.
 * @param id Product identifier
 * @param request Product payload
 * @returns Updated product
 */
export async function updateProduct(
  id: number,
  request: ProductRequest,
): Promise<ProductResponse> {
  const response: AxiosResponse<ApiResponse<ProductResponse>> =
    await api.put(`/products/${id}`, request)
  return response.data.data
}

/** Delete a product through the authenticated client (ADMIN only).
 * @param id Product identifier
 * @returns Promise that resolves after deletion
 */
export async function deleteProduct(id: number): Promise<void> {
  await api.delete(`/products/${id}`)
}
