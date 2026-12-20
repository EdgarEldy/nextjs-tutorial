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
import { useCreatePermissionMutation } from '@/features/permissions/api/usePermissionMutations'
import { useAuthStore } from '@/stores/auth.store'

const permissionSchema = z.object({
  resource: z.string().trim().min(1, 'Resource is required'),
  action: z.string().trim().min(1, 'Action is required'),
})

type PermissionFormValues = z.infer<typeof permissionSchema>

/** Props for the permission creation dialog. */
interface PermissionFormDialogProps {
  open: boolean
  onClose: () => void
}

/** Render the permission create form using RHF and Zod.
 * @param props Dialog state
 * @returns Controlled permission form dialog
 */
export function PermissionFormDialog({
  open,
  onClose,
}: PermissionFormDialogProps): React.JSX.Element {
  const mutation = useCreatePermissionMutation()
  const [inlineError, setInlineError] = useState('')
  const form = useForm<PermissionFormValues>({
    resolver: zodResolver(permissionSchema),
    defaultValues: { resource: '', action: '' },
  })

  const onSubmit = (values: PermissionFormValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    mutation.mutate(values, {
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
          <DialogTitle>Create permission</DialogTitle>
          <DialogDescription>Add a resource and action pair.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          {inlineError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {inlineError}
            </div>
          )}
          {(['resource', 'action'] as const).map((name) => (
            <label className="block space-y-1 text-sm" key={name}>
              <span>{name === 'resource' ? 'Resource' : 'Action'}</span>
              <input
                className="h-10 w-full rounded-md border border-input bg-background px-3"
                {...form.register(name)}
              />
              {form.formState.errors[name] && (
                <span className="text-destructive">{form.formState.errors[name]?.message}</span>
              )}
            </label>
          ))}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Creating...' : 'Create'}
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
  return 'Unable to save the permission.'
}
