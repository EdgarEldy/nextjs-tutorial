'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react'
import { HasRole } from '@/components/auth/HasRole'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { usePagination } from '@/hooks/usePagination'
import { useOrders } from '@/features/orders/api/useOrders'
import {
  useDeleteOrderMutation,
  useUpdateOrderStatusMutation,
} from '@/features/orders/api/useOrderMutations'
import { OrderFormDialog } from '@/features/orders/dialogs/OrderFormDialog'
import type { OrderResponse, OrderStatus } from '@/features/orders/types'
import { useAuthStore } from '@/stores/auth.store'
import { formatMoney } from '@/lib/utils'

const ORDER_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED', 'CANCELLED']

/** Stable empty-array fallback so `orders` below keeps a stable reference
 * across renders when there is no page data yet, instead of a fresh `[]`
 * literal that would invalidate the `useMemo` below on every render. */
const EMPTY_ORDERS: OrderResponse[] = []

/** Tailwind classes for each status badge, shared by the list and detail
 * pages' status rendering. */
export const STATUS_BADGE_CLASS: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  CONFIRMED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-rose-100 text-rose-800',
}

/** Render the protected orders page.
 * Any authenticated user can browse orders and check out a cart as a new
 * order (`POST /api/v1/orders` is Authenticated, not ADMIN); editing,
 * status updates and deletion are ADMIN only, matching the contract's
 * access column for `PUT`/`PATCH`/`DELETE`.
 * @returns Orders route content
 */
export default function OrdersPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <OrdersContent />
    </ProtectedRoute>
  )
}

/** Read a mutation error message.
 * @param error Unknown TanStack mutation error
 * @returns User-facing message
 */
function mutationErrorMessage(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'message' in error &&
    typeof error.message === 'string') {
    return error.message
  }
  return 'Unable to complete the order action.'
}

/** Build the distinct customer and product options available on the
 * currently loaded page of orders, keyed by id and skipping orders with a
 * null association.
 *
 * These options are deliberately scoped to the loaded page -- see the
 * README's feature/orders task list -- and are a different, much smaller
 * set than `useCustomerOptions`/`useProductOptions` in `useOrders.ts`,
 * which `OrderFormDialog` uses to load every customer and product across
 * every page for its create/edit pickers.
 * @param orders Orders on the current page
 * @returns Maps from id to display label for the customer and product filters
 */
function pageScopedOptions(orders: OrderResponse[]): {
  customers: Map<number, string>
  products: Map<number, string>
} {
  const customers = new Map<number, string>()
  const products = new Map<number, string>()
  for (const order of orders) {
    if (order.customer) {
      customers.set(order.customer.id, `${order.customer.first_name} ${order.customer.last_name}`)
    }
    if (order.product) products.set(order.product.id, order.product.product_name)
  }
  return { customers, products }
}

/** Render the order list, page-scoped filters, create/edit/status actions.
 * @returns Interactive orders page
 */
