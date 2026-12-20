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
import { useCategoryOptions } from '@/features/categories/api/useCategories'
import { useProducts } from '@/features/products/api/useProducts'
import { useDeleteProductMutation } from '@/features/products/api/useProductMutations'
import { ProductFormDialog } from '@/features/products/dialogs/ProductFormDialog'
import { getPrimaryImage } from '@/features/products/lib/productImages'
import type { ProductResponse } from '@/features/products/types'
import { useAuthStore } from '@/stores/auth.store'
import { formatMoney } from '@/lib/utils'

/** Render the protected products page.
 * Any authenticated user can browse and filter products; create, edit and
 * delete are gated by `HasRole('ADMIN')`, matching the categories pattern.
 * @returns Products route content
 */
export default function ProductsPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <ProductsContent />
    </ProtectedRoute>
  )
}

/** Filter state kept outside `usePagination` because filters are feature
 * specific, while page/size/sort are reused across every list page. */
interface ProductFilters {
  categoryId: string
  productName: string
  minPrice: string
  maxPrice: string
}

const EMPTY_FILTERS: ProductFilters = {
  categoryId: '', productName: '', minPrice: '', maxPrice: '',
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
  return 'Unable to complete the product action.'
}

/** Render the product list, filters, forms and row actions.
 * @returns Interactive products page
 */
function ProductsContent(): React.JSX.Element {
  const pagination = usePagination({ defaultSize: 10 })
  const { resetPage } = pagination
  const categoryOptionsQuery = useCategoryOptions()
  const [filters, setFilters] = useState<ProductFilters>(EMPTY_FILTERS)
  const [nameInput, setNameInput] = useState('')
  const deleteMutation = useDeleteProductMutation()
  const [formProduct, setFormProduct] = useState<ProductResponse | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ProductResponse | null>(null)
  const [deleteError, setDeleteError] = useState('')

  // Blank filters stay out of the query params entirely -- see
  // buildProductParams in products.service.ts for where that is enforced.
  const productsQuery = useProducts({
    ...pagination.params,
    ...(filters.categoryId ? { categoryId: Number(filters.categoryId) } : {}),
    ...(filters.productName.trim() ? { productName: filters.productName } : {}),
    ...(filters.minPrice ? { minPrice: Number(filters.minPrice) } : {}),
    ...(filters.maxPrice ? { maxPrice: Number(filters.maxPrice) } : {}),
  })

  const updateFilter = (patch: Partial<ProductFilters>): void => {
    setFilters((current) => ({ ...current, ...patch }))
    pagination.resetPage()
  }

  // Debounce the free-text name filter so every keystroke does not fire its
  // own request; category and price filters still apply immediately since
  // they are discrete selections rather than a typed query.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((current) => ({ ...current, productName: nameInput }))
      resetPage()
    }, 300)
    return () => window.clearTimeout(timer)
  }, [nameInput, resetPage])

  const openCreate = (): void => {
    setFormProduct(null)
    setFormOpen(true)
  }

  const openEdit = (product: ProductResponse): void => {
    setFormProduct(product)
    setFormOpen(true)
  }

  const openDelete = (product: ProductResponse): void => {
    setDeleteError('')
    setDeleteTarget(product)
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
        <Plus /> Create product
      </Button>
    </HasRole>
  )

  return (
    <div>
      <PageHeader
        title="Products"
        description="Browse the product catalog. Administrators manage product records."
        actions={createAction}
      />

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block space-y-1 text-sm">
          <span>Filter by category</span>
          {categoryOptionsQuery.isError && (
            <span className="block text-destructive">Unable to load categories.</span>
          )}
          <select
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            disabled={categoryOptionsQuery.isPending}
            value={filters.categoryId}
            onChange={(event) => updateFilter({ categoryId: event.target.value })}
          >
            <option value="">All categories</option>
            {categoryOptionsQuery.data?.map((category) => (
              <option key={category.id} value={category.id}>{category.category_name}</option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-sm">
          <span>Filter by product name</span>
          <input
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            value={nameInput}
            onChange={(event) => setNameInput(event.target.value)}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Min price</span>
          <input
            type="number"
            min="0"
            step="0.01"
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            value={filters.minPrice}
            onChange={(event) => updateFilter({ minPrice: event.target.value })}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>Max price</span>
          <input
            type="number"
            min="0"
            step="0.01"
            className="h-10 w-full rounded-md border border-input bg-background px-3"
            value={filters.maxPrice}
            onChange={(event) => updateFilter({ maxPrice: event.target.value })}
          />
        </label>
      </div>

      {productsQuery.isPending && <LoadingSpinner label="Loading products" />}
      {productsQuery.isError && (
        <ErrorBanner error={productsQuery.error} onRetry={() => void productsQuery.refetch()} />
      )}
      {productsQuery.data && productsQuery.data.content.length === 0 && (
        <EmptyState
          title="No products found"
          description="Create a product or adjust the filters above."
          action={createAction}
        />
      )}
      {productsQuery.data && productsQuery.data.content.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Image</th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {productsQuery.data.content.map((product) => {
                  const primaryImage = getPrimaryImage(product.images)
                  return (
                    <tr key={product.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3">
                        {primaryImage ? (
                          // eslint-disable-next-line @next/next/no-img-element -- product photos come from an arbitrary backend-supplied URL; next/image would require an unbounded remotePatterns allowlist for a domain this frontend does not control.
                          <img
                            src={primaryImage.image_url}
                            alt={primaryImage.alt_text}
                            className="h-10 w-10 rounded object-cover"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">No image</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <Link href={`/products/${product.id}`} className="hover:underline">
                          {product.product_name}
                        </Link>
                      </td>
                      <td className="px-4 py-3">{product.category_name}</td>
                      <td className="px-4 py-3">{formatMoney(product.unit_price)}</td>
                      <td className="px-4 py-3">
                        <span className={product.active ? 'text-emerald-600' : 'text-muted-foreground'}>
                          {product.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button
                            asChild
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`View ${product.product_name}`}
                            title={`View ${product.product_name}`}
                          >
                            <Link href={`/products/${product.id}`}>
                              <Eye />
                            </Link>
                          </Button>
                          <HasRole role="ADMIN">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Edit ${product.product_name}`}
                              title={`Edit ${product.product_name}`}
                              onClick={() => openEdit(product)}
                            >
                              <Pencil />
                            </Button>
                          </HasRole>
                          <HasRole role="ADMIN">
                            <Button
                              type="button"
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Delete ${product.product_name}`}
                              title={`Delete ${product.product_name}`}
                              onClick={() => openDelete(product)}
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
              Page {pagination.page + 1} of {Math.max(productsQuery.data.totalPages, 1)}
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
                disabled={pagination.page + 1 >= productsQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <ProductFormDialog
          key={formProduct ? `product-${formProduct.id}` : 'product-create'}
          open
          product={formProduct}
          onClose={() => setFormOpen(false)}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          open
          title="Delete product"
          description={`Delete ${deleteTarget.product_name}? This cannot be undone.`}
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
