'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  useCreateRoleMutation,
  useUpdateRoleMutation,
} from '@/features/roles/api/useRoleMutations'
import type { RoleResponse } from '@/features/roles/types'
import { useAuthStore } from '@/stores/auth.store'

const roleSchema = z.object({
  role_name: z.string().trim().min(1, 'Role name is required'),
})

type RoleFormValues = z.infer<typeof roleSchema>

/** Props for create/edit role dialog. */
interface RoleFormDialogProps {
  open: boolean
  role: RoleResponse | null
  onClose: () => void
}

/** Render a role create/edit form using RHF and Zod.
 * @param props Dialog state and optional role
 * @returns Controlled role form dialog
 */
export function RoleFormDialog({
  open,
  role,
  onClose,
}: RoleFormDialogProps): React.JSX.Element {
  const createMutation = useCreateRoleMutation()
  const updateMutation = useUpdateRoleMutation()
  const mutation = role ? updateMutation : createMutation
  const [inlineError, setInlineError] = useState('')
  const form = useForm<RoleFormValues>({
    resolver: zodResolver(roleSchema),
    defaultValues: { role_name: role?.role_name ?? '' },
  })

  const onSubmit = (values: RoleFormValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    if (role) {
      updateMutation.mutate({ id: role.id, request: values }, {
        onSuccess: () => {
          if (useAuthStore.getState().token === initiatingToken) onClose()
        },
        onError: (error) => {
          if (useAuthStore.getState().token === initiatingToken) {
            setInlineError(readMutationError(error))
          }
        },
      })
      return
    }
    createMutation.mutate(values, {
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
          <DialogTitle>{role ? 'Edit role' : 'Create role'}</DialogTitle>
          <DialogDescription>
            {role ? 'Update the role name.' : 'Create a role before assigning permissions.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          {inlineError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {inlineError}
            </div>
          )}
          <label className="block space-y-1 text-sm">
            <span>Role name</span>
            <input
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              {...form.register('role_name')}
            />
            {form.formState.errors.role_name && (
              <span className="text-destructive">{form.formState.errors.role_name.message}</span>
            )}
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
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
  return 'Unable to save the role.'
}
