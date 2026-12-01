'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useResetPasswordMutation } from '@/features/auth/api/useAuthMutations'
import type { AppError } from '@/types/api'

const resetSchema = z.object({
  new_password: z.string().min(1, 'New password is required'),
  confirm_password: z.string().min(1, 'Confirm password is required'),
}).refine((values) => values.new_password === values.confirm_password, {
  path: ['confirm_password'],
  message: 'Passwords must match',
})

type ResetFormValues = z.infer<typeof resetSchema>

/**
 * Render reset-password form with token from the URL query string.
 * WHY reset tokens belong in URL query parameters rather than form state.
 * @returns Reset-password page
 */
export default function ResetPasswordPage(): React.JSX.Element {
  const router = useRouter()
  const searchParams = useSearchParams()
  const mutation = useResetPasswordMutation()
  const [inlineError, setInlineError] = useState('')
  const token = searchParams.get('token')
  const form = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { new_password: '', confirm_password: '' },
  })

  const onSubmit = (values: ResetFormValues): void => {
    setInlineError('')
    if (!token) {
      setInlineError('Reset token is missing or invalid.')
      return
    }
    mutation.mutate({ token, request: values }, {
      onSuccess: () => router.replace('/login'),
      onError: (error) => {
        const appError = error as unknown as AppError
        if (appError.status === 400) setInlineError(appError.message)
      },
    })
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
      <div><h1 className="text-2xl font-bold">Reset password</h1></div>
      {inlineError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{inlineError}</div>}
      {(['new_password', 'confirm_password'] as const).map((name) => (
        <label className="block space-y-1 text-sm" key={name}>
          <span>{name === 'new_password' ? 'New password' : 'Confirm password'}</span>
          <input className="h-10 w-full rounded-md border border-input px-3" type="password" {...form.register(name)} />
          {form.formState.errors[name] && <span className="text-destructive">{form.formState.errors[name]?.message}</span>}
        </label>
      ))}
      <Button className="w-full" type="submit" disabled={mutation.isPending || !token}>{mutation.isPending ? 'Resetting...' : 'Reset password'}</Button>
      <div className="text-center text-sm"><Link className="text-primary" href="/login">Back to sign in</Link></div>
    </form>
  )
}
