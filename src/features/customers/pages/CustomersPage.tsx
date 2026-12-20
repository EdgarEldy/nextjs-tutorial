'use client'

import { useEffect, useState } from 'react'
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
import { useCustomers } from '@/features/customers/api/useCustomers'
import { useDeleteCustomerMutation } from '@/features/customers/api/useCustomerMutations'
import { CustomerFormDialog } from '@/features/customers/dialogs/CustomerFormDialog'
import type { CustomerResponse } from '@/features/customers/types'
import { useAuthStore } from '@/stores/auth.store'
import { formatMoney } from '@/lib/utils'

/** Render the protected customers page.
 * Any authenticated user can browse and search customers; create, edit and
 * delete are gated by `HasRole('ADMIN')`, matching the categories/products
 * pattern.
 * @returns Customers route content
 */
export default function CustomersPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <CustomersContent />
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
  return 'Unable to complete the customer action.'
}

/** Render the customer list, name search, forms and row actions.
 * @returns Interactive customers page
 */
function CustomersContent(): React.JSX.Element {
  const pagination = usePagination({ defaultSize: 10 })
  const { resetPage } = pagination
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const deleteMutation = useDeleteCustomerMutation()
  const [formCustomer, setFormCustomer] = useState<CustomerResponse | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CustomerResponse | null>(null)
  const [deleteError, setDeleteError] = useState('')

  // A blank search stays out of the query params entirely -- see
  // buildCustomerParams in customers.service.ts for where that is enforced.
  const customersQuery = useCustomers({
    ...pagination.params,
    ...(search.trim() ? { search } : {}),
  })

  // Debounce the free-text name search so every keystroke does not fire its
  // own request; the input updates local state only, and that value is
  // committed to the actual filter (resetting pagination) 300ms after the
  // user stops typing.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput)
      resetPage()
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, resetPage])

  const openCreate = (): void => {
    setFormCustomer(null)
    setFormOpen(true)
  }

  const openEdit = (customer: CustomerResponse): void => {
    setFormCustomer(customer)
    setFormOpen(true)
  }

  const openDelete = (customer: CustomerResponse): void => {
    setDeleteError('')
    setDeleteTarget(customer)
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

  const createAction = (
    <HasRole role="ADMIN">
      <Button type="button" onClick={openCreate}>
        <Plus /> Create customer
      </Button>
    </HasRole>
  )

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Browse customer records and their order history. Administrators manage customer records."
        actions={createAction}
      />

      <div className="mb-4 rounded-lg border bg-card p-4">
        <label className="block max-w-sm space-y-1 text-sm">
          <span>Search by name</span>
          <input
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search customers..."
          />
        </label>
      </div>

      {customersQuery.isPending && <LoadingSpinner label="Loading customers" />}
      {customersQuery.isError && (
        <ErrorBanner error={customersQuery.error} onRetry={() => void customersQuery.refetch()} />
      )}
      {customersQuery.data && customersQuery.data.content.length === 0 && (
        <EmptyState
          title="No customers found"
          description="Create a customer or adjust your search above."
          action={createAction}
        />
      )}
      {customersQuery.data && customersQuery.data.content.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Telephone</th>
                  <th className="px-4 py-3 font-medium">Total spent</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {customersQuery.data.content.map((customer) => {
                  const fullName = `${customer.first_name} ${customer.last_name}`
                  return (
                    <tr key={customer.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/customers/${customer.id}`} className="hover:underline">
                          {fullName}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{customer.email}</td>
                      <td className="px-4 py-3">{customer.telephone}</td>
                      <td className="px-4 py-3">{formatMoney(customer.total)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            asChild
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`View ${fullName}`}
                            title={`View ${fullName}`}
                          >
                            <Link href={`/customers/${customer.id}`}>
                              <Eye />
                            </Link>
                          </Button>
                          <HasRole role="ADMIN">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Edit ${fullName}`}
                              title={`Edit ${fullName}`}
                              onClick={() => openEdit(customer)}
                            >
                              <Pencil />
                            </Button>
                          </HasRole>
                          <HasRole role="ADMIN">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Delete ${fullName}`}
                              title={`Delete ${fullName}`}
                              onClick={() => openDelete(customer)}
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
              Page {pagination.page + 1} of {Math.max(customersQuery.data.totalPages, 1)}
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
                disabled={pagination.page + 1 >= customersQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <CustomerFormDialog
          key={formCustomer ? `customer-${formCustomer.id}` : 'customer-create'}
          open
          customer={formCustomer}
          onClose={() => setFormOpen(false)}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          open
          title="Delete customer"
          description={`Delete ${deleteTarget.first_name} ${deleteTarget.last_name}? This cannot be undone.`}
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
