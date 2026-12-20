'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { ProtectedRoute } from '@/components/auth/ProtectedRoute'
import { HasRole } from '@/components/auth/HasRole'
import { useAuth } from '@/hooks/useAuth'
import { getCurrentUser } from '@/features/auth/api/auth.service'
import { useUpdateProfileMutation } from '@/features/auth/api/useAuthMutations'
import { useAuthStore } from '@/stores/auth.store'
import type { AppError } from '@/types/api'

const profileSchema = z.object({
  username: z.string().min(3, 'Username must be 3-50 characters').max(50, 'Username must be 3-50 characters'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
})

type ProfileFormValues = z.infer<typeof profileSchema>

/**
 * Render profile and the administrator-only edit dialog.
 * WHY profile identity is protected and edits must never appear for non-admin sessions.
 * @returns Authenticated profile page
 */
export default function ProfilePage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  )
}

/** Props for profile content. */
/**
 * Render profile details and gated edit controls.
 * WHY profile loading and editing share the active session identity.
 * @returns Profile content
 */
function ProfileContent(): React.JSX.Element {
  const { currentUser, token, setCurrentUser } = useAuth()
  const mutation = useUpdateProfileMutation()
  const [open, setOpen] = useState(false)
  const [inlineError, setInlineError] = useState('')
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      username: currentUser?.username ?? '',
      email: currentUser?.email ?? '',
    },
  })

  useEffect(() => {
    if (!token) return
    const activeToken = token
    void getCurrentUser().then((user) => {
      if (useAuthStore.getState().token === activeToken) setCurrentUser(user)
    }).catch(() => undefined)
  }, [token, setCurrentUser])

  useEffect(() => {
    if (currentUser) {
      form.reset({ username: currentUser.username, email: currentUser.email })
    }
  }, [currentUser, form])

  const onSubmit = (values: ProfileFormValues): void => {
    if (!currentUser) return
    setInlineError('')
    mutation.mutate({ id: currentUser.id, request: values }, {
      onSuccess: () => setOpen(false),
      onError: (error) => {
        const appError = error as unknown as AppError
        setInlineError(appError.message)
      },
    })
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Profile</h1>
      {!currentUser ? (
        <div className="rounded-md border p-4 text-sm text-muted-foreground">Loading profile...</div>
      ) : (
        <div className="space-y-4 rounded-lg border bg-card p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <ProfileField label="Name" value={`${currentUser.first_name} ${currentUser.last_name}`} />
            <ProfileField label="Username" value={currentUser.username} />
            <ProfileField label="Email" value={currentUser.email} />
            <ProfileField label="Status" value={currentUser.enabled ? 'Enabled' : 'Disabled'} />
          </div>
          <HasRole role="ADMIN">
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild><Button type="button">Edit profile</Button></DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Edit profile</DialogTitle></DialogHeader>
                <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
                  {inlineError && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{inlineError}</div>}
                  {(['username', 'email'] as const).map((name) => (
                    <label className="block space-y-1 text-sm" key={name}>
                      <span>{name === 'username' ? 'Username' : 'Email'}</span>
                      <input className="h-10 w-full rounded-md border border-input px-3" type={name === 'email' ? 'email' : 'text'} {...form.register(name)} />
                      {form.formState.errors[name] && <span className="text-destructive">{form.formState.errors[name]?.message}</span>}
                    </label>
                  ))}
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Saving...' : 'Save'}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </HasRole>
        </div>
      )}
    </div>
  )
}

/** Props for a profile field. */
interface ProfileFieldProps {
  label: string
  value: string
}

/**
 * Render a profile label and value pair.
 * WHY profile fields should share one stable presentation.
 * @param props Profile field label and value
 * @returns Profile field
 */
function ProfileField({ label, value }: ProfileFieldProps): React.JSX.Element {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-medium">{value}</p>
    </div>
  )
}
