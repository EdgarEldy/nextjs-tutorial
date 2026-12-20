import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CustomerFormDialog } from './CustomerFormDialog'
import { useAuthStore } from '@/stores/auth.store'

const server = setupServer()

beforeAll(() => server.listen())
afterEach(() => {
  server.resetHandlers()
  cleanup()
})
afterAll(() => server.close())

function apiResponse<T>(data: T) {
  return { success: true, message: 'OK', data, timestamp: '' }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'customer-form-test',
  }
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode(payload)}.sig`
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().clearToken()
  useAuthStore.getState().setToken(makeToken())
})

function renderDialog(customer: Parameters<typeof CustomerFormDialog>[0]['customer'] = null) {
  const onClose = vi.fn()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <CustomerFormDialog open customer={customer} onClose={onClose} />
    </QueryClientProvider>,
  )
  return { onClose }
}

describe('CustomerFormDialog', () => {
  it('blocks submission and shows validation messages for an empty form', async () => {
    const { onClose } = renderDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('First name is required')).toBeInTheDocument()
    expect(screen.getByText('Last name is required')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid telephone number')).toBeInTheDocument()
    expect(screen.getByText('Email is required')).toBeInTheDocument()
    expect(screen.getByText('Address is required')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('rejects a telephone that does not match the backend pattern', async () => {
    renderDialog()

    await userEvent.type(screen.getByLabelText('Telephone'), 'abc')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Enter a valid telephone number')).toBeInTheDocument()
  })

  it('accepts a telephone with an optional plus sign, parentheses, hyphens and spaces', async () => {
    server.use(http.post('*/api/v1/customers', async ({ request }) => {
      await expect(request.json()).resolves.toMatchObject({ telephone: '+1 (234) 567-8900' })
      return HttpResponse.json(apiResponse({
        id: 1, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 (234) 567-8900',
        email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0,
      }))
    }))

    const { onClose } = renderDialog()
    await userEvent.type(screen.getByLabelText('First name'), 'Ada')
    await userEvent.type(screen.getByLabelText('Last name'), 'Lovelace')
    await userEvent.type(screen.getByLabelText('Telephone'), '+1 (234) 567-8900')
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Address'), '1 Analytical Engine Way')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('keeps the dialog open, flags the email field and preserves entered data on a 422 duplicate email', async () => {
    server.use(http.post('*/api/v1/customers', () => HttpResponse.json(
      { success: false, message: 'Email is already in use', data: null, timestamp: '' },
      { status: 422 },
    )))

    const { onClose } = renderDialog()
    // Capture the input elements before submitting: once the 422 field error
    // renders, the Email <label>'s accessible text becomes "Email" + the
    // error message, so getByLabelText('Email') would no longer match it.
    // The inputs themselves are never unmounted, so these references stay
    // valid for the post-submit assertions below.
    const firstNameInput = screen.getByLabelText('First name')
    const lastNameInput = screen.getByLabelText('Last name')
    const telephoneInput = screen.getByLabelText('Telephone')
    const emailInput = screen.getByLabelText('Email')
    const addressInput = screen.getByLabelText('Address')

    await userEvent.type(firstNameInput, 'Ada')
    await userEvent.type(lastNameInput, 'Lovelace')
    await userEvent.type(telephoneInput, '+1 234 567 890')
    await userEvent.type(emailInput, 'ada@example.com')
    await userEvent.type(addressInput, '1 Analytical Engine Way')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email is already in use')
    // The field-level error (next to the Email input) is a second, separate
    // occurrence of the same message -- getAllByText tolerates both.
    expect(screen.getAllByText('Email is already in use').length).toBeGreaterThanOrEqual(2)
    expect(onClose).not.toHaveBeenCalled()

    // Every entered value survives the rejection -- the form is never reset.
    expect(firstNameInput).toHaveValue('Ada')
    expect(lastNameInput).toHaveValue('Lovelace')
    expect(telephoneInput).toHaveValue('+1 234 567 890')
    expect(emailInput).toHaveValue('ada@example.com')
    expect(addressInput).toHaveValue('1 Analytical Engine Way')
  })

  it('maps a 400 fieldErrors response onto the matching telephone and address fields', async () => {
    server.use(http.post('*/api/v1/customers', () => HttpResponse.json(
      {
        success: false,
        message: 'Validation failed',
        data: {
          fieldErrors: {
            telephone: 'Telephone is not reachable',
            address: 'Address is incomplete',
          },
        },
        timestamp: '',
      },
      { status: 400 },
    )))

    const { onClose } = renderDialog()
    await userEvent.type(screen.getByLabelText('First name'), 'Ada')
    await userEvent.type(screen.getByLabelText('Last name'), 'Lovelace')
    await userEvent.type(screen.getByLabelText('Telephone'), '+1 234 567 890')
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Address'), '1 Analytical Engine Way')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Telephone is not reachable')).toBeInTheDocument()
    expect(screen.getByText('Address is incomplete')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
