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

/** Read a mutation error message.
 * @param error Unknown TanStack mutation error
 * @returns User-facing message
 */
function readMutationError(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'message' in error &&
    typeof error.message === 'string') {
    return error.message
  }
  return 'Unable to save the category.'
}
