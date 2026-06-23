# Phase 1: Foundation - Context

**Gathered:** 2026-06-23
**Status:** Ready for planning

<domain>
## Phase Boundary

Delivers a runnable **Nuxt 4 + Nitro** application with Clean Architecture scaffolding, **subdomain middleware** that resolves host → producer context, and **complete global auth** (signup, login, session persistence, password reset) plus a super-admin gate. Covers requirements **AUTH-01..05** and **INFRA-01**.

This phase clarifies HOW to implement the foundation. New capabilities (producer onboarding, catalog, payments) belong to their own phases. The producer data model is only stubbed here to the extent the apex/anchor resolution needs it.

</domain>

<decisions>
## Implementation Decisions

### Session & Cookie Strategy
- **D-01:** Sessions are **isolated per store (host-only cookie)** — logging in on `loja-a` does NOT log the user into `loja-b`. Matches DECISIONS A1 ("login por subdomínio, identidade compartilhada"). No cross-store SSO in v1.
- **D-02:** Server-side opaque session token (existing `auth.Session` model). `Session.scope` stores the producer slug the session belongs to (`null` = platform/root scope).
- **D-03:** Session lifetime: default **~7 days**; with a **"remember me"** toggle, **~30 days**; **sliding renewal** on activity.

### Subdomain / Multi-Tenancy (INFRA-01)
- **D-04:** Middleware resolves `host` → producer. The **root/apex domain (`plataforma.com.br`, no slug) serves the anchor store (Português de Elite)** — middleware maps apex to the producer with `isAnchor = true`.
- **D-05:** **Reserved subdomains** (never treated as producer stores): `www, admin, api, app, mail, static, assets, cdn, auth`. Requests to these route to system/platform handlers, not store resolution.
- **D-06:** Producer **slug format**: `[a-z0-9-]`, length 3–63, no leading/trailing hyphen; validated at producer creation (rule lives in the producer module, enforced from Phase 2 onward — Phase 1 only needs the resolver + reserved-list check).
- **D-07:** **Local dev** uses the `lvh.me` wildcard (`loja-x.lvh.me:3000` → 127.0.0.1) so any slug works with zero `/etc/hosts` editing. `APP_BASE_DOMAIN` env var drives the base domain (prod: `plataforma.com.br`, dev: `lvh.me:3000`).

### Auth Security
- **D-08:** **Password policy**: minimum 8 characters, NIST-style (no rigid composition rules). Hashing algorithm is Claude's discretion (default **argon2id**).
- **D-09:** **Rate limiting + temporary lockout** on login and password-reset endpoints, keyed by IP and account. Applied in Phase 1 (not deferred).

### Password Reset Email Delivery (AUTH-03)
- **D-10:** Define an **`EmailSender` port**. In dev, a stub implementation **prints the reset link to the log/console**. **Resend** is the production adapter, wired via env at deploy time. Phase 1 has no blocking external email dependency.

### Super-Admin Bootstrap (AUTH-05)
- **D-11:** First super-admin created by an **idempotent seed script** that reads `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` from env and creates/promotes the `auth.User` with `isPlatformAdmin = true`. Runs in dev and at deploy.

### Project Scaffold
- **D-12:** **Scaffold modules on demand** — Phase 1 creates only `auth` + `shared` + `middleware` + a **minimal `producer` stub** (enough to resolve the apex/anchor). The remaining contexts (catalog, commerce, billing, learning, analytics) are scaffolded in the phases that first use them. No empty dead folders.

### Prisma Schema & Migrations
- **D-13:** **Incremental schema per phase.** The live `prisma/schema.prisma` starts with only `auth` (+ the minimal `producer` stub needed for the anchor). Each later phase adds its own models/migrations. The current **consolidated `prisma/schema.prisma` becomes a design reference** (treat the 7-context consolidated file as the design source of truth — NOT the live migration target). Initial migration is lean.
  - **⚠ Implication for the planner:** the consolidated `prisma/schema.prisma` must be preserved as reference (e.g., kept under `DOCS/` or clearly marked) and the *live* schema recut to Phase 1 scope. Do not run `prisma migrate` against the full consolidated 7-context file in Phase 1 — that would materialize dozens of unused tables.
- **D-14:** Seed is **idempotent**: creates the super-admin (from env, D-11) and a **stub anchor producer** record so apex resolution has a target. `prisma migrate dev` in development, `prisma migrate deploy` in production.

### Error Handling (Result<T>)
- **D-15:** Domain errors are a **typed union** (carrying a `code`/`kind`). A **central helper in the http layer** maps `Result.err` → HTTP status + a standardized JSON payload `{ error: { code, message } }`. This pattern is inherited by every later phase.

