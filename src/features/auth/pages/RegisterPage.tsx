'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useRegisterMutation } from '@/features/auth/api/useAuthMutations'
import type { AppError } from '@/types/api'

const registerSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  username: z.string().min(3, 'Username must be 3-50 characters').max(50, 'Username must be 3-50 characters'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
  confirm_password: z.string().min(1, 'Confirm password is required'),
}).refine((values) => values.password === values.confirm_password, {
  path: ['confirm_password'],
  message: 'Passwords must match',
})

type RegisterFormValues = z.infer<typeof registerSchema>

/**
 * Render account registration and navigate to activation after success.
 * WHY registration must retain backend conflict feedback and guide the next flow.
 * @returns Registration page
 */
export default function RegisterPage(): React.JSX.Element {
  const router = useRouter()
  const mutation = useRegisterMutation()
  const [inlineError, setInlineError] = useState('')
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { first_name: '', last_name: '', username: '', email: '', password: '', confirm_password: '' },
  })

  const onSubmit = (values: RegisterFormValues): void => {
    setInlineError('')
    mutation.mutate(values, {
      onSuccess: (user) => router.push(`/activate-account?email=${encodeURIComponent(user.email)}`),
      onError: (error) => {
        const appError = error as unknown as AppError
        setInlineError(appError.message)
      },
    })
  }

  return (
    <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
      <div><h1 className="text-2xl font-bold">Create account</h1></div>
      {inlineError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{inlineError}</div>}
      {(['first_name', 'last_name', 'username', 'email', 'password', 'confirm_password'] as const).map((name) => (
        <label className="block space-y-1 text-sm" key={name}>
          <span>{name.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())}</span>
          <input
            className="h-10 w-full rounded-md border border-input px-3"
            type={name.includes('password') ? 'password' : name === 'email' ? 'email' : 'text'}
            {...form.register(name)}
          />
          {form.formState.errors[name] && <span className="text-destructive">{form.formState.errors[name]?.message}</span>}
        </label>
      ))}
      <Button className="w-full" type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Creating account...' : 'Create account'}
      </Button>
      <div className="text-center text-sm"><Link className="text-primary" href="/login">Already have an account? Sign in</Link></div>
    </form>
  )
}
