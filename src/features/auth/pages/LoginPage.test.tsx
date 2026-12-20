import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import LoginPage from './LoginPage'
import { useLoginMutation } from '@/features/auth/api/useAuthMutations'
import { mockRouter } from '@/test/setup'
import { useAuthStore } from '@/stores/auth.store'

vi.mock('@/features/auth/api/useAuthMutations', () => ({
  useLoginMutation: vi.fn(),
}))

describe('LoginPage', () => {
  beforeEach(() => {
    useAuthStore.getState().clearToken()
    vi.clearAllMocks()
  })

  it('shows login 401 feedback inline', async () => {
    vi.mocked(useLoginMutation).mockReturnValue({
      isPending: false,
      mutate: (_values: unknown, options?: { onError?: (error: unknown, variables: unknown, context: unknown) => void }) => options?.onError?.({
        status: 401,
        kind: 'UNAUTHENTICATED',
        message: 'Invalid credentials',
      }, {} as never, undefined),
    } as never)

    render(<LoginPage />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Admin1234#' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials')
    expect(mockRouter.replace).not.toHaveBeenCalled()
  })

  it('redirects to a safe return URL after login', async () => {
    vi.mocked(useLoginMutation).mockReturnValue({
      isPending: false,
      mutate: (_values: unknown, options?: { onSuccess?: (data: unknown, variables: unknown, context: unknown) => void }) => options?.onSuccess?.({} as never, {} as never, undefined),
    } as never)

    render(<LoginPage />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@example.com' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Admin1234#' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'))
  })
})
