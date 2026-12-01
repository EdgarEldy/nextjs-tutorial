import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ActivateAccountPage from './ActivateAccountPage'
import { useActivateMutation } from '@/features/auth/api/useAuthMutations'

vi.mock('@/features/auth/api/useAuthMutations', () => ({
  useActivateMutation: vi.fn(),
}))

describe('ActivateAccountPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('validates the activation code format', async () => {
    vi.mocked(useActivateMutation).mockReturnValue({ isPending: false, mutate: vi.fn() } as never)
    render(<ActivateAccountPage />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@example.com' } })
    fireEvent.change(screen.getByLabelText('Activation code'), { target: { value: '12x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Activate account' }))
    expect(await screen.findByText('Activation code must be exactly 6 digits')).toBeInTheDocument()
  })

  it('shows invalid or expired activation feedback inline', async () => {
    vi.mocked(useActivateMutation).mockReturnValue({
      isPending: false,
      mutate: (_values: unknown, options?: { onError?: (error: unknown, variables: unknown, context: unknown) => void }) => options?.onError?.({
        status: 400,
        kind: 'VALIDATION',
        message: 'Invalid or expired activation code',
      }, {} as never, undefined),
    } as never)
    render(<ActivateAccountPage />)
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'admin@example.com' } })
    fireEvent.change(screen.getByLabelText('Activation code'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Activate account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid or expired activation code')
  })
})
