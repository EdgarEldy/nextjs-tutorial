'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { useCategory } from '@/features/categories/api/useCategories'
import { formatMoney } from '@/lib/utils'

/** Props for CategoryDetailPage. */
interface CategoryDetailPageProps {
  /** Raw `id` route param. Parsed and validated before querying. */
  id: string
}

/** Render the protected category detail route.
 * Any authenticated user can view a category's products; only the list
 * page exposes edit/delete, which stay ADMIN-gated there.
 * @param props Route id param
 * @returns Category detail route content
 */
export default function CategoryDetailPage({ id }: CategoryDetailPageProps): React.JSX.Element {
  return (
    <ProtectedRoute>
      <CategoryDetailContent id={id} />
    </ProtectedRoute>
  )
}

/** Read and render one category with its products.
 * @param props Route id param
 * @returns Category detail content
 */
function CategoryDetailContent({ id }: CategoryDetailPageProps): React.JSX.Element {
  const categoryId = Number(id)
  const isValidId = Number.isInteger(categoryId) && categoryId > 0
  const categoryQuery = useCategory(categoryId)
  const notFound = isCategoryNotFound(categoryQuery.error)

  const backAction = (
    <Button asChild size="sm" variant="outline">
      <Link href="/categories">
        <ArrowLeft /> Back to categories
      </Link>
    </Button>
  )

  return (
    <div>
      <Button type="button" variant="ghost" size="sm" asChild className="mb-4">
        <Link href="/categories">
          <ArrowLeft /> Back to categories
        </Link>
      </Button>

      {!isValidId && (
        <EmptyState
          title="Category not found"
          description="No category exists for this link."
          action={backAction}
        />
      )}
      {isValidId && categoryQuery.isPending && <LoadingSpinner label="Loading category" />}
      {isValidId && categoryQuery.isError && notFound && (
        <EmptyState
          title="Category not found"
          description="This category may have been removed."
          action={backAction}
        />
      )}
      {isValidId && categoryQuery.isError && !notFound && (
        <ErrorBanner error={categoryQuery.error} onRetry={() => void categoryQuery.refetch()} />
      )}
      {isValidId && categoryQuery.data && (
        <>
          <PageHeader
            title={categoryQuery.data.category_name}
            description={`${categoryQuery.data.products.length} product(s) in this category.`}
          />

          {categoryQuery.data.products.length === 0 && (
            <EmptyState
              title="No products in this category"
              description="Products added to this category will appear here."
            />
          )}
          {categoryQuery.data.products.length > 0 && (
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="px-4 py-3 font-medium">Product</th>
                    <th className="px-4 py-3 font-medium">Price</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryQuery.data.products.map((product) => (
                    <tr key={product.id} className="border-b last:border-b-0">
                      <td className="px-4 py-3 font-medium">{product.product_name}</td>
                      <td className="px-4 py-3">{formatMoney(product.unit_price)}</td>
                      <td className="px-4 py-3">
                        <span className={product.active ? 'text-emerald-600' : 'text-muted-foreground'}>
                          {product.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}

/**
 * Detect a 404 category lookup without an unsafe cast.
 *
 * WHY: react-tutorial's CategoryDetailPage treats a NOT_FOUND error as a
 * distinct "category not found" empty state with a back link, separate from
 * a generic error banner for transient failures (network, server). This
 * repo's version previously showed the same ErrorBanner for every failure,
 * including a legitimate 404 for a deleted or non-existent category.
 * @param error Unknown TanStack query error
 * @returns True when the error is a 404 NOT_FOUND AppError
 */
function isCategoryNotFound(error: unknown): boolean {
  if (error === null || typeof error !== 'object') return false
  if (!('kind' in error) || error.kind !== 'NOT_FOUND') return false
  if (!('status' in error) || error.status !== 404) return false
  return true
}
