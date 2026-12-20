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
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
} from '@/features/categories/api/useCategoryMutations'
import type { CategoryResponse } from '@/features/categories/types'
import type { AppError } from '@/types/api'
import { useAuthStore } from '@/stores/auth.store'

const categorySchema = z.object({
  category_name: z.string().trim().min(1, 'Category name is required'),
})

type CategoryFormValues = z.infer<typeof categorySchema>

/** Props for create/edit category dialog. */
interface CategoryFormDialogProps {
  open: boolean
  category: CategoryResponse | null
  onClose: () => void
}

/**
 * Read an AppError without unsafe casts.
 *
 * WHY: react-tutorial's CategoryFormDialog maps a VALIDATION error's
 * `fieldErrors` directly onto the matching React Hook Form field via
 * `setError`, instead of only surfacing a generic banner. This repo's own
 * EditUserDialog follows the same pattern; CategoryFormDialog previously
 * diverged from both by dropping fieldErrors on the floor.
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

/** Render a category create/edit form using RHF and Zod.
 * @param props Dialog state and optional category
 * @returns Controlled category form dialog
 */
export function CategoryFormDialog({
  open,
  category,
  onClose,
}: CategoryFormDialogProps): React.JSX.Element {
  const createMutation = useCreateCategoryMutation()
  const updateMutation = useUpdateCategoryMutation()
  const mutation = category ? updateMutation : createMutation
  const [inlineError, setInlineError] = useState('')
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { category_name: category?.category_name ?? '' },
  })

  const onSubmit = (values: CategoryFormValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    if (category) {
      updateMutation.mutate({ id: category.id, request: values }, {
        onSuccess: () => {
          if (useAuthStore.getState().token === initiatingToken) onClose()
        },
        onError: (error) => {
          if (useAuthStore.getState().token === initiatingToken) {
            applyMutationError(error)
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
          applyMutationError(error)
        }
      },
    })
  }

  /**
   * Surface a mutation error as the inline banner and, when the backend
   * returned a 400 `fieldErrors` entry for `category_name`, also attach it
   * to the form field so it renders next to the input.
   * @param error Unknown TanStack mutation error
   * @returns Nothing
   */
  const applyMutationError = (error: unknown): void => {
    const appError = readAppError(error)
    if (!appError) {
      setInlineError('Unable to save the category.')
      return
    }
    setInlineError(appError.message)
    if (appError.status === 400 && appError.fieldErrors?.category_name) {
      form.setError('category_name', { message: appError.fieldErrors.category_name })
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{category ? 'Edit category' : 'Create category'}</DialogTitle>
          <DialogDescription>
            {category ? 'Update the category name.' : 'Create a category to organize products.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          {inlineError && (
            <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {inlineError}
            </div>
          )}
          <label className="block space-y-1 text-sm">
            <span>Category name</span>
            <input
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              {...form.register('category_name')}
            />
            {form.formState.errors.category_name && (
              <span className="text-destructive">{form.formState.errors.category_name.message}</span>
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
