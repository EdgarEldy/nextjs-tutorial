/**
 * Global Vitest setup file: runs before every test suite.
 *
 * WHY a setup file?
 * @testing-library/jest-dom adds custom matchers like toBeInTheDocument(),
 * toHaveTextContent() and toHaveValue() to Vitest's expect object. Without
 * importing it here, every test file would need its own import or fall back
 * to lower-level DOM assertions.
 *
 * WHY mock next/navigation?
 * Next.js navigation hooks (useRouter, usePathname) call internal Next.js
 * APIs that are unavailable in a Vitest jsdom environment. The mock replaces
 * them with controllable stubs so tests can verify redirect calls without
 * crashing on missing runtime context.
 */

import '@testing-library/jest-dom'
import { vi } from 'vitest'

// next/navigation hooks are not available in jsdom; replace with controllable stubs.
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    push: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))
