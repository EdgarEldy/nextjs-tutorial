'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { RoleRoute } from '@/components/auth/RoleRoute'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { usePagination } from '@/hooks/usePagination'
import { usePermissions } from '@/features/permissions/api/usePermissions'
import { useDeletePermissionMutation } from '@/features/permissions/api/usePermissionMutations'
import { PermissionFormDialog } from '@/features/permissions/dialogs/PermissionFormDialog'
import type { PermissionResponse } from '@/features/permissions/types'
import { useAuthStore } from '@/stores/auth.store'

/** Render the protected administrator permissions page.
 * @returns ADMIN-protected permissions route content
 */
export default function PermissionsPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <RoleRoute role="ADMIN">
        <PermissionsContent />
      </RoleRoute>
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
  return 'Unable to complete the permission action.'
}

/** Render permission list and deletion/create dialogs.
 * @returns Interactive permissions page
 */
function PermissionsContent(): React.JSX.Element {
  const pagination = usePagination({ defaultSize: 10 })
  const permissionsQuery = usePermissions(pagination.params)
  const deleteMutation = useDeletePermissionMutation()
  const [formOpen, setFormOpen] = useState(false)
  const [deletePermission, setDeletePermission] = useState<PermissionResponse | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const openDelete = (permission: PermissionResponse): void => {
    setDeleteError('')
    setDeletePermission(permission)
  }

  const confirmDelete = (): void => {
    if (!deletePermission) return
    const initiatingToken = useAuthStore.getState().token
    setDeleteError('')
    deleteMutation.mutate(deletePermission.id, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) setDeletePermission(null)
      },
      onError: (error) => {
        if (useAuthStore.getState().token === initiatingToken) {
          setDeleteError(mutationErrorMessage(error))
        }
      },
    })
  }

  return (
    <div>
      <PageHeader
        title="Permissions"
        description="Create resource and action permissions for role assignment."
        actions={
          <Button type="button" onClick={() => setFormOpen(true)}>
            <Plus /> Create permission
          </Button>
        }
      />

      {permissionsQuery.isPending && <LoadingSpinner label="Loading permissions" />}
      {permissionsQuery.isError && (
        <ErrorBanner
          error={permissionsQuery.error}
          onRetry={() => void permissionsQuery.refetch()}
        />
      )}
      {permissionsQuery.data && permissionsQuery.data.content.length === 0 && (
        <EmptyState
          title="No permissions found"
          description="Create a permission before assigning it to roles."
          action={
            <Button type="button" onClick={() => setFormOpen(true)}>
              <Plus /> Create permission
            </Button>
          }
        />
      )}
      {permissionsQuery.data && permissionsQuery.data.content.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Resource</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {permissionsQuery.data.content.map((permission) => (
                  <tr key={permission.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 font-medium">{permission.resource}</td>
                    <td className="px-4 py-3">{permission.action}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Delete ${permission.resource}:${permission.action}`}
                          title={`Delete ${permission.resource}:${permission.action}`}
                          onClick={() => openDelete(permission)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Page {pagination.page + 1} of {Math.max(permissionsQuery.data.totalPages, 1)}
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
                disabled={pagination.page + 1 >= permissionsQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <PermissionFormDialog open onClose={() => setFormOpen(false)} />
      )}
      {deletePermission && (
        <ConfirmDialog
          open
          title="Delete permission"
          description={`Delete ${deletePermission.resource}:${deletePermission.action}? Permissions assigned to roles cannot be deleted.`}
          confirmLabel="Delete"
          destructive
          isPending={deleteMutation.isPending}
          error={deleteError}
          onClose={() => setDeletePermission(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  )
}
