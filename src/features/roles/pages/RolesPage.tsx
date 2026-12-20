'use client'

import { useState } from 'react'
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { RoleRoute } from '@/components/auth/RoleRoute'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { usePagination } from '@/hooks/usePagination'
import { useRoles } from '@/features/roles/api/useRoles'
import { useDeleteRoleMutation } from '@/features/roles/api/useRoleMutations'
import { ManagePermissionsDialog } from '@/features/roles/dialogs/ManagePermissionsDialog'
import { RoleFormDialog } from '@/features/roles/dialogs/RoleFormDialog'
import type { RoleResponse } from '@/features/roles/types'
import { useAuthStore } from '@/stores/auth.store'

/** Render the protected administrator roles page.
 * @returns ADMIN-protected roles route content
 */
export default function RolesPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <RoleRoute role="ADMIN">
        <RolesContent />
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
  return 'Unable to complete the role action.'
}

/** Render role list, forms and permission assignment dialog.
 * @returns Interactive roles page
 */
function RolesContent(): React.JSX.Element {
  const pagination = usePagination({ defaultSize: 10 })
  const rolesQuery = useRoles(pagination.params)
  const deleteMutation = useDeleteRoleMutation()
  const [formRole, setFormRole] = useState<RoleResponse | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [permissionsRole, setPermissionsRole] = useState<RoleResponse | null>(null)
  const [deleteRole, setDeleteRole] = useState<RoleResponse | null>(null)
  const [deleteError, setDeleteError] = useState('')

  const openCreate = (): void => {
    setFormRole(null)
    setFormOpen(true)
  }

  const openEdit = (role: RoleResponse): void => {
    setFormRole(role)
    setFormOpen(true)
  }

  const openDelete = (role: RoleResponse): void => {
    setDeleteError('')
    setDeleteRole(role)
  }

  const confirmDelete = (): void => {
    if (!deleteRole) return
    const initiatingToken = useAuthStore.getState().token
    setDeleteError('')
    deleteMutation.mutate(deleteRole.id, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) setDeleteRole(null)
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
        title="Roles"
        description="Create roles and assign permission sets."
        actions={
          <Button type="button" onClick={openCreate}>
            <Plus /> Create role
          </Button>
        }
      />

      {rolesQuery.isPending && <LoadingSpinner label="Loading roles" />}
      {rolesQuery.isError && (
        <ErrorBanner error={rolesQuery.error} onRetry={() => void rolesQuery.refetch()} />
      )}
      {rolesQuery.data && rolesQuery.data.content.length === 0 && (
        <EmptyState
          title="No roles found"
          description="Create a role to begin assigning permissions."
          action={<Button type="button" onClick={openCreate}><Plus /> Create role</Button>}
        />
      )}
      {rolesQuery.data && rolesQuery.data.content.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Permissions</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rolesQuery.data.content.map((role) => (
                  <tr key={role.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3 font-medium">{role.role_name}</td>
                    <td className="px-4 py-3">
                      {role.permissions.length === 0
                        ? 'None'
                        : role.permissions
                          .map((permission) => `${permission.resource}:${permission.action}`)
                          .join(', ')}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Edit ${role.role_name}`}
                          title={`Edit ${role.role_name}`}
                          onClick={() => openEdit(role)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Manage permissions for ${role.role_name}`}
                          title={`Manage permissions for ${role.role_name}`}
                          onClick={() => setPermissionsRole(role)}
                        >
                          <ShieldCheck />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Delete ${role.role_name}`}
                          title={`Delete ${role.role_name}`}
                          onClick={() => openDelete(role)}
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
              Page {pagination.page + 1} of {Math.max(rolesQuery.data.totalPages, 1)}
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
                disabled={pagination.page + 1 >= rolesQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {formOpen && (
        <RoleFormDialog
          key={formRole ? `role-${formRole.id}` : 'role-create'}
          open
          role={formRole}
          onClose={() => setFormOpen(false)}
        />
      )}
      {permissionsRole && (
        <ManagePermissionsDialog
          key={`permissions-${permissionsRole.id}`}
          open
          role={permissionsRole}
          onClose={() => setPermissionsRole(null)}
        />
      )}
      {deleteRole && (
        <ConfirmDialog
          open
          title="Delete role"
          description={`Delete ${deleteRole.role_name}? Roles assigned to users cannot be deleted.`}
          confirmLabel="Delete"
          destructive
          isPending={deleteMutation.isPending}
          error={deleteError}
          onClose={() => setDeleteRole(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  )
}
