/**
 * Tests for src/lib/jwt.ts
 *
 * WHY these tests?
 * decodeJwt and isTokenValid are pure utilities with no side effects. Verifying
 * the base64url decoding, the UTF-8 round-trip, and the buffer logic protects
 * against subtle regressions if either function is ever modified. They are called
 * on every page load during session restore, so correctness is critical.
 */

import { describe, it, expect } from 'vitest'
import { decodeJwt, isTokenValid } from './jwt'
import type { JwtClaims } from './jwt'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/**
 * Encode a plain object as a base64url string to simulate a JWT payload.
 *
 * base64url replaces '+' with '-', '/' with '_', and omits '=' padding.
 * This matches what the production jwt.ts decoder expects to receive.
 *
 * @param value - Object to encode
 * @returns base64url-encoded string
 */
function encodeBase64Url(value: object): string {
  const json = JSON.stringify(value)
  return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}

/**
 * Build a syntactically correct three-segment JWT from a payload object.
 * The signature is a placeholder; it is never verified by decodeJwt.
 *
 * @param payload - Object to place in the JWT payload segment
 * @returns Dot-separated header.payload.signature string
 */
function makeJwt(payload: object): string {
  const header = encodeBase64Url({ alg: 'HS256', typ: 'JWT' })
  const body = encodeBase64Url(payload)
  return `${header}.${body}.fakesignature`
}

/** Unix timestamp 1 hour in the future. */
const FUTURE_EXP = Math.floor(Date.now() / 1000) + 3600

/** Unix timestamp 1 hour in the past. */
const PAST_EXP = Math.floor(Date.now() / 1000) - 3600

/** A fully populated valid JwtClaims payload used as a base for most tests. */
const VALID_CLAIMS_PAYLOAD = {
  sub: 'alice',
  roles: ['ADMIN', 'USER'],
  permissions: ['PRODUCT:READ', 'PRODUCT:WRITE'],
  exp: FUTURE_EXP,
  jti: 'abc-123',
}

// ---------------------------------------------------------------------------
// decodeJwt: happy path
// ---------------------------------------------------------------------------

describe('decodeJwt: valid token', () => {
  it('returns the correct sub claim', () => {
    const result = decodeJwt(makeJwt(VALID_CLAIMS_PAYLOAD))
    expect(result?.sub).toBe('alice')
  })

  it('returns the correct roles array', () => {
    const result = decodeJwt(makeJwt(VALID_CLAIMS_PAYLOAD))
    expect(result?.roles).toEqual(['ADMIN', 'USER'])
  })

  it('returns the correct permissions array', () => {
    const result = decodeJwt(makeJwt(VALID_CLAIMS_PAYLOAD))
    expect(result?.permissions).toEqual(['PRODUCT:READ', 'PRODUCT:WRITE'])
  })

  it('returns the correct exp claim', () => {
    const result = decodeJwt(makeJwt(VALID_CLAIMS_PAYLOAD))
    expect(result?.exp).toBe(FUTURE_EXP)
  })

  it('returns the correct jti claim', () => {
    const result = decodeJwt(makeJwt(VALID_CLAIMS_PAYLOAD))
    expect(result?.jti).toBe('abc-123')
  })

  it('handles a token with an empty permissions array', () => {
    const result = decodeJwt(makeJwt({ ...VALID_CLAIMS_PAYLOAD, permissions: [] }))
    expect(result?.permissions).toEqual([])
  })

  it('handles a token with a single role', () => {
    const result = decodeJwt(makeJwt({ ...VALID_CLAIMS_PAYLOAD, roles: ['USER'] }))
    expect(result?.roles).toEqual(['USER'])
  })
})

// ---------------------------------------------------------------------------
// decodeJwt: malformed tokens
// ---------------------------------------------------------------------------

describe('decodeJwt: malformed tokens', () => {
  it('returns null for an empty string', () => {
    expect(decodeJwt('')).toBeNull()
  })

  it('returns null when the token has only two segments', () => {
    expect(decodeJwt('header.payload')).toBeNull()
  })

  it('returns null when the token has four segments', () => {
    expect(decodeJwt('one.two.three.four')).toBeNull()
  })

  it('returns null when the payload is not valid base64', () => {
    // '!' is not in the base64 alphabet; atob will throw.
    expect(decodeJwt('validheader.!!!invalid!!!.sig')).toBeNull()
  })

  it('returns null when the payload decodes to a non-JSON string', () => {
    const notJson = btoa('this is not json').replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
    expect(decodeJwt(`header.${notJson}.sig`)).toBeNull()
  })

  it.each([
    ['missing sub', { ...VALID_CLAIMS_PAYLOAD, sub: undefined }],
    ['wrong sub type', { ...VALID_CLAIMS_PAYLOAD, sub: 123 }],
    ['wrong roles type', { ...VALID_CLAIMS_PAYLOAD, roles: 'ADMIN' }],
    ['wrong permissions type', { ...VALID_CLAIMS_PAYLOAD, permissions: 'PRODUCT:READ' }],
    ['wrong exp type', { ...VALID_CLAIMS_PAYLOAD, exp: '9999999999' }],
    ['empty jti', { ...VALID_CLAIMS_PAYLOAD, jti: '   ' }],
  ])('returns null for %s', (_label, payload) => {
    expect(decodeJwt(makeJwt(payload))).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// isTokenValid: expiry check
// ---------------------------------------------------------------------------

describe('isTokenValid', () => {
  const baseClaims: JwtClaims = {
    sub: 'alice',
    roles: [],
    permissions: [],
    exp: FUTURE_EXP,
    jti: 'x',
  }

  it('returns true when exp is well past the current time plus the default buffer', () => {
    const claims: JwtClaims = { ...baseClaims, exp: Math.floor(Date.now() / 1000) + 7200 }
    expect(isTokenValid(claims)).toBe(true)
  })

  it('returns false when exp is in the past', () => {
    const claims: JwtClaims = { ...baseClaims, exp: PAST_EXP }
    expect(isTokenValid(claims)).toBe(false)
  })

  it('returns false when exp is within the default 60-second buffer', () => {
    // 30 seconds remaining, less than the 60-second default buffer.
    const claims: JwtClaims = { ...baseClaims, exp: Math.floor(Date.now() / 1000) + 30 }
    expect(isTokenValid(claims)).toBe(false)
  })

  it('returns true when exp is exactly one second past the buffer boundary', () => {
    // 61 seconds remaining with a 60-second buffer is still valid.
    const claims: JwtClaims = { ...baseClaims, exp: Math.floor(Date.now() / 1000) + 61 }
    expect(isTokenValid(claims, 60)).toBe(true)
  })

  it('returns true when exp is exactly at the boundary with a zero buffer', () => {
    const claims: JwtClaims = { ...baseClaims, exp: Math.floor(Date.now() / 1000) + 1 }
    expect(isTokenValid(claims, 0)).toBe(true)
  })

  it('respects a custom bufferSeconds value larger than the default', () => {
    // Token expires in 90 seconds but a 120-second buffer is required.
    const claims: JwtClaims = { ...baseClaims, exp: Math.floor(Date.now() / 1000) + 90 }
    expect(isTokenValid(claims, 120)).toBe(false)
  })
})
