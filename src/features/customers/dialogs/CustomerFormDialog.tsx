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
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
} from '@/features/customers/api/useCustomerMutations'
import type { CustomerRequest, CustomerResponse } from '@/features/customers/types'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'

/** Telephone format accepted by the backend: an optional leading `+`, then
 * 7-20 digits, parentheses, hyphens or spaces. */
const TELEPHONE_PATTERN = /^\+?[0-9()\-\s]{7,20}$/

const customerSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required'),
  last_name: z.string().trim().min(1, 'Last name is required'),
  telephone: z.string().trim().regex(TELEPHONE_PATTERN, 'Enter a valid telephone number'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email'),
  address: z.string().trim().min(1, 'Address is required'),
})

type CustomerFormValues = z.infer<typeof customerSchema>

/** Props for the create/edit customer dialog. */
interface CustomerFormDialogProps {
  open: boolean
  customer: CustomerResponse | null
  onClose: () => void
}

/**
 * Read an AppError without unsafe casts.
 *
 * WHY: a VALIDATION error's `fieldErrors` should map directly onto the
 * matching React Hook Form field via `setError`, instead of only surfacing
 * a generic banner, matching the category and product form dialogs.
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

/** Render a customer create/edit form using RHF and Zod.
 *
 * On a 422 duplicate-email rejection, the dialog surfaces the backend
 * message inline, flags the `email` field directly and keeps the dialog
 * open with every entered value intact so the user can correct just that
 * field. A 400 response carrying `fieldErrors` maps each entry onto its
 * matching form field the same way. Either way the form is never reset and
 * `onClose` is never called on error, so the entered data stays exactly as
 * typed.
 *
 * @param props Dialog state and optional customer
 * @returns Controlled customer form dialog
 */
export function CustomerFormDialog({
  open,
  customer,
  onClose,
}: CustomerFormDialogProps): React.JSX.Element {
  const createMutation = useCreateCustomerMutation()
  const updateMutation = useUpdateCustomerMutation()
  const mutation = customer ? updateMutation : createMutation
  const [inlineError, setInlineError] = useState('')

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      first_name: customer?.first_name ?? '',
      last_name: customer?.last_name ?? '',
      telephone: customer?.telephone ?? '',
      email: customer?.email ?? '',
      address: customer?.address ?? '',
    },
  })

  const onSubmit = (values: CustomerFormValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')

    const request: CustomerRequest = { ...values }

    const handleSuccess = (): void => {
      if (useAuthStore.getState().token === initiatingToken) onClose()
    }
    const handleError = (error: unknown): void => {
      if (useAuthStore.getState().token !== initiatingToken) return
      applyMutationError(error)
    }

    if (customer) {
      updateMutation.mutate({ id: customer.id, request }, {
        onSuccess: handleSuccess,
        onError: handleError,
      })
      return
    }
    createMutation.mutate(request, { onSuccess: handleSuccess, onError: handleError })
  }

  /**
   * Surface a mutation error as the inline banner and attach it to the
   * matching form field: a 422 duplicate-email rejection always flags
   * `email`, and a 400 response additionally maps any `fieldErrors` entry
   * onto its own field so each renders next to the right input.
   * @param error Unknown TanStack mutation error
   * @returns Nothing
   */
  const applyMutationError = (error: unknown): void => {
    const appError = readAppError(error)
    if (!appError) {
      setInlineError('Unable to save the customer.')
      return
    }
    setInlineError(appError.message)
    if (appError.kind === 'BUSINESS_RULE') {
      form.setError('email', { message: appError.message })
    }
    if (appError.status === 400 && appError.fieldErrors) {
      const fields: (keyof CustomerFormValues)[] = [
        'first_name', 'last_name', 'telephone', 'email', 'address',
      ]
      for (const field of fields) {
        const message = appError.fieldErrors[field]
        if (message) form.setError(field, { message })
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{customer ? 'Edit customer' : 'Create customer'}</DialogTitle>
          <DialogDescription>
            {customer ? 'Update this customer.' : 'Create a customer record.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          {inlineError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {inlineError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1 text-sm">
              <span>First name</span>
              <input
                className="h-10 w-full rounded-md border border-input bg-background px-3"
                {...form.register('first_name')}
              />
              {form.formState.errors.first_name && (
                <span className="text-destructive">{form.formState.errors.first_name.message}</span>
              )}
            </label>

            <label className="block space-y-1 text-sm">
              <span>Last name</span>
              <input
                className="h-10 w-full rounded-md border border-input bg-background px-3"
                {...form.register('last_name')}
              />
              {form.formState.errors.last_name && (
                <span className="text-destructive">{form.formState.errors.last_name.message}</span>
              )}
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span>Telephone</span>
            <input
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              {...form.register('telephone')}
            />
            {form.formState.errors.telephone && (
              <span className="text-destructive">{form.formState.errors.telephone.message}</span>
            )}
          </label>

          <label className="block space-y-1 text-sm">
            <span>Email</span>
            <input
              type="email"
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              {...form.register('email')}
            />
            {form.formState.errors.email && (
              <span className="text-destructive">{form.formState.errors.email.message}</span>
            )}
          </label>

          <label className="block space-y-1 text-sm">
            <span>Address</span>
            <textarea
              rows={3}
              className="w-full rounded-md border border-input bg-background p-3"
              {...form.register('address')}
            />
            {form.formState.errors.address && (
              <span className="text-destructive">{form.formState.errors.address.message}</span>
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
