import type { AxiosResponse } from 'axios'
import { api, publicApi } from '@/lib/axios'
import type { ApiResponse } from '@/types/api'
import type {
  ActivateAccountRequest,
  AuthResponse,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateProfileRequest,
  UserResponse,
} from '@/features/auth/types'

/**
 * Register a disabled account through the public auth endpoint.
 * WHY publicApi prevents stale bearer headers from changing registration behavior.
 * @param request Registration fields required by the backend
 * @returns Registered user response
 */
export async function register(request: RegisterRequest): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> = await publicApi.post('/auth/register', request)
  return response.data.data
}

/**
 * Activate an account with an emailed OTP.
 * WHY activation remains public and uses only the contract fields.
 * @param request Email and six digit activation code
 * @returns Activated user response
 */
export async function activateAccount(request: ActivateAccountRequest): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> = await publicApi.post('/auth/activate-account', request)
  return response.data.data
}

/**
 * Authenticate with public credentials and return tokens.
 * WHY publicApi keeps login 401 responses inline without session clearing.
 * @param request Email and password credentials
 * @returns Access and refresh token response
 */
export async function login(request: LoginRequest): Promise<AuthResponse> {
  const response: AxiosResponse<ApiResponse<AuthResponse>> = await publicApi.post('/auth/login', request)
  return response.data.data
}

/**
 * Blacklist the current JWT on the backend.
 * WHY logout cleanup must be best effort after the bearer request starts.
 * @param token JWT to place in the Authorization header
 * @returns Promise that resolves after the backend call completes or rejects
 */
export async function logout(token: string): Promise<void> {
  await api.post('/auth/logout', undefined, {
    headers: { Authorization: `Bearer ${token}` },
  })
}

/**
 * Read the current profile for the authenticated session.
 * WHY profile data is fetched only through a protected endpoint.
 * @returns Current authenticated user
 */
export async function getCurrentUser(): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> = await api.get('/auth/me')
  return response.data.data
}

/**
 * Request a neutral password reset email.
 * WHY the public endpoint deliberately returns no account enumeration state.
 * @param request Email address to check by the backend
 * @returns Promise that resolves after the request completes
 */
export async function forgotPassword(request: ForgotPasswordRequest): Promise<void> {
  await publicApi.post('/auth/forgot-password', request)
}

/**
 * Reset a password using the token supplied as a query parameter.
 * WHY the reset secret belongs in the query rather than the JSON body.
 * @param token Reset token read from the URL
 * @param request New password and confirmation
 * @returns Promise that resolves after the backend accepts the reset
 */
export async function resetPassword(token: string, request: ResetPasswordRequest): Promise<void> {
  await publicApi.post('/auth/reset-password', request, { params: { token } })
}

/**
 * Update the authenticated profile as an administrator.
 * WHY the profile edit belongs to the users endpoint protected by ADMIN access.
 * @param id Authenticated user id
 * @param request Optional username and email changes
 * @returns Updated user response
 */
export async function updateProfile(id: number, request: UpdateProfileRequest): Promise<UserResponse> {
  const response: AxiosResponse<ApiResponse<UserResponse>> = await api.put(`/users/${id}`, request)
  return response.data.data
}
