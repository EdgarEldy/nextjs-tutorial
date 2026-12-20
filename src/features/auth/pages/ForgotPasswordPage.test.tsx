import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ForgotPasswordPage from './ForgotPasswordPage'
import { useForgotPasswordMutation } from '@/features/auth/api/useAuthMutations'

vi.mock('@/features/auth/api/useAuthMutations', () => ({
  useForgotPasswordMutation: vi.fn(),
}))

describe('ForgotPasswordPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows neutral confirmation after settlement', async () => {
    vi.mocked(useForgotPasswordMutation).mockReturnValue({
      isPending: false,
      mutate: (_values: unknown, options?: { onSettled?: (data: unknown, error: unknown, variables: unknown, context: unknown) => void }) => options?.onSettled?.(undefined, undefined, {} as never, undefined),
    } as never)
    render(<ForgotPasswordPage />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'unknown@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('If an account matches that email')
  })
})
