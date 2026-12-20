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
import { useCategoryOptions } from '@/features/categories/api/useCategories'
import { getProduct } from '@/features/products/api/products.service'
import {
  useCreateProductMutation,
  useUpdateProductMutation,
} from '@/features/products/api/useProductMutations'
import type { ProductRequest, ProductResponse } from '@/features/products/types'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'

const productSchema = z.object({
  category_id: z.coerce.number().int().positive('Select a category'),
  product_name: z.string().trim().min(1, 'Product name is required'),
  unit_price: z.coerce.number().positive('Unit price must be greater than 0'),
  description: z.string().trim().optional(),
})

/** Raw field values as React Hook Form sees them before Zod coercion (e.g.
 * `category_id` and `unit_price` arrive as strings from `<select>`/`<input>`
 * elements until `z.coerce.number()` converts them on submit). */
type ProductFormInput = z.input<typeof productSchema>
/** Validated, coerced field values passed to `onSubmit`. */
type ProductFormValues = z.output<typeof productSchema>

/** Props for the create/edit product dialog. */
interface ProductFormDialogProps {
  open: boolean
  product: ProductResponse | null
  onClose: () => void
}

/** Render a product create/edit form using RHF and Zod.
 *
 * The category select is backed by `useCategoryOptions()` so it always
 * offers the full, unpaginated category list rather than a single page.
 * On a 409 conflict (the product changed elsewhere since it was loaded),
 * the dialog offers a "Reload" action that fetches the latest product and
 * resets the form instead of letting the user resubmit a stale payload.
 *
 * @param props Dialog state and optional product
 * @returns Controlled product form dialog
 */
export function ProductFormDialog({
  open,
  product,
  onClose,
}: ProductFormDialogProps): React.JSX.Element {
  const categoryOptionsQuery = useCategoryOptions()
  const createMutation = useCreateProductMutation()
  const updateMutation = useUpdateProductMutation()
  const mutation = product ? updateMutation : createMutation
  const [inlineError, setInlineError] = useState('')
  const [isConflict, setIsConflict] = useState(false)
  const [isReloading, setIsReloading] = useState(false)

  const form = useForm<ProductFormInput, unknown, ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      category_id: product?.category_id ?? 0,
      product_name: product?.product_name ?? '',
      unit_price: product?.unit_price ?? 0,
      description: product?.description ?? '',
    },
  })

  const onSubmit = (values: ProductFormValues): void => {
    const initiatingToken = useAuthStore.getState().token
    setInlineError('')
    setIsConflict(false)

    const request: ProductRequest = {
      category_id: values.category_id,
      product_name: values.product_name,
      unit_price: values.unit_price,
      ...(values.description ? { description: values.description } : {}),
    }

    const handleSuccess = (): void => {
      if (useAuthStore.getState().token === initiatingToken) onClose()
    }
    const handleError = (error: unknown): void => {
      if (useAuthStore.getState().token !== initiatingToken) return
      applyMutationError(error)
    }

    if (product) {
      updateMutation.mutate({ id: product.id, request }, {
        onSuccess: handleSuccess,
        onError: handleError,
      })
      return
    }
    createMutation.mutate(request, { onSuccess: handleSuccess, onError: handleError })
  }

  /**
   * Surface a mutation error as the inline banner, flag a 409 conflict for
   * the Reload action, and -- when the backend returned a 400 `fieldErrors`
   * entry for one of this form's fields -- attach it to that field so it
   * renders next to the input instead of only in the banner.
   * @param error Unknown TanStack mutation error
   * @returns Nothing
   */
  const applyMutationError = (error: unknown): void => {
    const appError = readAppError(error)
    if (!appError) {
      setInlineError('Unable to save the product.')
      setIsConflict(false)
      return
    }
    setInlineError(appError.message)
    setIsConflict(appError.kind === 'CONFLICT')
    if (appError.status === 400 && appError.fieldErrors) {
      const fields: (keyof ProductFormInput)[] = [
        'category_id', 'product_name', 'unit_price', 'description',
      ]
      for (const field of fields) {
        const message = appError.fieldErrors[field]
        if (message) form.setError(field, { message })
      }
    }
  }

  /** Fetch the latest product data after a 409 conflict and reset the form
   * with it, instead of letting the user resubmit the stale payload. */
  const reloadLatest = async (): Promise<void> => {
    if (!product) return
    setIsReloading(true)
    try {
      const fresh = await getProduct(product.id)
      form.reset({
        category_id: fresh.category_id,
        product_name: fresh.product_name,
        unit_price: fresh.unit_price,
        description: fresh.description,
      })
      setIsConflict(false)
      setInlineError('')
    } catch {
      setInlineError('Unable to reload the latest product data.')
    } finally {
      setIsReloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product ? 'Edit product' : 'Create product'}</DialogTitle>
          <DialogDescription>
            {product ? 'Update this product.' : 'Create a product and assign it to a category.'}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          {inlineError && (
            <div role="alert" className="space-y-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              <p>{inlineError}</p>
              {isConflict && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void reloadLatest()}
                  disabled={isReloading}
                >
                  {isReloading ? 'Reloading...' : 'Reload'}
                </Button>
              )}
            </div>
          )}

          <label className="block space-y-1 text-sm">
            <span>Category</span>
            {categoryOptionsQuery.isError && (
              <span className="block text-destructive">Unable to load categories.</span>
            )}
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              disabled={categoryOptionsQuery.isPending}
              {...form.register('category_id')}
            >
              <option value="">Choose a category</option>
              {categoryOptionsQuery.data?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.category_name}
                </option>
              ))}
            </select>
            {form.formState.errors.category_id && (
              <span className="text-destructive">{form.formState.errors.category_id.message}</span>
            )}
          </label>

          <label className="block space-y-1 text-sm">
            <span>Product name</span>
            <input
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              {...form.register('product_name')}
            />
            {form.formState.errors.product_name && (
              <span className="text-destructive">{form.formState.errors.product_name.message}</span>
            )}
          </label>

          <label className="block space-y-1 text-sm">
            <span>Unit price</span>
            <input
              type="number"
              min="0"
              step="0.01"
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              {...form.register('unit_price')}
            />
            {form.formState.errors.unit_price && (
              <span className="text-destructive">{form.formState.errors.unit_price.message}</span>
            )}
          </label>

          <label className="block space-y-1 text-sm">
            <span>Description</span>
            <textarea
              rows={3}
              className="w-full rounded-md border border-input bg-background p-3"
              {...form.register('description')}
            />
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

/**
 * Read an AppError without an unsafe cast.
 * @param error Unknown TanStack mutation error
 * @returns Normalized app error, or undefined when the shape does not match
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
