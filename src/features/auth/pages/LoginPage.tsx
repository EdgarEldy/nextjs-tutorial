'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useLoginMutation } from '@/features/auth/api/useAuthMutations'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormValues = z.infer<typeof loginSchema>

/**
 * Render the public login form and protected return navigation.
 * WHY login must keep 401 feedback inline while preserving a requested destination.
 * @returns Authenticated login page
 */
export default function LoginPage(): React.JSX.Element {
  const router = useRouter()
  const searchParams = useSearchParams()
  const mutation = useLoginMutation()
  const [inlineError, setInlineError] = useState('')
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    if (useAuthStore.getState().isAuthenticated) {
      router.replace('/')
    }
  }, [router])

  const onSubmit = (values: LoginFormValues): void => {
    setInlineError('')
    mutation.mutate(values, {
      onSuccess: () => {
        const rawReturnUrl = searchParams.get('returnUrl')
        const returnUrl = rawReturnUrl && rawReturnUrl.startsWith('/') ? rawReturnUrl : '/'
        router.replace(returnUrl)
      },
      onError: (error) => {
        const appError = error as unknown as AppError
        if (appError.status === 401) setInlineError(appError.message)
      },
    })
  }

  return (
    <form className="space-y-5" onSubmit={form.handleSubmit(onSubmit)}>
      <div>
        <h1 className="text-2xl font-bold">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Access your ShopAdmin account</p>
      </div>
      {inlineError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{inlineError}</div>}
      <label className="block space-y-1 text-sm">
        <span>Email</span>
        <input className="h-10 w-full rounded-md border border-input px-3" type="email" {...form.register('email')} />
        {form.formState.errors.email && <span className="text-destructive">{form.formState.errors.email.message}</span>}
      </label>
      <label className="block space-y-1 text-sm">
        <span>Password</span>
        <input className="h-10 w-full rounded-md border border-input px-3" type="password" {...form.register('password')} />
        {form.formState.errors.password && <span className="text-destructive">{form.formState.errors.password.message}</span>}
      </label>
      <Button className="w-full" type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Signing in...' : 'Sign in'}
      </Button>
      <div className="flex justify-between text-sm">
        <Link className="text-primary" href="/forgot-password">Forgot password?</Link>
        <Link className="text-primary" href="/register">Create account</Link>
      </div>
    </form>
  )
}
