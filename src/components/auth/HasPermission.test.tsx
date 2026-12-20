import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { HasPermission } from './HasPermission'
import { useAuthStore } from '@/stores/auth.store'

function makeToken(permissions: string[]): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  return `${encode({ alg: 'HS256' })}.${encode({
    sub: 'admin',
    roles: ['ADMIN'],
    permissions,
    exp: Math.floor(Date.now() / 1000) + 3600,
    jti: 'has-permission',
  })}.signature`
}

beforeEach(() => useAuthStore.getState().clearToken())

describe('HasPermission', () => {
  it('renders children for the matching permission', () => {
    useAuthStore.getState().setToken(makeToken(['PRODUCT:WRITE']))
    render(<HasPermission permission="product:write"><button>Save</button></HasPermission>)
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  it('renders fallback for a missing permission', () => {
    useAuthStore.getState().setToken(makeToken(['PRODUCT:READ']))
    render(<HasPermission permission="PRODUCT:WRITE" fallback={<span>Read only</span>}><button>Save</button></HasPermission>)
    expect(screen.getByText('Read only')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })
})
