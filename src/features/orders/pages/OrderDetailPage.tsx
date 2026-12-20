'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Pencil } from 'lucide-react'
import { HasRole } from '@/components/auth/HasRole'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { useOrder } from '@/features/orders/api/useOrders'
import { OrderFormDialog } from '@/features/orders/dialogs/OrderFormDialog'
import { STATUS_BADGE_CLASS } from '@/features/orders/pages/OrdersPage'
import { formatMoney } from '@/lib/utils'

/** Props for OrderDetailPage. */
interface OrderDetailPageProps {
  /** Raw `id` route param. Parsed and validated before querying. */
  id: string
}

/** Render the protected order detail route.
 * Any authenticated user can view an order; editing is gated by
 * `HasRole('ADMIN')`, matching `PUT /api/v1/orders/{id}`'s ADMIN-only access.
 * @param props Route id param
 * @returns Order detail route content
 */
export default function OrderDetailPage({ id }: OrderDetailPageProps): React.JSX.Element {
  return (
    <ProtectedRoute>
      <OrderDetailContent id={id} />
    </ProtectedRoute>
  )
}

/** Read and render one order, tolerating a null `customer` or `product`,
 * its line items and the server-authoritative `total_amount`.
 *
 * The contract describes `customer` and `product` as non-null, but the
 * README notes the backend has sometimes returned null for either; both
 * fall back to an "Unknown ..." label instead of crashing.
 *
 * @param props Route id param
 * @returns Order detail content
 */
function OrderDetailContent({ id }: OrderDetailPageProps): React.JSX.Element {
  const orderId = Number(id)
  const isValidId = Number.isInteger(orderId) && orderId > 0
  const orderQuery = useOrder(orderId)
  const [editOpen, setEditOpen] = useState(false)

  return (
    <div>
      <Button type="button" variant="ghost" size="sm" asChild className="mb-4">
        <Link href="/orders">
          <ArrowLeft /> Back to orders
        </Link>
      </Button>

      {!isValidId && (
        <ErrorBanner error={{ kind: 'NOT_FOUND', status: 404, message: 'Invalid order identifier.' }} />
      )}
      {isValidId && orderQuery.isPending && <LoadingSpinner label="Loading order" />}
      {isValidId && orderQuery.isError && (
        <ErrorBanner error={orderQuery.error} onRetry={() => void orderQuery.refetch()} />
      )}
      {isValidId && orderQuery.data && (
        <>
          <PageHeader
            title={`Order ${orderQuery.data.order_number}`}
            description="Order detail, line items and status."
            actions={(
              <HasRole role="ADMIN">
                <Button type="button" onClick={() => setEditOpen(true)}>
                  <Pencil /> Edit order
                </Button>
              </HasRole>
            )}
          />

          <dl className="mb-6 grid grid-cols-1 gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Status</dt>
              <dd className="text-sm">
                <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${STATUS_BADGE_CLASS[orderQuery.data.status]}`}>
                  {orderQuery.data.status}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Customer</dt>
              <dd className="text-sm">
                {orderQuery.data.customer
                  ? `${orderQuery.data.customer.first_name} ${orderQuery.data.customer.last_name}`
                  : 'Unknown customer'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Product</dt>
              <dd className="text-sm">{orderQuery.data.product?.product_name ?? 'Unknown product'}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Total (server-authoritative)</dt>
              <dd className="text-sm font-semibold">{formatMoney(orderQuery.data.total_amount)}</dd>
            </div>
          </dl>

          {orderQuery.data.customer && (
            <div className="mb-6 rounded-lg border bg-card p-4 text-sm">
              <h2 className="mb-2 text-base font-semibold">Customer details</h2>
              <p>{`${orderQuery.data.customer.email} -- ${orderQuery.data.customer.telephone}`}</p>
              <p>{orderQuery.data.customer.address}</p>
            </div>
          )}

          <h2 className="mb-3 text-lg font-semibold">Order items</h2>
          {orderQuery.data.items.length === 0 && (
            <p className="text-sm text-muted-foreground">This order has no line items.</p>
          )}
          {orderQuery.data.items.length > 0 && (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Unit price</th>
                    <th className="px-4 py-3 font-medium">Quantity</th>
                    <th className="px-4 py-3 font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {orderQuery.data.items.map((item) => (
                    <tr key={item.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">{item.product_name}</td>
                      <td className="px-4 py-3">{formatMoney(item.unit_price)}</td>
                      <td className="px-4 py-3">{item.quantity}</td>
                      <td className="px-4 py-3">{formatMoney(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {editOpen && (
            <OrderFormDialog open order={orderQuery.data} onClose={() => setEditOpen(false)} />
          )}
        </>
      )}
    </div>
  )
}
