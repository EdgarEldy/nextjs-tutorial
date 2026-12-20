'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  createCategory,
  deleteCategory,
  updateCategory,
} from '@/features/categories/api/categories.service'
import type { CategoryRequest, CategoryResponse } from '@/features/categories/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/** Create a category and invalidate only the matching session cache.
 * @returns TanStack category creation mutation
 */
export function useCreateCategoryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CategoryRequest) => {
      const session = captureMutationSession()
      return createCategory(request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CategoryResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['categories'],
        () => toast.success('Category created'),
      )
    },
  })
}

/** Update a category name and invalidate only the matching session cache.
 * @returns TanStack category update mutation
 */
export function useUpdateCategoryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: CategoryRequest }) => {
      const session = captureMutationSession()
      return updateCategory(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CategoryResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['categories'],
        () => toast.success('Category updated'),
      )
    },
  })
}

/** Delete a category while keeping inline 422 state in the caller.
 * @returns TanStack category deletion mutation
 */
export function useDeleteCategoryMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deleteCategory(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        ['categories'],
        () => toast.success('Category deleted'),
      )
    },
  })
}
