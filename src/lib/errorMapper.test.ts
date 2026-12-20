/**
 * Tests for src/lib/errorMapper.ts
 *
 * WHY these tests?
 * The error mapper is the boundary between Axios transport errors and the
 * domain AppError model that the entire UI depends on. Every HTTP status code
 * must produce the correct ErrorKind so components can branch on `kind` without
 * knowing anything about HTTP. These tests pin the mapping and guard against
 * regressions when the backend adds new error codes.
 */

import { describe, it, expect } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { mapAxiosError, mapStatusToKind } from './errorMapper'
import type { ApiResponse, ProblemDetail } from '@/types/api'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

/**
 * Build a minimal AxiosError that carries an HTTP response.
 *
 * @param status - HTTP status code for the simulated response
 * @param data - Response body (ApiResponse envelope or null)
 * @returns AxiosError with a populated response object
 */
function makeHttpError(status: number, data: unknown): AxiosError {
  const headers = new AxiosHeaders()
  const config: InternalAxiosRequestConfig = { headers }
  const response: AxiosResponse<unknown> = { status, data, statusText: 'Error', headers, config }
  return new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response)
}

/**
 * Build an AxiosError with no response object to simulate a network failure.
 *
 * @returns AxiosError without a response (DNS failure, timeout, etc.)
 */
function makeNetworkError(): AxiosError {
  const headers = new AxiosHeaders()
  const config: InternalAxiosRequestConfig = { headers }
  return new AxiosError('Network Error', 'ERR_NETWORK', config, null, undefined)
}

/**
 * Build a typed ApiResponse envelope wrapping an optional ProblemDetail.
 *
 * @param message - Outer envelope message field
 * @param problemDetail - Optional ProblemDetail nested in the data field
 * @returns Typed ApiResponse envelope
 */
function makeEnvelope(
  message: string,
  problemDetail?: ProblemDetail,
): ApiResponse<ProblemDetail | null> {
  return {
    success: false,
    message,
    data: problemDetail ?? null,
    timestamp: '2024-01-01T00:00:00Z',
  }
}

// ---------------------------------------------------------------------------
// mapStatusToKind
// ---------------------------------------------------------------------------

describe('mapStatusToKind', () => {
  it('maps 0 to NETWORK', () => { expect(mapStatusToKind(0)).toBe('NETWORK') })
  it('maps 400 to VALIDATION', () => { expect(mapStatusToKind(400)).toBe('VALIDATION') })
  it('maps 401 to UNAUTHENTICATED', () => { expect(mapStatusToKind(401)).toBe('UNAUTHENTICATED') })
  it('maps 403 to FORBIDDEN', () => { expect(mapStatusToKind(403)).toBe('FORBIDDEN') })
  it('maps 404 to NOT_FOUND', () => { expect(mapStatusToKind(404)).toBe('NOT_FOUND') })
  it('maps 409 to CONFLICT', () => { expect(mapStatusToKind(409)).toBe('CONFLICT') })
  it('maps 422 to BUSINESS_RULE', () => { expect(mapStatusToKind(422)).toBe('BUSINESS_RULE') })
  it('maps 500 to SERVER', () => { expect(mapStatusToKind(500)).toBe('SERVER') })
  it('maps any unrecognised 5xx to SERVER', () => { expect(mapStatusToKind(503)).toBe('SERVER') })
})

// ---------------------------------------------------------------------------
// mapAxiosError: network error (no response)
// ---------------------------------------------------------------------------

describe('mapAxiosError: network error', () => {
  it('returns kind NETWORK with status 0 when there is no HTTP response', () => {
    const result = mapAxiosError(makeNetworkError())
    expect(result.kind).toBe('NETWORK')
    expect(result.status).toBe(0)
  })

  it('returns a non-empty human-readable message', () => {
    const result = mapAxiosError(makeNetworkError())
    expect(result.message.length).toBeGreaterThan(0)
  })

  it('does not include fieldErrors', () => {
    expect(mapAxiosError(makeNetworkError()).fieldErrors).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// mapAxiosError: HTTP status to kind
// ---------------------------------------------------------------------------

describe('mapAxiosError: kind mapping for each HTTP status', () => {
  it.each([
    [400, 'VALIDATION'],
    [401, 'UNAUTHENTICATED'],
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'BUSINESS_RULE'],
    [500, 'SERVER'],
  ] as Array<[number, string]>)(
    'HTTP %i produces kind %s',
    (status, expectedKind) => {
      const result = mapAxiosError(makeHttpError(status, null))
      expect(result.kind).toBe(expectedKind)
      expect(result.status).toBe(status)
    },
  )
})

// ---------------------------------------------------------------------------
// mapAxiosError: message extraction priority
// ---------------------------------------------------------------------------

describe('mapAxiosError: message extraction', () => {
  it('prefers ApiResponse.message over ProblemDetail.detail', () => {
    const problemDetail: ProblemDetail = {
      title: 'Error',
      status: 422,
      detail: 'Detail message that should not be used',
      instance: '/api/v1/test',
    }
    const data = makeEnvelope('Outer message wins', problemDetail)
    expect(mapAxiosError(makeHttpError(422, data)).message).toBe('Outer message wins')
  })

  it('falls back to ProblemDetail.detail when ApiResponse.message is empty', () => {
    const problemDetail: ProblemDetail = {
      title: 'Error',
      status: 422,
      detail: 'Business rule violated',
      instance: '/api/v1/test',
    }
    const data = makeEnvelope('', problemDetail)
    expect(mapAxiosError(makeHttpError(422, data)).message).toBe('Business rule violated')
  })

  it('returns a non-empty generic fallback when neither message field is present', () => {
    expect(mapAxiosError(makeHttpError(500, null)).message.length).toBeGreaterThan(0)
  })

  it('includes "not found" in the generic 404 fallback message', () => {
    expect(mapAxiosError(makeHttpError(404, null)).message.toLowerCase()).toContain('not found')
  })
})

// ---------------------------------------------------------------------------
// mapAxiosError: fieldErrors
// ---------------------------------------------------------------------------

describe('mapAxiosError: fieldErrors', () => {
  it('extracts fieldErrors from a 400 response', () => {
    const problemDetail: ProblemDetail = {
      title: 'Validation Error',
      status: 400,
      detail: 'Validation failed',
      instance: '/api/v1/test',
      fieldErrors: { email: 'must not be blank', password: 'size must be at least 8' },
    }
    const result = mapAxiosError(makeHttpError(400, makeEnvelope('Validation failed', problemDetail)))
    expect(result.fieldErrors).toEqual({ email: 'must not be blank', password: 'size must be at least 8' })
  })

  it('omits fieldErrors when the 400 body has none', () => {
    const problemDetail: ProblemDetail = {
      title: 'Validation Error',
      status: 400,
      detail: 'Something went wrong',
      instance: '/api/v1/test',
    }
    const result = mapAxiosError(makeHttpError(400, makeEnvelope('Error', problemDetail)))
    expect(result.fieldErrors).toBeUndefined()
  })

  it('omits fieldErrors for non-400 responses', () => {
    expect(mapAxiosError(makeHttpError(422, makeEnvelope('Business rule violated'))).fieldErrors).toBeUndefined()
  })

  it('omits fieldErrors for a 401 response', () => {
    expect(mapAxiosError(makeHttpError(401, null)).fieldErrors).toBeUndefined()
  })
})
