/**
 * Augment Vitest's expect with @testing-library/jest-dom matchers.
 *
 * WHY this file?
 * @testing-library/jest-dom adds custom matchers like toBeInTheDocument() and
 * toHaveTextContent() to expect at runtime (in setup.ts). Without this file,
 * TypeScript does not know these matchers exist and flags them as errors during
 * npm run build, even though they work correctly at runtime.
 *
 * The triple-slash reference is picked up by the TypeScript compiler automatically
 * because tsconfig.json includes all '**\/*.ts' files in the project.
 */

/// <reference types="@testing-library/jest-dom/vitest" />
