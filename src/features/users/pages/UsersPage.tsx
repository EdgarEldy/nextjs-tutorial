'use client'

import { useState } from 'react'
import { LockKeyhole, Pencil, ShieldCheck, Trash2, UnlockKeyhole } from 'lucide-react'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { RoleRoute } from '@/components/auth/RoleRoute'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { PageHeader } from '@/components/ui/PageHeader'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { usePagination } from '@/hooks/usePagination'
import { useUsers } from '@/features/users/api/useUsers'
import {
  useDeleteUserMutation,
  useLockUserMutation,
  useUnlockUserMutation,
} from '@/features/users/api/useUserMutations'
import { EditUserDialog } from '@/features/users/dialogs/EditUserDialog'
import { ManageRolesDialog } from '@/features/users/dialogs/ManageRolesDialog'
import type { UserResponse } from '@/features/users/types'
import { useAuthStore } from '@/stores/auth.store'

/** Render the protected administrator users page.
 * @returns ADMIN-protected users route content
 */
export default function UsersPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <RoleRoute role="ADMIN">
        <UsersContent />
      </RoleRoute>
    </ProtectedRoute>
  )
}

/** Read a mutation error message without unsafe casts.
 * @param error Unknown TanStack mutation error
 * @returns User-facing message
 */
function mutationErrorMessage(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'message' in error &&
    typeof error.message === 'string') {
    return error.message
  }
  return 'Unable to complete the user action.'
}

/** Render user list, account actions and management dialogs.
 * @returns Interactive users page
 */
function UsersContent(): React.JSX.Element {
  const { currentUser, claims } = useAuth()
  const pagination = usePagination({ defaultSize: 10 })
  const usersQuery = useUsers(pagination.params)
  const lockMutation = useLockUserMutation()
  const unlockMutation = useUnlockUserMutation()
  const deleteMutation = useDeleteUserMutation()
  const [editUser, setEditUser] = useState<UserResponse | null>(null)
  const [rolesUser, setRolesUser] = useState<UserResponse | null>(null)
  const [lockUser, setLockUser] = useState<UserResponse | null>(null)
  const [deleteUser, setDeleteUser] = useState<UserResponse | null>(null)
  const [lockError, setLockError] = useState('')
  const [deleteError, setDeleteError] = useState('')

  const openLock = (user: UserResponse): void => {
    setLockError('')
    setLockUser(user)
  }

  const openDelete = (user: UserResponse): void => {
    setDeleteError('')
    setDeleteUser(user)
  }

  const confirmLock = (): void => {
    if (!lockUser) return
    const initiatingToken = useAuthStore.getState().token
    setLockError('')
    lockMutation.mutate(lockUser.id, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) setLockUser(null)
      },
      onError: (error) => {
        if (useAuthStore.getState().token === initiatingToken) {
          setLockError(mutationErrorMessage(error))
        }
      },
    })
  }

  const confirmDelete = (): void => {
    if (!deleteUser) return
    const initiatingToken = useAuthStore.getState().token
    setDeleteError('')
    deleteMutation.mutate(deleteUser.id, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) setDeleteUser(null)
      },
      onError: (error) => {
        if (useAuthStore.getState().token === initiatingToken) {
          setDeleteError(mutationErrorMessage(error))
        }
      },
    })
  }

  const unlock = (user: UserResponse): void => {
    unlockMutation.mutate(user.id)
  }

  const ownAccount = (user: UserResponse): boolean =>
    currentUser?.id === user.id || claims?.sub === user.username

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage administrator-visible accounts, access and assigned roles."
      />

      {usersQuery.isPending && <LoadingSpinner label="Loading users" />}
      {usersQuery.isError && (
        <ErrorBanner error={usersQuery.error} onRetry={() => void usersQuery.refetch()} />
      )}
      {usersQuery.data && usersQuery.data.content.length === 0 && (
        <EmptyState
          title="No users found"
          description="There are no user accounts in this page."
        />
      )}
      {usersQuery.data && usersQuery.data.content.length > 0 && (
        <>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b bg-muted/40">
                <tr>
                  <th className="px-4 py-3 font-medium">User</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Roles</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {usersQuery.data.content.map((user) => (
                  <tr key={user.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3">
                      <div className="font-medium">{user.first_name} {user.last_name}</div>
                      <div className="text-xs text-muted-foreground">@{user.username}</div>
                    </td>
                    <td className="px-4 py-3">{user.email}</td>
                    <td className="px-4 py-3">
                      {user.roles.map((role) => role.role_name).join(', ') || 'None'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={user.account_locked ? 'text-destructive' : 'text-emerald-600'}>
                        {user.account_locked ? 'Locked' : user.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Edit ${user.username}`}
                          title={`Edit ${user.username}`}
                          onClick={() => setEditUser(user)}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Manage roles for ${user.username}`}
                          title={`Manage roles for ${user.username}`}
                          onClick={() => setRolesUser(user)}
                        >
                          <ShieldCheck />
                        </Button>
                        {user.account_locked ? (
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Unlock ${user.username}`}
                            title={`Unlock ${user.username}`}
                            onClick={() => unlock(user)}
                            disabled={unlockMutation.isPending}
                          >
                            <UnlockKeyhole />
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="icon-xs"
                            variant="ghost"
                            aria-label={`Lock ${user.username}`}
                            title={`Lock ${user.username}`}
                            onClick={() => openLock(user)}
                            disabled={ownAccount(user)}
                          >
                            <LockKeyhole />
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="icon-xs"
                          variant="ghost"
                          aria-label={`Delete ${user.username}`}
                          title={`Delete ${user.username}`}
                          onClick={() => openDelete(user)}
                          disabled={ownAccount(user)}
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
              Page {pagination.page + 1} of {Math.max(usersQuery.data.totalPages, 1)}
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
                disabled={pagination.page + 1 >= usersQuery.data.totalPages}
                onClick={() => pagination.setPage(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {editUser && (
        <EditUserDialog
          key={`edit-${editUser.id}`}
          open
          user={editUser}
          onClose={() => setEditUser(null)}
        />
      )}
      {rolesUser && (
        <ManageRolesDialog
          key={`roles-${rolesUser.id}`}
          open
          user={rolesUser}
          onClose={() => setRolesUser(null)}
        />
      )}
      {lockUser && (
        <ConfirmDialog
          open
          title="Lock account"
          description={`Lock ${lockUser.username}? The account will no longer be able to sign in.`}
          confirmLabel="Lock account"
          destructive
          isPending={lockMutation.isPending}
          error={lockError}
          onClose={() => setLockUser(null)}
          onConfirm={confirmLock}
        />
      )}
      {deleteUser && (
        <ConfirmDialog
          open
          title="Delete user"
          description={`Delete ${deleteUser.username}? This action cannot be undone.`}
          confirmLabel="Delete"
          destructive
          isPending={deleteMutation.isPending}
          error={deleteError}
          onClose={() => setDeleteUser(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  )
}