function OrdersContent(): React.JSX.Element {
  const pagination = usePagination({ defaultSize: 10 })
  const ordersQuery = useOrders(pagination.params)
  const deleteMutation = useDeleteOrderMutation()
  const statusMutation = useUpdateOrderStatusMutation()
  const [formOrder, setFormOrder] = useState<OrderResponse | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<OrderResponse | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [customerFilter, setCustomerFilter] = useState('')
  const [productFilter, setProductFilter] = useState('')

  const orders = ordersQuery.data?.content ?? EMPTY_ORDERS
  const { customers: customerOptions, products: productOptions } = useMemo(
    () => pageScopedOptions(orders),
    [orders],
  )

  // Client-side only: the flat order list has no documented filter query
  // params, so customer/product filtering narrows the orders already on
  // this page instead of asking the backend for a different page.
  const filteredOrders = orders.filter((order) => {
    if (customerFilter && order.customer?.id !== Number(customerFilter)) return false
    if (productFilter && order.product?.id !== Number(productFilter)) return false
    return true
  })

  const openCreate = (): void => {
    setFormOrder(null)
    setFormOpen(true)
  }

  const openEdit = (order: OrderResponse): void => {
    setFormOrder(order)
    setFormOpen(true)
  }

  const openDelete = (order: OrderResponse): void => {
    setDeleteError('')
    setDeleteTarget(order)
  }

  const confirmDelete = (): void => {
    if (!deleteTarget) return
    const initiatingToken = useAuthStore.getState().token
    setDeleteError('')
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) setDeleteTarget(null)
      },
      onError: (error) => {
        if (useAuthStore.getState().token === initiatingToken) {
          setDeleteError(mutationErrorMessage(error))
        }
      },
    })
  }

  const changeStatus = (order: OrderResponse, status: OrderStatus): void => {
    if (status === order.status) return
    statusMutation.mutate({ id: order.id, request: { status } })
  }

  const createAction = (
    <Button type="button" onClick={openCreate}>
      <Plus /> Create order
    </Button>
  )

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Browse orders. Any authenticated user can check out a cart as a new order; administrators can edit, update status and delete."
        actions={createAction}
      />

      {orders.length > 0 && (
        <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2">
          <label className="block space-y-1 text-sm">
            <span>Filter by customer</span>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              value={customerFilter}
              onChange={(event) => setCustomerFilter(event.target.value)}
            >
              <option value="">All customers</option>
              {Array.from(customerOptions, ([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span>Filter by product</span>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              value={productFilter}
              onChange={(event) => setProductFilter(event.target.value)}
            >
              <option value="">All products</option>
              {Array.from(productOptions, ([id, name]) => (
                <option key={id} value={id}>{name}</option>
              ))}
            </select>
          </label>
          <p className="text-xs text-muted-foreground sm:col-span-2">
            These filters only cover customers and products appearing on the currently loaded page of
            orders, not the full customer or product catalog. Change page to filter a different set of
            orders.
          </p>
        </div>
      )}

      {ordersQuery.isPending && <LoadingSpinner label="Loading orders" />}
      {ordersQuery.isError && (
        <ErrorBanner error={ordersQuery.error} onRetry={() => void ordersQuery.refetch()} />
      )}
      {ordersQuery.data && orders.length === 0 && (
        <EmptyState
          title="No orders found"
          description="Check out a cart to create the first order."
          action={createAction}
        />
      )}
      {ordersQuery.data && orders.length > 0 && filteredOrders.length === 0 && (
        <EmptyState
          title="No orders match these filters"
          description="Clear the customer or product filter above."
        />
      )}
      {ordersQuery.data && filteredOrders.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Quantity</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const customerLabel = order.customer
                    ? `${order.customer.first_name} ${order.customer.last_name}`
                    : 'Unknown customer'
                  const productLabel = order.product?.product_name ?? 'Unknown product'
                  return (
                    <tr key={order.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/orders/${order.id}`} className="hover:underline">
                          {order.order_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{customerLabel}</td>
                      <td className="px-4 py-3">{productLabel}</td>
                      <td className="px-4 py-3">{order.quantity}</td>
                      <td className="px-4 py-3">{formatMoney(order.total_amount)}</td>
                      <td className="px-4 py-3">
                        <HasRole
                          role="ADMIN"
                          fallback={(
                            <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[order.status]}`}>
                              {order.status}
                            </span>
                          )}
                        >
                          <label className="sr-only" htmlFor={`status-${order.id}`}>
                            {`Status for ${order.order_number}`}
                          </label>
                          <select
                            id={`status-${order.id}`}
                            className={`rounded-full border-0 px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[order.status]}`}
                            value={order.status}
                            onChange={(event) => changeStatus(order, event.target.value as OrderStatus)}
                            disabled={statusMutation.isPending}
                          >
                            {ORDER_STATUSES.map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                        </HasRole>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            asChild
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`View ${order.order_number}`}
                            title={`View ${order.order_number}`}
                          >
                            <Link href={`/orders/${order.id}`}>
                              <Eye />
                            </Link>
                          </Button>
                          <HasRole role="ADMIN">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Edit ${order.order_number}`}
                              title={`Edit ${order.order_number}`}
                              onClick={() => openEdit(order)}
                            >
                              <Pencil />
                            </Button>
                          </HasRole>
                          <HasRole role="ADMIN">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Delete ${order.order_number}`}
                              title={`Delete ${order.order_number}`}
                              onClick={() => openDelete(order)}
                            >
                              <Trash2 />
                            </Button>
                          </HasRole>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page + 1} of {Math.max(ordersQuery.data.totalPages, 1)}
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page === 0}
                onClick={() => pagination.setPage(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagination.page + 1 >= ordersQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <OrderFormDialog
          key={formOrder ? `order-${formOrder.id}` : 'order-create'}
          open
          order={formOrder}
          onClose={() => setFormOpen(false)}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          open
          title="Delete order"
          description={`Delete order ${deleteTarget.order_number}? This cannot be undone.`}
          confirmLabel="Delete"
          destructive
          isPending={deleteMutation.isPending}
          error={deleteError}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  )
}
