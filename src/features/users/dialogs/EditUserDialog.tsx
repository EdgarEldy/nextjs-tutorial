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
import { useUpdateUserMutation } from '@/features/users/api/useUserMutations'
import type { UserResponse } from '@/features/users/types'
import type { AppError } from '@/types/api'
import { useAuthStore } from '@/stores/auth.store'

const editUserSchema = z.object({
  username: z.string().min(3, 'Username must be 3-50 characters').max(50, 'Username must be 3-50 characters'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
})

type EditUserValues = z.infer<typeof editUserSchema>

/** Props for the administrator profile edit dialog. */
interface EditUserDialogProps {
  open: boolean
  user: UserResponse
  onClose: () => void
}

/**
 * Read an AppError without unsafe casts.
 * @param error Unknown TanStack mutation error
 * @returns Normalized app error or undefined
 */
function readAppError(error: unknown): AppError | undefined {
  if (error === null || typeof error !== 'object') return undefined
  if (!('message' in error) || typeof error.message !== 'string') return undefined
  if (!('kind' in error) || typeof error.kind !== 'string') return undefined
  if (!('status' in error) || typeof error.status !== 'number') return undefined
  const validKinds: AppError['kind'][] = [
    'VALIDATION', 'UNAUTHENTICATED', 'FORBIDDEN', 'NOT_FOUND',
    'CONFLICT', 'BUSINESS_RULE', 'SERVER', 'NETWORK',
  ]
  const kind = validKinds.find((item) => item === error.kind)
  if (!kind) return undefined
  let fieldErrors: Record<string, string> | undefined
  if ('fieldErrors' in error && error.fieldErrors && typeof error.fieldErrors === 'object') {
    fieldErrors = {}
    for (const [field, message] of Object.entries(error.fieldErrors)) {
      if (typeof message === 'string') fieldErrors[field] = message
    }
  }
  return {
    kind,
    status: error.status,
    message: error.message,
    ...(fieldErrors ? { fieldErrors } : {}),
  }
}

/** Render an inline-edit dialog for username and email.
 * @param props Dialog state and selected user
 * @returns Controlled edit dialog
 */
export function EditUserDialog({
  open,
  user,
  onClose,
}: EditUserDialogProps): React.JSX.Element {
  const mutation = useUpdateUserMutation()
  const [inlineError, setInlineError] = useState('')
  const form = useForm<EditUserValues>({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      username: user.username,
      email: user.email,
    },
  })

  const onSubmit = (values: EditUserValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    mutation.mutate({ id: user.id, request: values }, {
      onSuccess: () => {
        if (useAuthStore.getState().token === initiatingToken) onClose()
      },
      onError: (error) => {
        if (useAuthStore.getState().token !== initiatingToken) return
        const appError = readAppError(error)
        if (!appError) {
          setInlineError('Unable to update this user.')
          return
        }
        setInlineError(appError.message)
        if (appError.status === 400 && appError.fieldErrors) {
          for (const [field, message] of Object.entries(appError.fieldErrors)) {
            if (field === 'username' || field === 'email') {
              form.setError(field, { message })
            }
          }
        }
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>Update {user.username}&apos;s profile fields.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          {inlineError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {inlineError}
            </div>
          )}
          {(['username', 'email'] as const).map((name) => (
            <label className="block space-y-1 text-sm" key={name}>
              <span>{name === 'username' ? 'Username' : 'Email'}</span>
              <input
                className="h-10 w-full rounded-md border border-input bg-background px-3"
                type={name === 'email' ? 'email' : 'text'}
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
              {mutation.isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
