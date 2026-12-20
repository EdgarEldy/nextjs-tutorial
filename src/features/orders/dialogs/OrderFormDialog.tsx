'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Trash2 } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import {
  useAddCartItemMutation,
  useCart,
  useRemoveCartItemMutation,
  useUpdateCartItemMutation,
} from '@/features/orders/api/useCart'
import { useCheckoutOrderMutation, useUpdateOrderMutation } from '@/features/orders/api/useOrderMutations'
import { useCustomerOptions, useProductOptions } from '@/features/orders/api/useOrders'
import type { CartItemResponse, OrderRequest, OrderResponse } from '@/features/orders/types'
import { useAuthStore } from '@/stores/auth.store'
import { formatMoney } from '@/lib/utils'
import type { AppError } from '@/types/api'

const addItemSchema = z.object({
  product_id: z.coerce.number().int().positive('Select a product'),
  quantity: z.coerce.number().int().positive('Quantity must be a positive whole number'),
})
type AddItemInput = z.input<typeof addItemSchema>
type AddItemValues = z.output<typeof addItemSchema>

const editOrderSchema = z.object({
  customer_id: z.coerce.number().int().positive('Select a customer'),
  product_id: z.coerce.number().int().positive('Select a product'),
  quantity: z.coerce.number().int().positive('Quantity must be a positive whole number'),
})
type EditOrderInput = z.input<typeof editOrderSchema>
type EditOrderValues = z.output<typeof editOrderSchema>

/** Props for the create/edit order dialog. */
interface OrderFormDialogProps {
  open: boolean
  /** Null opens the cart-driven create flow; an order opens the direct
   * admin edit (PUT) form for that order. */
  order: OrderResponse | null
  onClose: () => void
}

/** Read a mutation error message.
 * @param error Unknown TanStack mutation error
 * @returns User-facing message
 */
function readMutationError(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'message' in error &&
    typeof error.message === 'string') {
    return error.message
  }
  return 'Unable to complete the order action.'
}

/** Read an AppError without unsafe casts, mirroring the category, product
 * and customer form dialogs' convention: a 400 response's `fieldErrors`
 * should map onto the matching React Hook Form field instead of only
 * surfacing a generic banner.
 * @param error Unknown TanStack mutation error
 * @returns Normalized app error or undefined
 */
function readAppError(error: unknown): AppError | undefined {
  if (error === null || typeof error !== 'object') return undefined
  if (!('message' in error) || typeof error.message !== 'string') return undefined
  if (!('kind' in error) || typeof error.kind !== 'string') return undefined
  if (!('status' in error) || typeof error.status !== 'number') return undefined
  const validKinds: AppError['kind'][] = [
    'VALIDATION', 'UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND',
    'CONFLICT', 'BUSINESS_RULE', 'SERVER', 'NETWORK',
  ]
  const kind = validKinds.find((item) => item === error.kind)
  if (!kind) return undefined
  let fieldErrors: Record<string, string> | undefined
  if ('fieldErrors' in error && error.fieldErrors && typeof error.fieldErrors === 'object') {
    fieldErrors = {}
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      if (typeof message === 'string') fieldErrors[field] = message
    }
  }
  return {
    kind,
    status: error.status,
    message: error.message,
    ...(fieldErrors ? { fieldErrors } : {}),
  }
}

/** Render the order create/edit dialog.
 *
 * The two modes are entirely distinct, matching the contract's two separate
 * write paths: a null `order` renders `CreateOrderFlow`, the cart-driven
 * checkout flow (`POST /api/v1/cart/items*`, then `POST /api/v1/orders`
 * with no body); a present `order` renders `EditOrderForm`, a direct admin
 * `PUT /api/v1/orders/{id}` with no cart involved at all.
 *
 * @param props Dialog state and optional order
 * @returns Controlled order form dialog
 */
