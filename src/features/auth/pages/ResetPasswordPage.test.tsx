import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ResetPasswordPage from './ResetPasswordPage'
import { useResetPasswordMutation } from '@/features/auth/api/useAuthMutations'
import { mockSearchParams } from '@/test/setup'

vi.mock('@/features/auth/api/useAuthMutations', () => ({
  useResetPasswordMutation: vi.fn(),
}))

describe('ResetPasswordPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('rejects submission when the reset token is missing', () => {
    mockSearchParams.delete('token')
    vi.mocked(useResetPasswordMutation).mockReturnValue({ isPending: false, mutate: vi.fn() } as never)
    render(<ResetPasswordPage />)
    expect(screen.getByRole('button', { name: 'Reset password' })).toBeDisabled()
  })

  it('validates mismatched passwords', async () => {
    mockSearchParams.set('token', 'reset-token')
    vi.mocked(useResetPasswordMutation).mockReturnValue({ isPending: false, mutate: vi.fn() } as never)
    render(<ResetPasswordPage />)
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassword1#' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Different1#' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(await screen.findByText('Passwords must match')).toBeInTheDocument()
  })
})
