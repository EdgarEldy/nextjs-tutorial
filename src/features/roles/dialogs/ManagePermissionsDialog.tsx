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
import { usePermissions } from '@/features/permissions/api/usePermissions'
import {
  buildRolePermissionDiff,
  useUpdateRolePermissionsMutation,
} from '@/features/roles/api/useRoleMutations'
import type { RoleResponse } from '@/features/roles/types'
import { useAuthStore } from '@/stores/auth.store'

/** Props for the assigned-permission management dialog. */
interface ManagePermissionsDialogProps {
  open: boolean
  role: RoleResponse
  onClose: () => void
}

/** Read a mutation error message.
 * @param error Unknown TanStack mutation error
 * @returns User-facing message
 */
function readMutationError(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'message' in error &&
    typeof error.message === 'string') {
    return error.message
  }
  return 'Unable to update permissions.'
}

/** Render one permission diff PATCH dialog with checkbox selections.
 * @param props Dialog state and selected role
 * @returns Controlled permission-management dialog
 */
export function ManagePermissionsDialog({
  open,
  role,
  onClose,
}: ManagePermissionsDialogProps): React.JSX.Element {
  const permissionsQuery = usePermissions({ page: 0, size: 1000 })
  const mutation = useUpdateRolePermissionsMutation()
  const originalIds = role.permissions.map((permission) => permission.id)
  const [selectedIds, setSelectedIds] = useState<number[]>(originalIds)
  const [inlineError, setInlineError] = useState('')

  const diff = buildRolePermissionDiff(originalIds, selectedIds)

  const togglePermission = (id: number): void => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((permissionId) => permissionId !== id)
        : [...current, id],
    )
  }

  const save = (): void => {
    if (!diff) return
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    mutation.mutate({ roleId: role.id, request: diff }, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) onClose()
      },
      onError: (error) => {
        if (useAuthStore.getState().token === initiatingToken) {
          setInlineError(readMutationError(error))
        }
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Manage permissions</DialogTitle>
          <DialogDescription>Change permissions assigned to {role.role_name}.</DialogDescription>
        </DialogHeader>

        {inlineError && (
          <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {inlineError}
          </div>
        )}
        {permissionsQuery.isPending && <LoadingSpinner label="Loading permissions" />}
        {permissionsQuery.isError && (
          <ErrorBanner
            error={permissionsQuery.error}
            onRetry={() => void permissionsQuery.refetch()}
          />
        )}
        {permissionsQuery.data && (
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {permissionsQuery.data.content.length === 0 ? (
              <p className="text-sm text-muted-foreground">No permissions available.</p>
            ) : permissionsQuery.data.content.map((permission) => (
              <label
                key={permission.id}
                className="flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm hover:bg-accent"
              >
                <input
                  type="checkbox"
                  checked={selectedIds.includes(permission.id)}
                  onChange={() => togglePermission(permission.id)}
                  className="h-4 w-4"
                  aria-label={`${permission.resource}:${permission.action}`}
                />
                <span className="font-medium">{permission.resource}:{permission.action}</span>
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
