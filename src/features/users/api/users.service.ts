import type { AxiosResponse } from 'axios'
import { api } from '@/lib/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type {
  UpdateProfileRequest,
  UpdateUserRolesRequest,
  UserResponse,
} from '@/features/users/types'

/** List parameter shape for the paginated users endpoint. */
export interface GetUsersParams {
  page: number
  size: number
  sort?: string
}

/** Fetch a paginated user list through the authenticated admin endpoint.
 * @param params Zero-based page, size and optional sort
 * @returns Paginated user response
 */
export async function getUsers(
  params: GetUsersParams,
  signal?: AbortSignal,
): Promise<PageResponse<UserResponse>> {
  const response: AxiosResponse<ApiResponse<PageResponse<UserResponse>>> =
    await api.get('/users', { params, signal })
  return response.data.data
}

/** Fetch one user and its roles.
 * @param id User identifier
 * @returns User response
 */
export async function getUser(id: number, signal?: AbortSignal): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> =
    await api.get(`/users/${id}`, { signal })
  return response.data.data
}

/** Update a user profile.
 * @param id User identifier
 * @param request Optional username and email fields
 * @returns Updated user
 */
export async function updateUserProfile(id: number, request: UpdateProfileRequest): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> =
    await api.put(`/users/${id}`, request)
  return response.data.data
}

/** Delete a user.
 * @param id User identifier
 * @returns Promise that resolves after deletion
 */
export async function deleteUser(id: number): Promise<void> {
  await api.delete(`/users/${id}`)
}

/** Lock a user account.
 * @param id User identifier
 * @returns Locked user response
 */
export async function lockUser(id: number): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> =
    await api.patch(`/users/${id}/lock`)
  return response.data.data
}

/** Unlock a user account.
 * @param id User identifier
 * @returns Unlocked user response
 */
export async function unlockUser(id: number): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> =
    await api.patch(`/users/${id}/unlock`)
  return response.data.data
}

/** Update assigned roles with a one-PATCH add/remove diff.
 * @param id User identifier
 * @param request Differences to add and remove
 * @returns Updated user
 */
export async function updateUserRoles(
  id: number,
  request: UpdateUserRolesRequest,
): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> =
    await api.patch(`/users/${id}/roles`, request)
  return response.data.data
}
