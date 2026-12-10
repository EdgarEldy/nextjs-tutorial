import { QueryClient } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/auth.store'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
} from './session-mutation'

function makeToken(jti: string): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')
  const payload = {
    sub: 'admin',
    roles: ['ADMIN'],
    permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600,
    jti,
  }
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`
}

beforeEach(() => {
  useAuthStore.getState().clearToken()
  localStorage.clear()
})

describe('session-scoped mutation success', () => {
  it('invalidates only the captured jti and suppresses stale-session toast callbacks', () => {
    const firstToken = makeToken('session-a')
    expect(useAuthStore.getState().setToken(firstToken)).toBe(true)
    const snapshot = captureMutationSession()

    const replacementToken = makeToken('session-b')
    expect(useAuthStore.getState().setToken(replacementToken)).toBe(true)

    const queryClient = new QueryClient()
    queryClient.setQueryData(['users', 'session-a', { page: 0 }], 'stale')
    queryClient.setQueryData(['users', 'session-b', { page: 0 }], 'replacement')
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const onSuccess = vi.fn()

    expect(
      runSessionGuardedSuccess(queryClient, snapshot, ['users'], onSuccess),
    ).toBe(false)
    expect(onSuccess).not.toHaveBeenCalled()
    expect(invalidate).not.toHaveBeenCalled()
  })

  it('invalidates the matching jti and runs feedback for the active session', () => {
    const token = makeToken('session-active')
    expect(useAuthStore.getState().setToken(token)).toBe(true)
    const snapshot = captureMutationSession()
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    const onSuccess = vi.fn()

    expect(
      runSessionGuardedSuccess(
        queryClient,
        snapshot,
        ['users', 'roles'],
        onSuccess,
      ),
    ).toBe(true)
    expect(onSuccess).toHaveBeenCalledOnce()
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['users', 'session-active'],
    })
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['roles', 'session-active'],
    })
  })
})
