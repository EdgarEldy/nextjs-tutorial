import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { OrderFormDialog } from './OrderFormDialog'
import type { OrderResponse } from '@/features/orders/types'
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

function customersPage() {
  return {
    content: [
      { id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890', email: 'ada@example.com', address: '1 Analytical Engine Way', products: [], total: 0 },
    ],
    page: 0, size: 1000, totalElements: 1, totalPages: 1,
  }
}

function productsPage() {
  return {
    content: [
      { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
    ],
    page: 0, size: 1000, totalElements: 1, totalPages: 1,
  }
}

function emptyCart() {
  return { id: 1, items: [], total: 0 }
}

function cartWithOneItem() {
  return {
    id: 1,
    items: [{ id: 1, product_id: 2, product_name: 'Widget', unit_price: 9.99, quantity: 1, subtotal: 9.99 }],
    total: 9.99,
  }
}

function order(overrides: Partial<OrderResponse> = {}): OrderResponse {
  return {
    id: 1,
    order_number: 'ORD-1',
    status: 'PENDING',
    customer: { id: 9, first_name: 'Ada', last_name: 'Lovelace', telephone: '+1 234 567 890', email: 'ada@example.com', address: '1 Analytical Engine Way' },
    product: { id: 2, product_name: 'Widget', unit_price: 9.99, description: '', active: true, category_id: 1, category_name: 'Gadgets', images: [] },
    quantity: 1,
    total_amount: 9.99,
    items: [{ id: 1, product_id: 2, product_name: 'Widget', unit_price: 9.99, quantity: 1, subtotal: 9.99 }],
    ...overrides,
  }
}

function makeToken(): string {
  const payload = {
    sub: 'admin', roles: ['ADMIN'], permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600, jti: 'order-form-test',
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
  server.use(
    http.get('*/api/v1/customers', () => HttpResponse.json(apiResponse(customersPage()))),
    http.get('*/api/v1/products', () => HttpResponse.json(apiResponse(productsPage()))),
  )
})

function renderDialog(order_: OrderResponse | null = null) {
  const onClose = vi.fn()
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <OrderFormDialog open order={order_} onClose={onClose} />
    </QueryClientProvider>,
  )
  return { onClose }
}

describe('OrderFormDialog create mode (cart-driven)', () => {
  it('adds an item to the cart and shows the estimated (not yet charged) total', async () => {
    // The cart query refetches after the add-item mutation invalidates it, so
    // the GET handler must reflect the same server-side state change instead
    // of always returning the empty cart.
    let cartState: ReturnType<typeof emptyCart> | ReturnType<typeof cartWithOneItem> = emptyCart()
    server.use(
      http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(cartState))),
      http.post('*/api/v1/cart/items', async ({ request }) => {
        await expect(request.json()).resolves.toEqual({ product_id: 2, quantity: 1 })
        cartState = cartWithOneItem()
        return HttpResponse.json(apiResponse(cartState))
      }),
    )

    renderDialog()

    await screen.findByText('The cart is empty. Add a product below.')
    await screen.findByRole('option', { name: 'Widget' })
    const productSelect = screen.getByRole('combobox', { name: 'Product' })
    await userEvent.selectOptions(productSelect, '2')
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

    const totalParagraph = (await screen.findByText(/Estimated total \(not yet charged\)/)).closest('p')
    expect(totalParagraph).toHaveTextContent('€9.99')
  })

  it('checks out with no request body and displays the server total_amount afterward', async () => {
    server.use(
      http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(cartWithOneItem()))),
      http.post('*/api/v1/orders', async ({ request }) => {
        expect(await request.text()).toBe('')
        return HttpResponse.json(apiResponse(order({ total_amount: 9.99 })))
      }),
    )

    renderDialog()

    const checkoutButton = await screen.findByRole('button', { name: 'Checkout' })
    await userEvent.click(checkoutButton)

    expect(await screen.findByText('Order placed')).toBeInTheDocument()
    expect(screen.getByText('Final total (server-authoritative)')).toBeInTheDocument()
    expect(screen.getByText('€9.99')).toBeInTheDocument()
  })

  it('removes a cart item', async () => {
    // Same reasoning as the add-item test above: the GET handler must track
    // the removal so the post-invalidation refetch reflects it.
    let cartState: ReturnType<typeof emptyCart> | ReturnType<typeof cartWithOneItem> = cartWithOneItem()
    server.use(
      http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(cartState))),
      http.delete('*/api/v1/cart/items/1', () => {
        cartState = emptyCart()
        return HttpResponse.json(apiResponse(cartState))
      }),
    )

    renderDialog()

    await screen.findByRole('button', { name: 'Remove Widget' })
    await userEvent.click(screen.getByRole('button', { name: 'Remove Widget' }))

    expect(await screen.findByText('The cart is empty. Add a product below.')).toBeInTheDocument()
  })

  it('rejects a non-positive-integer quantity when adding an item', async () => {
    server.use(http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(emptyCart()))))

    renderDialog()

    await screen.findByRole('option', { name: 'Widget' })
    const productSelect = screen.getByRole('combobox', { name: 'Product' })
    await userEvent.selectOptions(productSelect, '2')
    const quantityInput = screen.getByLabelText('Quantity')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '0')
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(await screen.findByText('Quantity must be a positive whole number')).toBeInTheDocument()
  })

  it('keeps an inline 422 business-rule error and the create flow open', async () => {
    server.use(
      http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(emptyCart()))),
      http.post('*/api/v1/cart/items', () => HttpResponse.json(
        { success: false, message: 'Product is unavailable', data: { title: 'Business rule', status: 422, detail: 'Product is unavailable', instance: '/api/v1/cart/items' }, timestamp: '' },
        { status: 422 },
      )),
    )

    renderDialog()

    await screen.findByRole('option', { name: 'Widget' })
    const productSelect = screen.getByRole('combobox', { name: 'Product' })
    await userEvent.selectOptions(productSelect, '2')
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(await screen.findByText('Product is unavailable')).toBeInTheDocument()
    expect(screen.getByText('Create order')).toBeInTheDocument()
  })

  it('maps a 400 fieldErrors entry onto the add-item quantity field', async () => {
    server.use(
      http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(emptyCart()))),
      http.post('*/api/v1/cart/items', () => HttpResponse.json(
        {
          success: false,
          message: 'Validation failed',
          data: {
            title: 'Validation failed', status: 400, detail: 'Validation failed',
            instance: '/api/v1/cart/items', fieldErrors: { quantity: 'Quantity must be greater than 0' },
          },
          timestamp: '',
        },
        { status: 400 },
      )),
    )

    renderDialog()

    await screen.findByRole('option', { name: 'Widget' })
    const productSelect = screen.getByRole('combobox', { name: 'Product' })
    await userEvent.selectOptions(productSelect, '2')
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(await screen.findByText('Quantity must be greater than 0')).toBeInTheDocument()
  })
})

