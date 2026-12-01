/**
 * JWT utility -- decode the payload without verifying the signature.
 *
 * WHY no signature verification?
 * Signature verification requires the server's secret key, which must never
 * leave the backend. The frontend only needs the claims (sub, roles,
 * permissions, exp) to make UI decisions. The backend verifies the signature
 * on every request; a tampered token would be rejected there.
 *
 * WHY not use a JWT library?
 * The decode step is three lines (base64url -> JSON.parse). Adding a library
 * for this would increase the bundle size with no meaningful benefit. We only
 * read the payload -- no library features are needed.
 *
 * Security note: a decoded JWT claim is NOT trusted for access control on the
 * server side. It is used only for client-side UI decisions (show/hide buttons,
 * redirect to login). The backend enforces the actual authorisation.
 */

/**
 * Shape of the decoded JWT payload as issued by the Spring Boot backend.
 * Field names match the JWT spec (sub, exp, jti) and the custom claims
 * added by the backend (roles, permissions).
 */
export interface JwtClaims {
  /** Username (the `sub` claim -- NOT the email). */
  sub: string
  /** Array of uppercase role names, e.g. ['ADMIN', 'USER']. */
  roles: string[]
  /**
   * Array of RESOURCE:ACTION permission strings,
   * e.g. ['PRODUCT:READ', 'PRODUCT:WRITE'].
   */
  permissions: string[]
  /** Token expiry as a Unix timestamp in seconds. */
  exp: number
  /** JWT ID: a server-side blacklist key used by the backend for logout. */
  jti: string
}

/**
 * Decode the payload of a JWT string without verifying the signature.
 *
 * A JWT is three base64url-encoded segments separated by dots:
 * `<header>.<payload>.<signature>`. We only need the middle segment.
 *
 * base64url differs from standard base64 in two characters: `-` instead of `+`
 * and `_` instead of `/`. The padding character `=` is also omitted. We
 * normalise those differences before calling `atob`.
 *
 * @param token - Raw JWT string from AuthResponse.access_token
 * @returns Decoded JwtClaims, or null if the token is malformed
 */
export function decodeJwt(token: string): JwtClaims | null {
  try {
    // Split the JWT into its three segments; the payload is at index 1.
    const parts = token.split('.')
    if (parts.length !== 3) return null

    // base64url -> standard base64: replace `-` with `+` and `_` with `/`.
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')

    // Pad to a multiple of 4 characters (base64 requirement).
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')

    // `atob` decodes base64 to a byte string; `decodeURIComponent + escape` is
    // the standard trick to handle multi-byte UTF-8 characters correctly.
    const json = decodeURIComponent(
      Array.from(atob(padded))
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    )

    const payload: unknown = JSON.parse(json)
    if (!payload || typeof payload !== 'object') return null

    const claims = payload as Record<string, unknown>
    if (typeof claims.sub !== 'string' || claims.sub.trim() === '') return null
    if (!Array.isArray(claims.roles) || !claims.roles.every((role) => typeof role === 'string')) return null
    if (!Array.isArray(claims.permissions) ||
      !claims.permissions.every((permission) => typeof permission === 'string')) return null
    if (typeof claims.exp !== 'number' || !Number.isFinite(claims.exp)) return null
    if (typeof claims.jti !== 'string' || claims.jti.trim() === '') return null

    return {
      sub: claims.sub,
      roles: claims.roles,
      permissions: claims.permissions,
      exp: claims.exp,
      jti: claims.jti,
    }
  } catch {
    // Malformed token: return null so callers can treat it as "no session".
    return null
  }
}

/**
 * Check whether a decoded JWT is still valid (not expired).
 *
 * The `exp` claim is in seconds (Unix timestamp). We compare it against
 * `Date.now()` which is in milliseconds, hence the division by 1000.
 *
 * Adding a small buffer (60 s) means a token that expires in under a minute
 * is treated as expired -- useful before initiating a long operation.
 *
 * @param claims - Decoded JWT claims from decodeJwt()
 * @param bufferSeconds - Extra seconds of safety margin (default 60)
 * @returns true if the token is still valid within the buffer
 */
export function isTokenValid(claims: JwtClaims, bufferSeconds = 60): boolean {
  if (typeof claims.sub !== 'string' || claims.sub.trim() === '') return false
  if (!Array.isArray(claims.roles) || !claims.roles.every((role) => typeof role === 'string')) return false
  if (!Array.isArray(claims.permissions) ||
    !claims.permissions.every((permission) => typeof permission === 'string')) return false
  if (typeof claims.exp !== 'number' || !Number.isFinite(claims.exp)) return false
  if (typeof claims.jti !== 'string' || claims.jti.trim() === '') return false
  if (!Number.isFinite(bufferSeconds) || bufferSeconds < 0) return false
  const nowSeconds = Date.now() / 1000
  return claims.exp > nowSeconds + bufferSeconds
}
