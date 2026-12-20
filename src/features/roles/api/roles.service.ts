import type { AxiosResponse } from 'axios'
import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  RoleRequest,
  RoleResponse,
  UpdateRolePermissionsRequest,
} from '@/features/roles/types'

/** Paginated role list parameters. */
export interface GetRolesParams {
  page: number
  size: number
  sort?: string
}

/** Fetch a paginated role list.
 * @param params Page, size and optional sort
 * @returns Paginated role response
 */
export async function getRoles(
  params: GetRolesParams,
  signal?: AbortSignal,
): Promise<PageResponse<RoleResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<RoleResponse>>> =
    await api.get('/roles', { params, signal })
  return response.data.data
}

/** Create a role.
 * @param request Role name
 * @returns Created role
 */
export async function createRole(request: RoleRequest): Promise<RoleResponse> {
  const response: AxiosResponse<ApiResponse<RoleResponse>> =
    await api.post('/roles', request)
  return response.data.data
}

/** Update a role name.
 * @param id Role identifier
 * @param request Role name
 * @returns Updated role
 */
export async function updateRole(id: number, request: RoleRequest): Promise<RoleResponse> {
  const response: AxiosResponse<ApiResponse<RoleResponse>> =
    await api.put(`/roles/${id}`, request)
  return response.data.data
}

/** Delete a role.
 * @param id Role identifier
 * @returns Promise that resolves after deletion
 */
export async function deleteRole(id: number): Promise<void> {
  await api.delete(`/roles/${id}`)
}

/** Update assigned permissions with one PATCH add/remove diff.
 * @param roleId Role identifier
 * @param request Differences to add and remove
 * @returns Updated role
 */
export async function updateRolePermissions(
  roleId: number,
  request: UpdateRolePermissionsRequest,
): Promise<RoleResponse> {
  const response: AxiosResponse<ApiResponse<RoleResponse>> =
    await api.patch(`/roles/${roleId}/permissions`, request)
  return response.data.data
}