describe('OrderFormDialog edit mode (direct PUT, no cart)', () => {
  it('submits customer_id, product_id and quantity directly through PUT, without touching the cart', async () => {
    let cartRequested = false
    server.use(
      http.get('*/api/v1/cart', () => {
        cartRequested = true
        return HttpResponse.json(apiResponse(emptyCart()))
      }),
      http.put('*/api/v1/orders/1', async ({ request }) => {
        await expect(request.json()).resolves.toEqual({ customer_id: 9, product_id: 2, quantity: 4 })
        return HttpResponse.json(apiResponse(order({ quantity: 4, total_amount: 39.96 })))
      }),
    )

    const { onClose } = renderDialog(order())

    const quantityInput = await screen.findByLabelText('Quantity')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '4')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(cartRequested).toBe(false)
  })

  it('rejects a non-positive-integer quantity', async () => {
    renderDialog(order())

    await screen.findByRole('option', { name: 'Ada Lovelace' })
    const quantityInput = screen.getByLabelText('Quantity')
    await userEvent.clear(quantityInput)
    await userEvent.type(quantityInput, '0')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Quantity must be a positive whole number')).toBeInTheDocument()
  })

  it('falls back to an unselected customer and product when both are null on the order', async () => {
    renderDialog(order({ customer: null, product: null }))

    const customerSelect = await screen.findByRole('combobox', { name: 'Customer' })
    const productSelect = await screen.findByRole('combobox', { name: 'Product' })
    expect(customerSelect).toHaveValue('')
    expect(productSelect).toHaveValue('')
  })

  it('maps a 400 fieldErrors entry onto the matching edit field and keeps the dialog open', async () => {
    server.use(
      http.get('*/api/v1/cart', () => HttpResponse.json(apiResponse(emptyCart()))),
      http.put('*/api/v1/orders/1', () => HttpResponse.json(
        {
          success: false,
          message: 'Validation failed',
          data: {
            title: 'Validation failed', status: 400, detail: 'Validation failed',
            instance: '/api/v1/orders/1', fieldErrors: { customer_id: 'Select a customer' },
          },
          timestamp: '',
        },
        { status: 400 },
      )),
    )

    const { onClose } = renderDialog(order())

    await screen.findByRole('option', { name: 'Ada Lovelace' })
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Select a customer')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
