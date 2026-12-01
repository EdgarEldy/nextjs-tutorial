'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useForgotPasswordMutation } from '@/features/auth/api/useAuthMutations'

const forgotSchema = z.object({ email: z.string().min(1, 'Email is required').email('Enter a valid email') })
type ForgotFormValues = z.infer<typeof forgotSchema>

/**
 * Render neutral forgot-password behavior for every submitted email.
 * WHY account existence must never be disclosed by response handling.
 * @returns Forgot-password page
 */
export default function ForgotPasswordPage(): React.JSX.Element {
  const mutation = useForgotPasswordMutation()
  const [submitted, setSubmitted] = useState(false)
  const form = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  })

  const onSubmit = (values: ForgotFormValues): void => {
    mutation.mutate(values, {
      onSettled: () => setSubmitted(true),
    })
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
      <div><h1 className="text-2xl font-bold">Forgot password</h1></div>
      {submitted ? (
        <div role="status" className="rounded-md border border-border bg-muted p-4 text-sm">
          If an account matches that email, password reset instructions have been sent.
        </div>
      ) : (
        <>
          <label className="block space-y-1 text-sm">
            <span>Email</span>
            <input className="h-10 w-full rounded-md border border-input px-3" type="email" {...form.register('email')} />
            {form.formState.errors.email && <span className="text-destructive">{form.formState.errors.email.message}</span>}
          </label>
          <Button className="w-full" type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Sending...' : 'Send reset link'}</Button>
        </>
      )}
      <div className="text-center text-sm"><Link className="text-primary" href="/login">Back to sign in</Link></div>
    </form>
  )
}
