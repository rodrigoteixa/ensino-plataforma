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
  experimental: {
    // Disable typed pages: in Nuxt 4 the generated literal route-key generics
    // cause TS2321 "excessive stack depth" in navigateTo/$fetch on this minimal
    // app. We don't rely on route-literal type safety; turning it off keeps
    // `nuxt typecheck` green with zero runtime impact.
    typedPages: false,
  },
})
