'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ErrorBanner } from '@/components/ui/ErrorBanner'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useRoles } from '@/features/roles/api/useRoles'
import {
  buildUserRoleDiff,
  useUpdateUserRolesMutation,
} from '@/features/users/api/useUserMutations'
import type { UserResponse } from '@/features/users/types'
import { useAuthStore } from '@/stores/auth.store'

/** Props for the assigned-role management dialog. */
interface ManageRolesDialogProps {
  open: boolean
  user: UserResponse
  onClose: () => void
}

/** Read a mutation error message without unsafe casts.
 * @param error Unknown mutation error
 * @returns User-facing message
 */
function mutationErrorMessage(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'message' in error &&
    typeof error.message === 'string') {
    return error.message
  }
  return 'Unable to update roles.'
}

/** Render a checkbox dialog that sends one role add/remove PATCH.
 * @param props Dialog state and selected user
 * @returns Controlled role-management dialog
 */
export function ManageRolesDialog({
  open,
  user,
  onClose,
}: ManageRolesDialogProps): React.JSX.Element {
  const rolesQuery = useRoles({ page: 0, size: 1000 })
  const mutation = useUpdateUserRolesMutation()
  const originalIds = user.roles.map((role) => role.id)
  const [selectedIds, setSelectedIds] = useState<number[]>(originalIds)
  const [inlineError, setInlineError] = useState('')

  const diff = buildUserRoleDiff(originalIds, selectedIds)

  const toggleRole = (id: number): void => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((roleId) => roleId !== id)
        : [...current, id],
    )
  }

  const save = (): void => {
    if (!diff) return
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    mutation.mutate({ id: user.id, request: diff }, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) onClose()
      },
      onError: (error) => {
        if (useAuthStore.getState().token === initiatingToken) {
          setInlineError(mutationErrorMessage(error))
        }
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Manage roles</DialogTitle>
          <DialogDescription>Change assigned roles for {user.username}.</DialogDescription>
        </DialogHeader>

        {inlineError && (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {inlineError}
          </div>
        )}
        {rolesQuery.isPending && <LoadingSpinner label="Loading roles" />}
        {rolesQuery.isError && (
          <ErrorBanner
            error={rolesQuery.error}
            onRetry={() => void rolesQuery.refetch()}
          />
        )}
        {rolesQuery.data && (
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {rolesQuery.data.content.length === 0 ? (
              <p className="text-sm text-muted-foreground">No roles available.</p>
            ) : rolesQuery.data.content.map((role) => (
              <label
                key={role.id}
                className="flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm hover:bg-accent"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(role.id)}
                  onChange={() => toggleRole(role.id)}
                  className="h-4 w-4"
                />
                <span className="font-medium">{role.role_name}</span>
              </label>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="button" onClick={save} disabled={!diff || mutation.isPending}>
            {mutation.isPending ? 'Saving...' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
