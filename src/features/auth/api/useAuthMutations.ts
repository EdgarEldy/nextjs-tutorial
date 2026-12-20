'use client'

import { useMutation } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth.store'
import {
  activateAccount,
  forgotPassword,
  getCurrentUser,
  login,
  logout,
  register,
  resetPassword,
  updateProfile,
} from '@/features/auth/api/auth.service'
import type {
  ActivateAccountRequest,
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateProfileRequest,
  UserResponse,
} from '@/features/auth/types'

/**
 * Provide login mutation state with session replacement isolation.
 * WHY login must also fetch me without allowing stale responses to overwrite a newer session.
 * @returns TanStack login mutation
 */
export function useLoginMutation() {
  return useMutation({
    mutationFn: (request: LoginRequest) => login(request),
    onSuccess: async (auth) => {
      const set = useAuthStore.getState().setToken
      if (!set(auth.access_token)) return
      const token = useAuthStore.getState().token
      if (!token) return
      const user = await getCurrentUser()
      if (useAuthStore.getState().token === token) {
        useAuthStore.getState().setCurrentUser(user)
      }
    },
  })
}

/** Create a registration mutation.
 * WHY registrations are public and return a disabled user profile.
 * @returns TanStack registration mutation
 */
export function useRegisterMutation() {
  return useMutation({ mutationFn: (request: RegisterRequest) => register(request) })
}

/** Create an activation mutation.
 * WHY activation errors stay available to the activation form.
 * @returns TanStack activation mutation
 */
export function useActivateMutation() {
  return useMutation({ mutationFn: (request: ActivateAccountRequest) => activateAccount(request) })
}

/** Create a forgot-password mutation.
 * WHY it deliberately exposes a neutral success state.
 * @returns TanStack forgot-password mutation
 */
export function useForgotPasswordMutation() {
  return useMutation({ mutationFn: (request: ForgotPasswordRequest) => forgotPassword(request) })
}

/** Create a reset-password mutation.
 * WHY the token is supplied separately from the password body.
 * @returns TanStack reset-password mutation
 */
export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: ({ token, request }: { token: string; request: ResetPasswordRequest }) =>
      resetPassword(token, request),
  })
}

/**
 * Update the current profile for an ADMIN session.
 * WHY late responses must not replace profile state after logout or token replacement.
 * @returns TanStack profile update mutation
 */
export function useUpdateProfileMutation() {
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: UpdateProfileRequest }) => {
      const token = useAuthStore.getState().token
      return updateProfile(id, request).then((user) => ({ user, token }))
    },
    onSuccess: ({ user, token }: { user: UserResponse; token: string | null }) => {
      if (useAuthStore.getState().token === token) {
        useAuthStore.getState().setCurrentUser(user)
      }
    },
  })
}

/**
 * Clear the local session immediately and start best-effort backend logout.
 * WHY server logout can be slow or fail without retaining local access.
 * @returns TanStack logout mutation
 */
export function useLogoutMutation() {
  return useMutation({
    mutationFn: async () => {
      const token = useAuthStore.getState().token
      useAuthStore.getState().clearToken(token ?? undefined)
      if (token) {
        await Promise.race([
          logout(token),
          new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
        ])
      }
    },
  })
}