### Config / Env
- **D-16:** **Validate env at boot** with a schema (zod/valibot — Claude's discretion). A missing required var **fails the boot fast** with a clear message. Required: `DATABASE_URL`, `SESSION_SECRET`, `APP_BASE_DOMAIN`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`. Optional in dev: `RESEND_API_KEY`.

### Claude's Discretion
- Password hashing algorithm (default argon2id), env-validation library (zod vs valibot), exact rate-limit thresholds/windows, and dev-vs-prod cookie flags (Secure/SameSite) — sensible defaults, no need to re-ask.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Architecture & Conventions
- `DOCS/ARCHITECTURE.md` §2 — Clean Architecture layers (`server/modules/<context>/{domain,application,infra,http}`, `shared/`, `middleware/`); dependency direction `http → application → domain`.
- `DOCS/ARCHITECTURE.md` §3 — Subdomain multi-tenancy: wildcard DNS/SSL, middleware reads host → resolves `Producer` by slug → injects `event.context.producer`; anchor may occupy the root domain.
- `CLAUDE.md` — Stack & conventions (Nuxt 4 + Nitro, `Result<T>`, cuid IDs, money in centavos, cross-context loose String IDs, domain never imports Prisma).

### Data Model
- `prisma/schema.prisma` — **auth** models (`User` with `isPlatformAdmin`, `Session` with `scope`, `PasswordReset`) and **producer** models (`Producer` with `slug`, `customDomain`, `isAnchor`). NOTE: per D-13 this consolidated file is a **design reference**; the live Phase-1 schema is a recut subset.

### Decisions & Requirements
- `DOCS/DECISIONS.md` — A1 (session: login per subdomain, shared identity), and locked platform decisions.
- `.planning/REQUIREMENTS.md` — AUTH-01..05, INFRA-01 (the requirements this phase satisfies).
- `.planning/PROJECT.md` — Core value, constraints (LGPD, non-custody), key decisions.
- `DOCS/specs/PRODUTOR.md` — Producer definition (slug/KYC/branding) — context for the minimal producer stub used by apex resolution.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **Prisma models (design-ready)**: `auth.User`, `auth.Session` (already has `token`, `scope`, `expiresAt`), `auth.PasswordReset` (already has `token`, `expiresAt`, `usedAt`) — no new auth modeling needed, just recut into the live schema per D-13.
- **`producer.Producer`** model already carries `slug`, `isAnchor`, `customDomain` — the apex/anchor resolver (D-04) can rely on these fields for the stub.

### Established Patterns
- **Clean Architecture** layering and **`Result<T>`** are mandated conventions (CLAUDE.md / ARCHITECTURE.md §2). Phase 1 establishes the concrete shape of both (D-15 error mapping, port/adapter for email D-10).
- **Cross-context boundary**: `@relation` only intra-context; cross-context references are loose String IDs. Phase 1's auth↔producer link (session scope → producer slug) respects this.
- **Money in centavos, IDs `cuid()`** — not exercised much in Phase 1 but the conventions are set here.

### Integration Points
- **Nitro middleware** is the entry point for subdomain resolution; it injects producer context that every later phase (catalog, members area) consumes.
- **`auth` module** is the dependency root — producer onboarding (Phase 2), checkout (Phase 4), and members area (Phase 6) all build on the session/identity established here.

</code_context>

<specifics>
## Specific Ideas

- Anchor-at-root is a deliberate marketing choice: Português de Elite gets the prime `plataforma.com.br` domain rather than a generic platform landing (no central vitrine in the lean-cut v1).
- Standardized error payload shape `{ error: { code, message } }` is wanted app-wide from day one.

</specifics>

<deferred>
## Deferred Ideas

- **Anchor producer creation (PROD-06)** — the *real* Português de Elite producer record + its internal 0%-commission plan is **Phase 2**. Phase 1 only seeds a **stub** anchor producer so apex resolution has a target; the apex shows a placeholder until the real producer/store exists.
- **Email verification at signup** — out of v1 scope (not a requirement); `emailVerified` field stays nullable/unused for now.
- **Cross-store SSO** — explicitly rejected for v1 (D-01). Could revisit if a unified-login UX becomes a priority.
- **Custom domains (CNAME)** — `Producer.customDomain` exists in the model but resolution is out of scope until a later growth phase.

None of these are scope creep into Phase 1 — they are correctly parked.

</deferred>

---

*Phase: 1-Foundation*
*Context gathered: 2026-06-23*
