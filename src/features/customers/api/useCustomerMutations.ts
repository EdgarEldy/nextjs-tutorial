'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  createCustomer,
  deleteCustomer,
  updateCustomer,
} from '@/features/customers/api/customers.service'
import type { CustomerRequest, CustomerResponse } from '@/features/customers/types'
import {
  captureMutationSession,
  runSessionGuardedSuccess,
  type MutationSessionSnapshot,
} from '@/lib/session-mutation'

interface TokenGuardedResult<T> {
  value: T
  session: MutationSessionSnapshot
}

/** Resource prefixes to invalidate after a customer mutation. */
const INVALIDATED_RESOURCES = ['customers']

/** Create a customer and invalidate only the matching session cache.
 * The backend returns a 422 (`AppError.kind === 'BUSINESS_RULE'`) when the
 * email is already used by another customer; `CustomerFormDialog` surfaces
 * this inline on the `email` field and keeps the dialog open with the
 * entered data intact instead of closing it.
 * @returns TanStack customer creation mutation
 */
export function useCreateCustomerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: CustomerRequest) => {
      const session = captureMutationSession()
      return createCustomer(request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CustomerResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        INVALIDATED_RESOURCES,
        () => toast.success('Customer created'),
      )
    },
  })
}

/** Update a customer and invalidate only the matching session cache.
 * @returns TanStack customer update mutation
 */
export function useUpdateCustomerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, request }: { id: number; request: CustomerRequest }) => {
      const session = captureMutationSession()
      return updateCustomer(id, request).then((value) => ({ value, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<CustomerResponse>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        INVALIDATED_RESOURCES,
        () => toast.success('Customer updated'),
      )
    },
  })
}

/** Delete a customer while keeping inline error state in the caller.
 * @returns TanStack customer deletion mutation
 */
export function useDeleteCustomerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => {
      const session = captureMutationSession()
      return deleteCustomer(id).then(() => ({ value: id, session }))
    },
    onSuccess: ({ session }: TokenGuardedResult<number>) => {
      runSessionGuardedSuccess(
        queryClient,
        session,
        INVALIDATED_RESOURCES,
        () => toast.success('Customer deleted'),
      )
    },
  })
}
