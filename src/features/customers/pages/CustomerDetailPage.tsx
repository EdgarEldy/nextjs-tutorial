'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { usePagination } from '@/hooks/usePagination'
import { useCustomer, useCustomerOrders } from '@/features/customers/api/useCustomers'
import { formatMoney } from '@/lib/utils'

/** Props for CustomerDetailPage. */
interface CustomerDetailPageProps {
  /** Raw `id` route param. Parsed and validated before querying. */
  id: string
}

/** Render the protected customer detail route.
 * Any authenticated user can view a customer; create/edit/delete stay
 * ADMIN-gated on the customers list page, matching the categories/products
 * pattern.
 * @param props Route id param
 * @returns Customer detail route content
 */
export default function CustomerDetailPage({ id }: CustomerDetailPageProps): React.JSX.Element {
  return (
    <ProtectedRoute>
      <CustomerDetailContent id={id} />
    </ProtectedRoute>
  )
}

/** Read and render one customer with its rolled-up ordered products and a
 * separate paginated order-history table.
 *
 * `products` is rendered keyed by `order_id`, not `product_id`: the contract
 * states a product ordered twice produces two separate lines, each with its
 * own `order_id`, and keying by `product_id` would silently drop one of them.
 *
 * @param props Route id param
 * @returns Customer detail content
 */
function CustomerDetailContent({ id }: CustomerDetailPageProps): React.JSX.Element {
  const customerId = Number(id)
  const isValidId = Number.isInteger(customerId) && customerId > 0
  const customerQuery = useCustomer(customerId)
  const ordersPagination = usePagination({ defaultSize: 5 })
  const ordersQuery = useCustomerOrders(customerId, ordersPagination.params)
  const notFound = isCustomerNotFound(customerQuery.error)

  const backAction = (
    <Button asChild size="sm" variant="outline">
      <Link href="/customers">
        <ArrowLeft /> Back to customers
      </Link>
    </Button>
  )

  return (
    <div>
      <Button type="button" variant="ghost" size="sm" asChild className="mb-4">
        <Link href="/customers">
          <ArrowLeft /> Back to customers
        </Link>
      </Button>

      {!isValidId && (
        <EmptyState
          title="Customer not found"
          description="No customer exists for this link."
          action={backAction}
        />
      )}
      {isValidId && customerQuery.isPending && <LoadingSpinner label="Loading customer" />}
      {isValidId && customerQuery.isError && notFound && (
        <EmptyState
          title="Customer not found"
          description="This customer may have been removed."
          action={backAction}
        />
      )}
      {isValidId && customerQuery.isError && !notFound && (
        <ErrorBanner error={customerQuery.error} onRetry={() => void customerQuery.refetch()} />
      )}
      {isValidId && customerQuery.data && (
        <>
          <PageHeader
            title={`${customerQuery.data.first_name} ${customerQuery.data.last_name}`}
            description={`${customerQuery.data.email} -- ${customerQuery.data.telephone}`}
          />

          <dl className="mb-6 grid grid-cols-1 gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Address</dt>
              <dd className="text-sm">{customerQuery.data.address}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted-foreground">Total spent</dt>
              <dd className="text-sm font-semibold">{formatMoney(customerQuery.data.total)}</dd>
            </div>
          </dl>

          <h2 className="mb-3 text-lg font-semibold">Ordered products</h2>
          {customerQuery.data.products.length === 0 && (
            <EmptyState
              title="No ordered products"
              description="Products this customer has ordered will appear here."
            />
          )}
          {customerQuery.data.products.length > 0 && (
            <div className="mb-8 overflow-x-auto rounded-lg border bg-card">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="px-4 py-3 font-medium">Order</th>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Unit price</th>
                    <th className="px-4 py-3 font-medium">Quantity</th>
                    <th className="px-4 py-3 font-medium">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {customerQuery.data.products.map((line) => (
                    <tr key={line.order_id} className="border-b last:border-b-0">
                      <td className="px-4 py-3">#{line.order_id}</td>
                      <td className="px-4 py-3 font-medium">{line.product_name}</td>
                      <td className="px-4 py-3">{formatMoney(line.unit_price)}</td>
                      <td className="px-4 py-3">{line.quantity}</td>
                      <td className="px-4 py-3">{formatMoney(line.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h2 className="mb-3 text-lg font-semibold">Order history</h2>
          {ordersQuery.isPending && <LoadingSpinner label="Loading order history" />}
          {ordersQuery.isError && (
            <ErrorBanner error={ordersQuery.error} onRetry={() => void ordersQuery.refetch()} />
          )}
          {ordersQuery.data && ordersQuery.data.content.length === 0 && (
            <EmptyState
              title="No orders yet"
              description="Orders placed by this customer will appear here."
            />
          )}
          {ordersQuery.data && ordersQuery.data.content.length > 0 && (
            <>
              <div className="overflow-x-auto rounded-lg border bg-card">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="border-b bg-muted/40">
                    <tr>
                      <th className="px-4 py-3 font-medium">Order number</th>
                      <th className="px-4 py-3 font-medium">Product</th>
                      <th className="px-4 py-3 font-medium">Quantity</th>
                      <th className="px-4 py-3 font-medium">Total</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordersQuery.data.content.map((order) => (
                      <tr key={order.id} className="border-b last:border-b-0">
                        <td className="px-4 py-3 font-medium">{order.order_number}</td>
                        {/* The contract describes `product` as non-null, but the
                            README notes the backend has sometimes returned null;
                            fall back instead of crashing. */}
                        <td className="px-4 py-3">{order.product?.product_name ?? 'Unknown product'}</td>
                        <td className="px-4 py-3">{order.quantity}</td>
                        <td className="px-4 py-3">{formatMoney(order.total_amount)}</td>
                        <td className="px-4 py-3">{order.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {ordersPagination.page + 1} of {Math.max(ordersQuery.data.totalPages, 1)}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={ordersPagination.page === 0}
                    onClick={() => ordersPagination.setPage(ordersPagination.page - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={ordersPagination.page + 1 >= ordersQuery.data.totalPages}
                    onClick={() => ordersPagination.setPage(ordersPagination.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Detect a 404 customer lookup without an unsafe cast.
 *
 * WHY: a NOT_FOUND error should render a distinct "customer not found"
 * empty state with a back link, separate from the generic error banner
 * reserved for transient failures (network, server) that retrying can fix.
 * @param error Unknown TanStack query error
 * @returns True when the error is a 404 NOT_FOUND AppError
 */
function isCustomerNotFound(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false
  if (!('kind' in error) || error.kind !== 'NOT_FOUND') return false
  if (!('status' in error) || error.status !== 404) return false
  return true
}
