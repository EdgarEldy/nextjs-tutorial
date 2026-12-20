import type { RoleResponse } from '@/types/api'

/**
 * Complete user payload returned by users and profile endpoints.
 * WHY this feature owns the RBAC-facing user shape while keeping contract field names exact.
 * @returns The exported user response shape
 */
export interface UserResponse {
  id: number
  first_name: string
  last_name: string
  username: string
  email: string
  enabled: boolean
  account_locked: boolean
  roles: RoleResponse[]
}

/** Profile fields editable by an administrator. */
export interface UpdateProfileRequest {
  username?: string
  email?: string
}

/** One role PATCH payload containing only the add/remove differences. */
export interface UpdateUserRolesRequest {
  add?: number[]
  remove?: number[]
}
