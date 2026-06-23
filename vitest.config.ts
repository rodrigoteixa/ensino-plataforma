import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Unit-test config for the domain/application layers.
// These tests run in a plain Node environment with in-memory fake repos
// (see tests/setup.ts) — NO live database or Nuxt runtime required.
export default defineConfig({
  resolve: {
    alias: {
      // Mirror Nuxt's `~` root alias so `~/server/...` imports resolve in tests.
      '~': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    globals: true,
    watch: false,
    include: ['tests/**/*.test.ts'],
  },
})
