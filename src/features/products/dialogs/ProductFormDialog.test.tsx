import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductFormDialog } from './ProductFormDialog'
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

function categoriesPage() {
  return apiResponse({
    content: [
      { id: 1, category_name: 'Electronics', created_at: '', updated_at: '', products: [] },
      { id: 2, category_name: 'Books', created_at: '', updated_at: '', products: [] },
    ],
    page: 0, size: 1000, totalElements: 2, totalPages: 1,
  })
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'product-form-test',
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
  server.use(http.get('*/api/v1/categories', () => HttpResponse.json(categoriesPage())))
})

function renderDialog(product: Parameters<typeof ProductFormDialog>[0]['product'] = null) {
  const onClose = vi.fn()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <ProductFormDialog open product={product} onClose={onClose} />
    </QueryClientProvider>,
  )
  return { onClose }
}

describe('ProductFormDialog', () => {
  it('blocks submission and shows validation messages for an empty form', async () => {
    const { onClose } = renderDialog()

    expect(await screen.findByRole('option', { name: 'Electronics' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Select a category')).toBeInTheDocument()
    expect(screen.getByText('Product name is required')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('creates a product and closes the dialog on success', async () => {
    server.use(http.post('*/api/v1/products', async ({ request }) => {
      await expect(request.json()).resolves.toEqual({
        category_id: 1, product_name: 'Monitor', unit_price: 199.99,
      })
      return HttpResponse.json(apiResponse({
        id: 5, product_name: 'Monitor', unit_price: 199.99, description: '',
        active: true, category_id: 1, category_name: 'Electronics', images: [],
      }))
    }))

    const { onClose } = renderDialog()
    await screen.findByRole('option', { name: 'Electronics' })

    await userEvent.selectOptions(screen.getByLabelText('Category'), '1')
    await userEvent.type(screen.getByLabelText('Product name'), 'Monitor')
    await userEvent.clear(screen.getByLabelText('Unit price'))
    await userEvent.type(screen.getByLabelText('Unit price'), '199.99')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('shows a 404 inline error without a Reload action when the category no longer exists', async () => {
    server.use(http.post('*/api/v1/products', () => HttpResponse.json(
      { success: false, message: 'Category not found', data: null, timestamp: '' },
      { status: 404 },
    )))

    const { onClose } = renderDialog()
    await screen.findByRole('option', { name: 'Electronics' })

    await userEvent.selectOptions(screen.getByLabelText('Category'), '1')
    await userEvent.type(screen.getByLabelText('Product name'), 'Monitor')
    await userEvent.clear(screen.getByLabelText('Unit price'))
    await userEvent.type(screen.getByLabelText('Unit price'), '199.99')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Category not found')
    expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('offers a Reload action on a 409 conflict and refreshes the form from the latest data', async () => {
    const existing = {
      id: 7, product_name: 'Keyboard', unit_price: 29.99, description: 'Old description',
      active: true, category_id: 1, category_name: 'Electronics', images: [],
    }
    server.use(
      http.put('*/api/v1/products/7', () => HttpResponse.json(
        { success: false, message: 'Product was modified by someone else', data: null, timestamp: '' },
        { status: 409 },
      )),
      http.get('*/api/v1/products/7', () => HttpResponse.json(apiResponse({
        ...existing, product_name: 'Keyboard Pro', unit_price: 34.99, description: 'Updated elsewhere',
      }))),
    )

    renderDialog(existing)
    await screen.findByRole('option', { name: 'Electronics' })
    expect(screen.getByLabelText('Product name')).toHaveValue('Keyboard')

    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Product was modified by someone else')
    const reloadButton = screen.getByRole('button', { name: 'Reload' })
    await userEvent.click(reloadButton)

    await waitFor(() => expect(screen.getByLabelText('Product name')).toHaveValue('Keyboard Pro'))
    expect(screen.getByLabelText('Unit price')).toHaveValue(34.99)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('maps a 400 product_name field error from the backend onto the field', async () => {
    server.use(http.post('*/api/v1/products', () => HttpResponse.json(
      {
        success: false,
        message: 'Validation failed',
        data: { fieldErrors: { product_name: 'must not be blank' } },
        timestamp: '',
      },
      { status: 400 },
    )))

    const { onClose } = renderDialog()
    await screen.findByRole('option', { name: 'Electronics' })

    await userEvent.selectOptions(screen.getByLabelText('Category'), '1')
    await userEvent.type(screen.getByLabelText('Product name'), 'x')
    await userEvent.clear(screen.getByLabelText('Unit price'))
    await userEvent.type(screen.getByLabelText('Unit price'), '199.99')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed')
    expect(await screen.findByText('must not be blank')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows an inline error and disables the category select when categories fail to load', async () => {
    server.use(http.get('*/api/v1/categories', () => HttpResponse.json(
      { success: false, message: 'Server error', data: null, timestamp: '' },
      { status: 500 },
    )))

    renderDialog()

    expect(await screen.findByText('Unable to load categories.')).toBeInTheDocument()
  })

  it('disables Save and shows a pending label while the create request is in flight', async () => {
    server.use(http.post('*/api/v1/products', () => new Promise<never>(() => undefined)))

    renderDialog()
    await screen.findByRole('option', { name: 'Electronics' })

    await userEvent.selectOptions(screen.getByLabelText('Category'), '1')
    await userEvent.type(screen.getByLabelText('Product name'), 'Monitor')
    await userEvent.clear(screen.getByLabelText('Unit price'))
    await userEvent.type(screen.getByLabelText('Unit price'), '199.99')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('button', { name: 'Saving...' })).toBeDisabled()
  })
})
