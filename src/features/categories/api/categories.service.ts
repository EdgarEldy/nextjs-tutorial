import type { AxiosResponse } from 'axios'
import { api, publicApi } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { CategoryRequest, CategoryResponse } from '@/features/categories/types'

/** Paginated category list parameters. */
export interface GetCategoriesParams {
  page: number
  size: number
  sort?: string
}

/** Fetch a paginated category list through the public client.
 * `GET /api/v1/categories` requires no authentication, and `products` is
 * always empty in this response -- only the detail endpoint fills it in.
 * @param params Page, size and optional sort
 * @returns Paginated category response
 */
export async function getCategories(
  params: GetCategoriesParams,
  signal?: AbortSignal,
): Promise<PageResponse<CategoryResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<CategoryResponse>>> =
    await publicApi.get('/categories', { params, signal })
  return response.data.data
}

/** Fetch one category with its products through the public client.
 * @param id Category identifier
 * @returns Category detail with `products` filled in
 */
export async function getCategory(
  id: number,
  signal?: AbortSignal,
): Promise<CategoryResponse> {
  const response: AxiosResponse<ApiResponse<CategoryResponse>> =
    await publicApi.get(`/categories/${id}`, { signal })
  return response.data.data
}

/** Create a category through the authenticated client (ADMIN only).
 * @param request Category name
 * @returns Created category
 */
export async function createCategory(request: CategoryRequest): Promise<CategoryResponse> {
  const response: AxiosResponse<ApiResponse<CategoryResponse>> =
    await api.post('/categories', request)
  return response.data.data
}

/** Update a category name through the authenticated client (ADMIN only).
 * @param id Category identifier
 * @param request Category name
 * @returns Updated category
 */
export async function updateCategory(
  id: number,
  request: CategoryRequest,
): Promise<CategoryResponse> {
  const response: AxiosResponse<ApiResponse<CategoryResponse>> =
    await api.put(`/categories/${id}`, request)
  return response.data.data
}

/** Delete a category through the authenticated client (ADMIN only).
 * Returns a 422 when the category still has products; the caller is
 * responsible for keeping the row visible and surfacing that message.
 * @param id Category identifier
 * @returns Promise that resolves after deletion
 */
export async function deleteCategory(id: number): Promise<void> {
  await api.delete(`/categories/${id}`)
}