export function OrderFormDialog({ open, order, onClose }: OrderFormDialogProps): React.JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-2xl">
        {order ? <EditOrderForm order={order} onClose={onClose} /> : <CreateOrderFlow onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

/** Direct admin edit: `PUT /api/v1/orders/{id}` with `OrderRequest`. No
 * cart read, write or checkout step is involved in this mode.
 * @param props The order being edited and a close callback
 * @returns Controlled edit form
 */
function EditOrderForm({ order, onClose }: { order: OrderResponse; onClose: () => void }): React.JSX.Element {
  const customerOptionsQuery = useCustomerOptions()
  const productOptionsQuery = useProductOptions()
  const updateMutation = useUpdateOrderMutation()
  const [inlineError, setInlineError] = useState('')

  const form = useForm<EditOrderInput, unknown, EditOrderValues>({
    resolver: zodResolver(editOrderSchema),
    defaultValues: {
      customer_id: order.customer?.id ?? 0,
      product_id: order.product?.id ?? 0,
      quantity: order.quantity,
    },
  })

  const onSubmit = (values: EditOrderValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    const request: OrderRequest = { ...values }

    updateMutation.mutate({ id: order.id, request }, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) onClose()
      },
      onError: (error) => {
        if (useAuthStore.getState().token !== initiatingToken) return
        applyEditError(error)
      },
    })
  }

  /**
   * Surface an edit mutation error as the inline banner and, for a 400
   * response, attach any matching `fieldErrors` entry onto its own
   * `customer_id`, `product_id` or `quantity` field.
   * @param error Unknown TanStack mutation error
   * @returns Nothing
   */
  function applyEditError(error: unknown): void {
    const appError = readAppError(error)
    if (!appError) {
      setInlineError('Unable to complete the order action.')
      return
    }
    setInlineError(appError.message)
    if (appError.status === 400 && appError.fieldErrors) {
      const fields: (keyof EditOrderInput)[] = ['customer_id', 'product_id', 'quantity']
      for (const field of fields) {
        const message = appError.fieldErrors[field]
        if (message) form.setError(field, { message })
      }
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{`Edit order ${order.order_number}`}</DialogTitle>
        <DialogDescription>
          Directly reassign this order&apos;s customer, product and quantity. This bypasses the cart entirely.
        </DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
        {inlineError && (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {inlineError}
          </div>
        )}

        <label className="block space-y-1 text-sm">
          <span>Customer</span>
          {customerOptionsQuery.isError && (
            <span className="block text-destructive">Unable to load customers.</span>
          )}
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            disabled={customerOptionsQuery.isPending}
            {...form.register('customer_id')}
          >
            <option value="">Choose a customer</option>
            {customerOptionsQuery.data?.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {`${customer.first_name} ${customer.last_name}`}
              </option>
            ))}
          </select>
          {form.formState.errors.customer_id && (
            <span className="text-destructive">{form.formState.errors.customer_id.message}</span>
          )}
        </label>

        <label className="block space-y-1 text-sm">
          <span>Product</span>
          {productOptionsQuery.isError && (
            <span className="block text-destructive">Unable to load products.</span>
          )}
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            disabled={productOptionsQuery.isPending}
            {...form.register('product_id')}
          >
            <option value="">Choose a product</option>
            {productOptionsQuery.data?.map((product) => (
              <option key={product.id} value={product.id}>{product.product_name}</option>
            ))}
          </select>
          {form.formState.errors.product_id && (
            <span className="text-destructive">{form.formState.errors.product_id.message}</span>
          )}
        </label>

        <label className="block space-y-1 text-sm">
          <span>Quantity</span>
          <input
            type="number"
            step="1"
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            {...form.register('quantity')}
          />
          {form.formState.errors.quantity && (
            <span className="text-destructive">{form.formState.errors.quantity.message}</span>
          )}
        </label>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={updateMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

/** Cart-driven create flow: add and remove cart items, show the cart's own
 * `total` labeled as an estimate, then check out with `POST /api/v1/orders`
 * (no request body) and show the server-returned `total_amount` as the
 * authoritative final total.
 * @param props A close callback
 * @returns Controlled cart and checkout flow
 */
function CreateOrderFlow({ onClose }: { onClose: () => void }): React.JSX.Element {
  const cartQuery = useCart()
  const productOptionsQuery = useProductOptions()
  const addItemMutation = useAddCartItemMutation()
  const removeItemMutation = useRemoveCartItemMutation()
  const checkoutMutation = useCheckoutOrderMutation()
  const [inlineError, setInlineError] = useState('')
  const [placedOrder, setPlacedOrder] = useState<OrderResponse | null>(null)

  const addItemForm = useForm<AddItemInput, unknown, AddItemValues>({
    resolver: zodResolver(addItemSchema),
    defaultValues: { product_id: 0, quantity: 1 },
  })

  const onAddItem = (values: AddItemValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    addItemMutation.mutate({ product_id: values.product_id, quantity: values.quantity }, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) {
          addItemForm.reset({ product_id: 0, quantity: 1 })
        }
      },
      onError: (error) => {
        if (useAuthStore.getState().token !== initiatingToken) return
        applyAddItemError(error)
      },
    })
  }

  /**
   * Surface an add-to-cart mutation error as the inline banner and, for a
   * 400 response, attach any matching `fieldErrors` entry onto its own
   * `product_id` or `quantity` field, keeping the create flow open.
   * @param error Unknown TanStack mutation error
   * @returns Nothing
   */
  function applyAddItemError(error: unknown): void {
    const appError = readAppError(error)
    if (!appError) {
      setInlineError('Unable to complete the order action.')
      return
    }
    setInlineError(appError.message)
    if (appError.status === 400 && appError.fieldErrors) {
      const fields: (keyof AddItemInput)[] = ['product_id', 'quantity']
      for (const field of fields) {
        const message = appError.fieldErrors[field]
        if (message) addItemForm.setError(field, { message })
      }
    }
  }

  const onRemoveItem = (itemId: number): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    removeItemMutation.mutate(itemId, {
      onError: (error) => {
        if (useAuthStore.getState().token !== initiatingToken) return
        setInlineError(readMutationError(error))
      },
    })
  }

  const onCheckout = (): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    checkoutMutation.mutate(undefined, {
      onSuccess: ({ value }) => {
        if (useAuthStore.getState().token === initiatingToken) setPlacedOrder(value)
      },
      onError: (error) => {
        if (useAuthStore.getState().token !== initiatingToken) return
        setInlineError(readMutationError(error))
      },
    })
  }

  if (placedOrder) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Order placed</DialogTitle>
          <DialogDescription>
            {`Order ${placedOrder.order_number} was created from your cart.`}
          </DialogDescription>
        </DialogHeader>
        <dl className="rounded-lg border bg-card p-4 text-sm">
          <dt className="font-medium text-muted-foreground">Final total (server-authoritative)</dt>
          <dd className="text-lg font-semibold">{formatMoney(placedOrder.total_amount)}</dd>
        </dl>
        <DialogFooter>
          <Button type="button" onClick={onClose}>Done</Button>
        </DialogFooter>
      </>
    )
  }

  const items = cartQuery.data?.items ?? []

  return (
    <>
      <DialogHeader>
        <DialogTitle>Create order</DialogTitle>
        <DialogDescription>
          Add products to the cart below, then check out to create the order.
        </DialogDescription>
      </DialogHeader>

      {inlineError && (
        <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {inlineError}
        </div>
      )}

      {cartQuery.isPending && <LoadingSpinner label="Loading cart" />}
      {cartQuery.isError && <p className="text-sm text-destructive">Unable to load the cart.</p>}

      {cartQuery.data && (
        <>
          {items.length === 0 && (
            <p className="text-sm text-muted-foreground">The cart is empty. Add a product below.</p>
          )}
          {items.length > 0 && (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="px-3 py-2 font-medium">Product</th>
                    <th className="px-3 py-2 font-medium">Unit price</th>
                    <th className="px-3 py-2 font-medium">Quantity</th>
                    <th className="px-3 py-2 font-medium">Subtotal</th>
                    <th className="px-3 py-2 text-right font-medium">Remove</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <CartItemRow
                      key={item.id}
                      item={item}
                      onRemove={() => onRemoveItem(item.id)}
                      isRemoving={removeItemMutation.isPending}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-sm">
            <span className="text-muted-foreground">Estimated total (not yet charged): </span>
            <span className="font-semibold">{formatMoney(cartQuery.data.total)}</span>
          </p>
        </>
      )}

      <form className="flex flex-wrap items-end gap-3" onSubmit={addItemForm.handleSubmit(onAddItem)}>
        <label className="block space-y-1 text-sm">
          <span>Product</span>
          {productOptionsQuery.isError && (
            <span className="block text-destructive">Unable to load products.</span>
          )}
          <select
            className="h-10 w-full min-w-[12rem] rounded-md border border-input bg-background px-3"
            disabled={productOptionsQuery.isPending}
            {...addItemForm.register('product_id')}
          >
            <option value="">Choose a product</option>
            {productOptionsQuery.data?.map((product) => (
              <option key={product.id} value={product.id}>{product.product_name}</option>
            ))}
          </select>
          {addItemForm.formState.errors.product_id && (
            <span className="text-destructive">{addItemForm.formState.errors.product_id.message}</span>
          )}
        </label>
        <label className="block space-y-1 text-sm">
          <span>Quantity</span>
          <input
            type="number"
            step="1"
            className="h-10 w-24 rounded-md border border-input bg-background px-3"
            {...addItemForm.register('quantity')}
          />
          {addItemForm.formState.errors.quantity && (
            <span className="text-destructive">{addItemForm.formState.errors.quantity.message}</span>
          )}
        </label>
        <Button type="submit" variant="outline" disabled={addItemMutation.isPending}>
          {addItemMutation.isPending ? 'Adding...' : 'Add to cart'}
        </Button>
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button
          type="button"
          onClick={onCheckout}
          disabled={checkoutMutation.isPending || items.length === 0}
        >
          {checkoutMutation.isPending ? 'Placing order...' : 'Checkout'}
        </Button>
      </DialogFooter>
    </>
  )
}

/** One editable cart row.
 *
 * Quantity is kept in local state rather than firing a `PATCH` on every
 * keystroke: the user types a new value and clicks "Update" (or the row
 * reverts on the next cart refetch if they navigate away without updating).
 * @param props The cart item, a remove callback and the shared removal pending state
 * @returns Controlled cart row
 */
function CartItemRow({
  item, onRemove, isRemoving,
}: { item: CartItemResponse; onRemove: () => void; isRemoving: boolean }): React.JSX.Element {
  const updateItemMutation = useUpdateCartItemMutation()
  const [quantity, setQuantity] = useState(String(item.quantity))
  const [rowError, setRowError] = useState('')

  const onUpdate = (): void => {
    const parsed = Number(quantity)
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setRowError('Quantity must be a positive whole number')
      return
    }
    const initiatingToken = useAuthStore.getState().token
    setRowError('')
    updateItemMutation.mutate(
      { itemId: item.id, request: { quantity: parsed } },
      {
        onError: () => {
          if (useAuthStore.getState().token !== initiatingToken) return
          setRowError('Unable to update this item.')
        },
      },
    )
  }

  return (
    <tr className="border-b last:border-b-0">
      <td className="px-3 py-2 font-medium">{item.product_name}</td>
      <td className="px-3 py-2">{formatMoney(item.unit_price)}</td>
      <td className="px-3 py-2">
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor={`cart-item-quantity-${item.id}`}>
            {`Quantity for ${item.product_name}`}
          </label>
          <input
            id={`cart-item-quantity-${item.id}`}
            type="number"
            step="1"
            className="h-9 w-20 rounded-md border border-input bg-background px-2"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onUpdate}
            disabled={updateItemMutation.isPending}
          >
            Update
          </Button>
        </div>
        {rowError && <span className="block text-destructive">{rowError}</span>}
      </td>
      <td className="px-3 py-2">{formatMoney(item.subtotal)}</td>
      <td className="px-3 py-2 text-right">
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          aria-label={`Remove ${item.product_name}`}
          title={`Remove ${item.product_name}`}
          onClick={onRemove}
          disabled={isRemoving}
        >
          <Trash2 />
        </Button>
      </td>
    </tr>
  )
}
