import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HasRole } from './HasRole'
import { useAuthStore } from '@/stores/auth.store'

function makeToken(roles: string[]): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode({
    sub: 'admin',
    roles,
    permissions: [],
    exp: Math.floor(Date.now() / 1000) + 3600,
    jti: 'has-role',
  })}.signature`
}

beforeEach(() => useAuthStore.getState().clearToken())

describe('HasRole', () => {
  it('renders children for the matching role', () => {
    useAuthStore.getState().setToken(makeToken(['ADMIN']))
    render(<HasRole role="ADMIN"><button>Edit</button></HasRole>)
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })

  it('renders fallback or nothing for another role', () => {
    useAuthStore.getState().setToken(makeToken(['USER']))
    const { rerender } = render(<HasRole role="ADMIN" fallback={<span>Forbidden</span>}><button>Edit</button></HasRole>)
    expect(screen.getByText('Forbidden')).toBeInTheDocument()

    rerender(<HasRole role="ADMIN"><button>Edit</button></HasRole>)
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
  })
})
