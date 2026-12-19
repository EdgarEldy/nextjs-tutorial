'use client'

import { useState } from 'react'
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
import { useCategories } from '@/features/categories/api/useCategories'
import { useDeleteCategoryMutation } from '@/features/categories/api/useCategoryMutations'
import { CategoryFormDialog } from '@/features/categories/dialogs/CategoryFormDialog'
import type { CategoryResponse } from '@/features/categories/types'
import { useAuthStore } from '@/stores/auth.store'

/** Render the protected categories page.
 * Any authenticated user can browse; create, edit and delete are gated by
 * HasRole('ADMIN') below, matching "administrators manage their records".
 * @returns Categories route content
 */
export default function CategoriesPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <CategoriesContent />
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
  return 'Unable to complete the category action.'
}

/** Render category list, forms and row actions.
 * @returns Interactive categories page
 */
function CategoriesContent(): React.JSX.Element {
  const pagination = usePagination({ defaultSize: 10 })
  const categoriesQuery = useCategories(pagination.params)
  const deleteMutation = useDeleteCategoryMutation()
  const [formCategory, setFormCategory] = useState<CategoryResponse | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CategoryResponse | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const openCreate = (): void => {
    setFormCategory(null)
    setFormOpen(true)
  }

  const openEdit = (category: CategoryResponse): void => {
    setFormCategory(category)
    setFormOpen(true)
  }

  const openDelete = (category: CategoryResponse): void => {
    setDeleteError('')
    setDeleteTarget(category)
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
          // Keep the row visible: the backend rejected deletion with a 422
          // because this category still has products.
          setDeleteError(mutationErrorMessage(error))
        }
      },
    })
  }

  const createAction = (
    <HasRole role="ADMIN">
      <Button type="button" onClick={openCreate}>
        <Plus /> Create category
      </Button>
    </HasRole>
  )

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Browse product categories. Administrators manage category records."
        actions={createAction}
      />

      {categoriesQuery.isPending && <LoadingSpinner label="Loading categories" />}
      {categoriesQuery.isError && (
        <ErrorBanner error={categoriesQuery.error} onRetry={() => void categoriesQuery.refetch()} />
      )}
      {categoriesQuery.data && categoriesQuery.data.content.length === 0 && (
        <EmptyState
          title="No categories found"
          description="Create a category to start organizing products."
          action={createAction}
        />
      )}
      {categoriesQuery.data && categoriesQuery.data.content.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categoriesQuery.data.content.map((category) => (
                  <tr key={category.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 font-medium">
                      <Link href={`/categories/${category.id}`} className="hover:underline">
                        {category.category_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          asChild
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`View ${category.category_name}`}
                          title={`View ${category.category_name}`}
                        >
                          <Link href={`/categories/${category.id}`}>
                            <Eye />
                          </Link>
                        </Button>
                        <HasRole role="ADMIN">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Edit ${category.category_name}`}
                            title={`Edit ${category.category_name}`}
                            onClick={() => openEdit(category)}
                          >
                            <Pencil />
                          </Button>
                        </HasRole>
                        <HasRole role="ADMIN">
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Delete ${category.category_name}`}
                            title={`Delete ${category.category_name}`}
                            onClick={() => openDelete(category)}
                          >
                            <Trash2 />
                          </Button>
                        </HasRole>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page + 1} of {Math.max(categoriesQuery.data.totalPages, 1)}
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
                disabled={pagination.page + 1 >= categoriesQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <CategoryFormDialog
          key={formCategory ? `category-${formCategory.id}` : 'category-create'}
          open
          category={formCategory}
          onClose={() => setFormOpen(false)}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          open
          title="Delete category"
          description={`Delete ${deleteTarget.category_name}? Categories with products cannot be deleted.`}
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
