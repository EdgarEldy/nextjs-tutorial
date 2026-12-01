/**
 * Vitest configuration for the Next.js tutorial project.
 *
 * WHY a separate vitest.config.ts instead of jest.config.ts?
 * Vitest is the test runner specified in the README. It is faster than Jest on
 * Vite-based projects because it uses the same module resolution pipeline as the
 * dev server, avoiding a separate transpilation step.
 *
 * WHY jsdom as the environment?
 * React components require a DOM environment to render. jsdom is a lightweight
 * in-process DOM implementation that runs in Node.js, which is faster than
 * spinning up a real browser for unit tests.
 *
 * WHY include setupTests in setupFiles?
 * @testing-library/jest-dom adds custom matchers like `toBeInTheDocument()` and
 * `toHaveTextContent()` to Vitest's expect. Without this setup, those matchers
 * are unavailable and test assertions would need to be more verbose.
 */

/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [
    // @vitejs/plugin-react handles JSX transform and Fast Refresh for Vitest.
    react(),
  ],
  test: {
    // jsdom provides a DOM environment for React component tests.
    environment: 'jsdom',
    // Run the global test setup file before every test module.
    setupFiles: ['./src/test/setup.ts'],
    // Make Vitest globals (describe, it, expect, vi) available without imports.
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
    },
  },
  resolve: {
    alias: {
      // Mirror the @/* path alias from tsconfig.json so imports resolve the same way.
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
})
