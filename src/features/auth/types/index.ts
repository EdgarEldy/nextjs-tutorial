import type { RoleResponse } from '@/types/api'

/**
 * Register request payload matching the auth API contract.
 * WHY this keeps registration fields contract aligned.
 * @returns The exported request shape for registration
 */
export interface RegisterRequest {
  first_name: string
  last_name: string
  username: string
  email: string
  password: string
  confirm_password: string
}

/**
 * Activation request payload matching the auth API contract.
 * WHY this captures the email and OTP as separate contract fields.
 * @returns The exported activation request shape
 */
export interface ActivateAccountRequest {
  email: string
  activation_code: string
}

/**
 * Login request payload matching the auth API contract.
 * WHY this keeps public login credentials explicitly typed.
 * @returns The exported login request shape
 */
export interface LoginRequest {
  email: string
  password: string
}

/**
 * Auth response payload returned after a successful login.
 * WHY callers need both access and refresh token fields.
 * @returns The exported authentication response shape
 */
export interface AuthResponse {
  access_token: string
  token_type: string
  refresh_token: string
  expires_in: number
}

/**
 * Forgot password request payload matching the auth API contract.
 * WHY this exposes only the public email field.
 * @returns The exported forgot-password request shape
 */
export interface ForgotPasswordRequest {
  email: string
}

/**
 * Reset password payload matching the auth API contract.
 * WHY both password fields must remain contract aligned.
 * @returns The exported reset-password request shape
 */
export interface ResetPasswordRequest {
  new_password: string
  confirm_password: string
}

/**
 * Authenticated profile payload returned by GET /auth/me.
 * WHY profile pages need the exact API role and account fields.
 * @returns The exported current-user response shape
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

/**
 * Admin-safe profile update payload matching the auth contract.
 * WHY editing is limited to optional username and email fields.
 * @returns The exported profile update request shape
 */
export interface UpdateProfileRequest {
  username?: string
  email?: string
}
