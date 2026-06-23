// Nuxt 4 config.
// NOTE: no `serverDir` override — in Nuxt 4 `server/` is root-relative (NOT under `app/`).
//   `app/`    holds frontend (pages, components, composables, layouts)
//   `server/` holds all Nitro server code (modules, middleware, plugins, api, shared)
// See 01-RESEARCH.md Pitfall 1.
export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  // Disable Nuxt telemetry noise in CI / local automation.
  telemetry: false,
  // Type-checking is run explicitly via `nuxi typecheck`, not on every dev boot.
  typescript: {
    typeCheck: false,
  },
})
