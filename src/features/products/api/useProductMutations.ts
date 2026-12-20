'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  createProduct,
  deleteProduct,
  updateProduct,
} from '@/features/products/api/products.service'
import type { ProductRequest, ProductResponse } from '@/features/products/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/** Resource prefixes to invalidate after a product mutation.
 * Category detail pages embed their products, so a product create, update
 * or delete must also refresh any cached category detail that lists it.
 */
const INVALIDATED_RESOURCES = ['products', 'categories']

/** Create a product and invalidate only the matching session cache.
 * The backend returns a 404 (`AppError.kind === 'NOT_FOUND'`) when
 * `category_id` does not reference an existing category; the caller
 * surfaces `mutation.error.message` inline.
 * @returns TanStack product creation mutation
 */
export function useCreateProductMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: ProductRequest) => {
      const session = captureMutationSession()
      return createProduct(request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<ProductResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        INVALIDATED_RESOURCES,
        () => toast.success('Product created'),
      )
    },
  })
}

/** Update a product and invalidate only the matching session cache.
 * The backend returns a 409 (`AppError.kind === 'CONFLICT'`) when the
 * product was changed elsewhere since it was loaded; `ProductFormDialog`
 * surfaces this and offers a reload instead of resubmitting the stale
 * payload.
 * @returns TanStack product update mutation
 */
export function useUpdateProductMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: ProductRequest }) => {
      const session = captureMutationSession()
      return updateProduct(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<ProductResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        INVALIDATED_RESOURCES,
        () => toast.success('Product updated'),
      )
    },
  })
}

/** Delete a product while keeping inline error state in the caller.
 * @returns TanStack product deletion mutation
 */
export function useDeleteProductMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deleteProduct(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        INVALIDATED_RESOURCES,
        () => toast.success('Product deleted'),
      )
    },
  })
}
