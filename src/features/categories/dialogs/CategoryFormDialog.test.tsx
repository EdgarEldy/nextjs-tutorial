import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CategoryFormDialog } from './CategoryFormDialog'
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
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'category-form-test',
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

function renderDialog(category: Parameters<typeof CategoryFormDialog>[0]['category'] = null) {
  const onClose = vi.fn()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <CategoryFormDialog open category={category} onClose={onClose} />
    </QueryClientProvider>,
  )
  return { onClose }
}

describe('CategoryFormDialog', () => {
  it('blocks submission and shows a validation message for a blank name', async () => {
    const { onClose } = renderDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Category name is required')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('creates a category and closes the dialog on success', async () => {
    server.use(http.post('*/api/v1/categories', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({ category_name: 'Outdoor' })
      return HttpResponse.json(apiResponse({
        id: 5, category_name: 'Outdoor', created_at: '', updated_at: '', products: [],
      }))
    }))

    const { onClose } = renderDialog()
    await userEvent.type(screen.getByLabelText('Category name'), 'Outdoor')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('pre-fills the name and shows an inline error when updating fails', async () => {
    server.use(http.put('*/api/v1/categories/5', () => HttpResponse.json(
      { success: false, message: 'Category name already exists', data: null, timestamp: '' },
      { status: 422 },
    )))

    const { onClose } = renderDialog({
      id: 5, category_name: 'Outdoor', created_at: '', updated_at: '', products: [],
    })

    expect(screen.getByLabelText('Category name')).toHaveValue('Outdoor')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Category name already exists')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('maps a 400 category_name field error from the backend onto the field', async () => {
    server.use(http.post('*/api/v1/categories', () => HttpResponse.json(
      {
        success: false,
        message: 'Validation failed',
        data: { fieldErrors: { category_name: 'must not be blank' } },
        timestamp: '',
      },
      { status: 400 },
    )))

    const { onClose } = renderDialog()
    await userEvent.type(screen.getByLabelText('Category name'), 'x')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed')
    expect(await screen.findByText('must not be blank')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('disables the form and shows a saving state while the mutation is pending', async () => {
    let resolveRequest: (() => void) | undefined
    server.use(http.post('*/api/v1/categories', async () => {
      await new Promise<void>((resolve) => { resolveRequest = resolve })
      return HttpResponse.json(apiResponse({
        id: 6, category_name: 'Outdoor', created_at: '', updated_at: '', products: [],
      }))
    }))

    renderDialog()
    await userEvent.type(screen.getByLabelText('Category name'), 'Outdoor')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('button', { name: 'Saving...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()

    resolveRequest?.()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Saving...' })).not.toBeInTheDocument())
  })
})
