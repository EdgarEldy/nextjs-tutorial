import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import RegisterPage from './RegisterPage'
import { useRegisterMutation } from '@/features/auth/api/useAuthMutations'
import { mockRouter } from '@/test/setup'

vi.mock('@/features/auth/api/useAuthMutations', () => ({
  useRegisterMutation: vi.fn(),
}))

describe('RegisterPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('validates mismatched passwords', async () => {
    vi.mocked(useRegisterMutation).mockReturnValue({ isPending: false, mutate: vi.fn() } as never)
    render(<RegisterPage />)

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Admin1234#' } })
    fireEvent.change(screen.getByLabelText('Confirm Password'), { target: { value: 'Different1#' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('Passwords must match')).toBeInTheDocument()
  })

  it('navigates to activation after successful registration', async () => {
    vi.mocked(useRegisterMutation).mockReturnValue({
      isPending: false,
      mutate: (_values: unknown, options?: { onSuccess?: (data: unknown, variables: unknown, context: unknown) => void }) => options?.onSuccess?.({
        id: 1,
        first_name: 'Admin',
        last_name: 'User',
        username: 'admin',
        email: 'admin@example.com',
        enabled: false,
        account_locked: false,
        roles: [],
      }, {} as never, undefined),
    } as never)

    render(<RegisterPage />)
    for (const [label, value] of [
      ['First Name', 'Admin'],
      ['Last Name', 'User'],
      ['Username', 'admin'],
      ['Email', 'admin@example.com'],
      ['Password', 'Admin1234#'],
      ['Confirm Password', 'Admin1234#'],
    ] as const) fireEvent.change(screen.getByLabelText(label), { target: { value } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    })

    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith('/activate-account?email=admin%40example.com')
    })
  })
})
