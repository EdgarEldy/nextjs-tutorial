import type { PermissionResponse } from '@/types/api'

/** Contract-aligned role payload. */
export interface RoleRequest {
  role_name: string
}

/** Role response with its currently assigned permissions. */
export interface RoleResponse {
  id: number
  role_name: string
  permissions: PermissionResponse[]
}

/** One permission PATCH payload containing only the add/remove differences. */
export interface UpdateRolePermissionsRequest {
  add?: number[]
  remove?: number[]
}
