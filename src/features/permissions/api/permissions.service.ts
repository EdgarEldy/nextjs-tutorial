import type { AxiosResponse } from 'axios'
import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { PermissionRequest, PermissionResponse } from '@/features/permissions/types'

/** Paginated permission list parameters. */
export interface GetPermissionsParams {
  page: number
  size: number
  sort?: string
}

/** Fetch a paginated permission list.
 * @param params Page, size and optional sort
 * @returns Paginated permission response
 */
export async function getPermissions(
  params: GetPermissionsParams,
  signal?: AbortSignal,
): Promise<PageResponse<PermissionResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<PermissionResponse>>> =
    await api.get('/permissions', { params, signal })
  return response.data.data
}

/** Create a permission.
 * @param request Resource and action fields
 * @returns Created permission
 */
export async function createPermission(
  request: PermissionRequest,
): Promise<PermissionResponse> {
  const response: AxiosResponse<ApiResponse<PermissionResponse>> =
    await api.post('/permissions', request)
  return response.data.data
}

/** Delete a permission.
 * @param id Permission identifier
 * @returns Promise that resolves after deletion
 */
export async function deletePermission(id: number): Promise<void> {
  await api.delete(`/permissions/${id}`)
}
