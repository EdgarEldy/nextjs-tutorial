/** Contract-aligned permission creation payload. */
export interface PermissionRequest {
  resource: string
  action: string
}

/** Permission response returned by the RBAC endpoints. */
export interface PermissionResponse {
  id: number
  resource: string
  action: string
}
