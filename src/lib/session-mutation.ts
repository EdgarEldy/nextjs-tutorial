'use client'

import type { QueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/stores/auth.store'

/** Immutable snapshot of the authentication session used by a mutation. */
export interface MutationSessionSnapshot {
  token: string | null
  jti: string | null
}

/**
 * Capture the active token and jti before a mutation starts.
 * @returns Snapshot used to reject stale mutation results
 */
export function captureMutationSession(): MutationSessionSnapshot {
  const state = useAuthStore.getState()
  return {
    token: state.token,
    jti: state.claims?.jti ?? null,
  }
}

/**
 * Return whether a mutation response still belongs to the active session.
 * @param snapshot Session captured before the mutation
 * @returns True only when both token and jti still match
 */
export function isMutationSessionActive(
  snapshot: MutationSessionSnapshot,
): boolean {
  const state = useAuthStore.getState()
  return (
    snapshot.token !== null
    && snapshot.jti !== null
    && state.token === snapshot.token
    && state.claims?.jti === snapshot.jti
  )
}

/**
 * Invalidate session-scoped TanStack query keys and run success feedback.
 * @param queryClient Active TanStack query client
 * @param snapshot Session captured before the mutation
 * @param resources Resource key prefixes to invalidate
 * @param onSuccess Success callback such as a toast
 * @returns True when the success callback ran
 */
export function runSessionGuardedSuccess(
  queryClient: QueryClient,
  snapshot: MutationSessionSnapshot,
  resources: readonly string[],
  onSuccess: () => void,
): boolean {
  if (!isMutationSessionActive(snapshot) || snapshot.jti === null) return false

  for (const resource of resources) {
    void queryClient.invalidateQueries({
      queryKey: [resource, snapshot.jti],
    })
  }
  onSuccess()
  return true
}
