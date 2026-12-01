'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useActivateMutation } from '@/features/auth/api/useAuthMutations'
import type { AppError } from '@/types/api'

const activateSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  activation_code: z.string().regex(/^\d{6}$/, 'Activation code must be exactly 6 digits'),
})

type ActivateFormValues = z.infer<typeof activateSchema>

/**
 * Render OTP activation and inline invalid-code feedback.
 * WHY activation errors must remain visible while the form stays usable.
 * @returns Account activation page
 */
export default function ActivateAccountPage(): React.JSX.Element {
  const router = useRouter()
  const searchParams = useSearchParams()
  const mutation = useActivateMutation()
  const [inlineError, setInlineError] = useState('')
  const form = useForm<ActivateFormValues>({
    resolver: zodResolver(activateSchema),
    defaultValues: { email: searchParams.get('email') ?? '', activation_code: '' },
  })

  const onSubmit = (values: ActivateFormValues): void => {
    setInlineError('')
    mutation.mutate(values, {
      onSuccess: () => router.replace('/login'),
      onError: (error) => {
        const appError = error as unknown as AppError
        if (appError.status === 400 || appError.status === 422) setInlineError(appError.message)
      },
    })
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
      <div><h1 className="text-2xl font-bold">Activate account</h1><p className="mt-1 text-sm text-muted-foreground">Enter the six-digit code sent to your email.</p></div>
      {inlineError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{inlineError}</div>}
      <label className="block space-y-1 text-sm">
        <span>Email</span>
        <input className="h-10 w-full rounded-md border border-input px-3" type="email" {...form.register('email')} />
        {form.formState.errors.email && <span className="text-destructive">{form.formState.errors.email.message}</span>}
      </label>
      <label className="block space-y-1 text-sm">
        <span>Activation code</span>
        <input className="h-10 w-full rounded-md border border-input px-3" inputMode="numeric" maxLength={6} {...form.register('activation_code')} />
        {form.formState.errors.activation_code && <span className="text-destructive">{form.formState.errors.activation_code.message}</span>}
      </label>
      <Button className="w-full" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Activating...' : 'Activate account'}</Button>
      <div className="text-center text-sm"><Link className="text-primary" href="/login">Back to sign in</Link></div>
    </form>
  )
}
