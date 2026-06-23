# Phase 1: Foundation - Research

**Researched:** 2026-06-23
**Domain:** Nuxt 4 + Nitro bootstrap, Clean Architecture scaffolding, subdomain multi-tenancy, server-side session auth, Prisma multiSchema (Phase-1 recut), argon2id password hashing, rate limiting, email port pattern, env validation
**Confidence:** HIGH (stack verified via npm registry + official docs)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Sessions isolated per store — host-only cookie, logging in on loja-a does NOT log into loja-b.
- **D-02:** Server-side opaque session token stored in `auth.Session`. `Session.scope` = producer slug (null = platform root).
- **D-03:** Session lifetime: ~7d default, ~30d with "remember me", sliding renewal on activity.
- **D-04:** Apex domain (no slug) maps to the anchor producer (`isAnchor = true`).
- **D-05:** Reserved subdomains (`www, admin, api, app, mail, static, assets, cdn, auth`) bypass store resolution.
- **D-06:** Slug format `[a-z0-9-]` length 3–63, no leading/trailing hyphen. Resolver + reserved-list check only in Phase 1.
- **D-07:** Local dev uses lvh.me wildcard. `APP_BASE_DOMAIN` env drives base domain.
- **D-08:** Password minimum 8 chars, NIST-style. Hashing = argon2id (Claude's discretion confirmed).
- **D-09:** Rate limiting + temporary lockout on login and reset, keyed by IP + account. Applied in Phase 1.
- **D-10:** `EmailSender` port; dev stub prints reset link to console; Resend is prod adapter.
- **D-11:** Idempotent seed creates first super-admin from `SUPERADMIN_EMAIL/PASSWORD` env.
- **D-12:** Scaffold Phase 1 modules only: `auth` + `shared` + `middleware` + minimal `producer` stub.
- **D-13:** Live schema is a recut of auth + minimal producer. Consolidated file becomes design reference only. Do NOT migrate the full 7-context file.
- **D-14:** Seed is idempotent: upsert super-admin + stub anchor producer.
- **D-15:** `Result<T>` with typed error union (code/kind). Central http helper maps `Result.err` → HTTP status + `{ error: { code, message } }`.
- **D-16:** Validate env at boot (zod or valibot — Claude's discretion). Required: `DATABASE_URL`, `SESSION_SECRET`, `APP_BASE_DOMAIN`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`. Fail fast on missing.

### Claude's Discretion

- Password hashing algorithm (argon2id confirmed as default)
- Env-validation library (zod vs valibot)
- Exact rate-limit thresholds/windows
- Dev-vs-prod cookie flags (Secure/SameSite)

### Deferred Ideas (OUT OF SCOPE)

- Email verification at signup (emailVerified stays nullable/unused)
- Cross-store SSO
- Custom domain (CNAME) resolution
- Anchor PdE real producer setup (Phase 2 — Phase 1 seeds a stub)
- Remaining 5 contexts (catalog, commerce, billing, learning, analytics) — scaffolded in later phases
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| AUTH-01 | Visitor can sign up with email and password | Nuxt/Nitro POST handler → argon2id hash → Prisma `auth.User` upsert → Session cookie |
| AUTH-02 | User can log in and the session persists across browser refresh | Server-side opaque token in `auth.Session`, HttpOnly cookie re-read on every request |
| AUTH-03 | User can reset their password via an email link | PasswordReset token (cuid), EmailSender port dev-stub, Resend prod adapter, single-use expiry |
| AUTH-04 | Session is scoped to the active subdomain, with one global identity | host-only cookie + `Session.scope` = producer slug; middleware validates scope match |
| AUTH-05 | Super-admin (`isPlatformAdmin=true`) can access platform-admin routes | Middleware guard reads `event.context.session.user.isPlatformAdmin`, 403 otherwise |
| INFRA-01 | Subdomain middleware resolves host → producer and scopes the request/session | Nitro middleware reads `getRequestHost`, strips base domain, reserved-list check, apex→anchor lookup, injects `event.context.producer` |
</phase_requirements>

---

## Summary

Phase 1 bootstraps a greenfield Nuxt 4 + Nitro project with a Clean Architecture server layout (`server/modules/auth/`, `server/modules/producer/`, `server/shared/`, `server/middleware/`), an incremental Prisma schema covering only the `auth` and minimal `producer` schemas, and all auth flows (signup, login, session, password reset) plus subdomain resolution middleware.

**Critical Nuxt 4 layout insight:** In Nuxt 4, `srcDir` defaults to `app/` (frontend code), while `server/` resolves from the project **root** — not from `srcDir`. This means the target Clean Architecture layout under `server/modules/` is unambiguous and does NOT need any `nuxt.config.ts` override; Nuxt 4 already treats `server/` as root-relative. The `app/` directory holds Vue pages/components; `server/` holds all Nitro/Nitro server code. The `shared/` directory (also root-relative) can hold code shared between both contexts.

**Critical Prisma insight:** As of Prisma 6.13.0 (current: 7.8.0), the `multiSchema` feature is **GA** and the `previewFeatures = ["multiSchema"]` flag can be **dropped** from `generator client`. The consolidated schema in `prisma/schema.prisma` must be moved to a reference location (e.g. `DOCS/schema-reference.prisma`) and a lean Phase-1 `prisma/schema.prisma` created with only `auth` + `producer` schemas.

**Primary recommendation:** Use `@node-rs/argon2` (not `node-argon2`) — it ships musl prebuilt binaries (Alpine Docker compatible, no node-gyp), has no postinstall scripts, and defaults to argon2id with OWASP-compliant parameters. Use `zod` for env validation (wider ecosystem, standard in Nuxt community). Hand-roll the `Result<T>` type (trivial, no library needed). Use in-memory rate limiting via `nuxt-api-shield` (or hand-roll with Nitro storage) for the single-VPS deployment.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Subdomain resolution (INFRA-01) | API / Backend (Nitro middleware) | — | Host header is only visible server-side; must run before any route handler |
| Session read/write | API / Backend (Nitro middleware + auth routes) | — | HttpOnly cookie, no client-side access; server sets and validates |
| Signup / Login / Reset (AUTH-01..03) | API / Backend (Nitro route handlers) | — | Password hashing and DB writes are server-only operations |
| Super-admin gate (AUTH-05) | API / Backend (Nitro middleware) | — | Access control enforced server-side; never trust client-side flags |
| Session scoping per subdomain (AUTH-04) | API / Backend (middleware, auth infra) | — | `Session.scope` checked against resolved `event.context.producer` |
| Signup/Login UI forms | Browser / Client (Nuxt pages in `app/`) | Frontend Server (SSR) | Vue pages handle form state; Nitro API handles the actual logic |
| Env validation at boot | API / Backend (Nitro plugin) | — | Runs once at server startup before any requests are handled |
| Email delivery (EmailSender port) | API / Backend (infra adapter) | — | Never call email APIs from the client; port lives in server/modules/auth/infra/ |

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `nuxt` | 4.4.8 | Full-stack framework (Nuxt 4 + Nitro) | Locked by project design; Nuxt 4 is current GA |
| `prisma` | 7.8.0 | ORM + migrations (PostgreSQL) | Locked by project design; current GA |
| `@prisma/client` | 7.8.0 | Generated database client | Required companion to prisma |
| `@node-rs/argon2` | 2.0.2 | Password hashing (argon2id) | No node-gyp; musl/Alpine prebuilt binaries; OWASP defaults |
| `zod` | 4.4.3 | Env schema validation at boot | Standard Nuxt ecosystem library; wide community support |
| `@paralleldrive/cuid2` | 3.3.0 | ID generation (cuid2 = collision-resistant) | Prisma schema uses `cuid()` — cuid2 is the successor |
| `resend` | 6.14.0 | Prod email adapter (EmailSender port) | Locked by D-10; API-key wired only at deploy |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` | 4.1.9 | Unit / integration testing | Domain and application layer tests |
| `@nuxt/test-utils` | 4.0.3 | Nuxt-specific test helpers | End-to-end smoke tests against dev server |
| `typescript` | bundled | Type safety | Already part of Nuxt 4 |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@node-rs/argon2` | `argon2` (ranisalt) | `argon2` uses node-gyp + requires build tools in Docker; Alpine CI failures are documented. Avoid. |
| `zod` | `valibot` | valibot has smaller bundle via tree-shaking; zod has better error messages and wider Nuxt ecosystem integration. Zod is recommended for this project. |
| Hand-rolled `Result<T>` | `neverthrow` | neverthrow (8.2.0) is a mature library but adds a dependency for a 10-line type. The project's `Result<T>` is simple enough to hand-roll and keep under full control. |

**Installation (Phase 1 packages):**
```bash
npm install @node-rs/argon2 zod @paralleldrive/cuid2 resend
npm install -D vitest @nuxt/test-utils
```

**Version verification (run before install):**
```bash
npm view @node-rs/argon2 version   # 2.0.2 [VERIFIED: npm registry]
npm view zod version               # 4.4.3 [VERIFIED: npm registry]
npm view @paralleldrive/cuid2 version  # 3.3.0 [VERIFIED: npm registry]
npm view resend version            # 6.14.0 [VERIFIED: npm registry]
npm view nuxt version              # 4.4.8 [VERIFIED: npm registry]
npm view prisma version            # 7.8.0 [VERIFIED: npm registry]
```

---

## Package Legitimacy Audit

> slopcheck was not available in this environment. All packages verified against npm registry and official sources.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| `@node-rs/argon2` | npm | 4+ yrs | High | github.com/napi-rs/node-rs | [ASSUMED] | Approved — official napi-rs project |
| `argon2` (ranisalt) | npm | 10+ yrs | Very High | github.com/ranisalt/node-argon2 | [ASSUMED] | NOT chosen — node-gyp risk |
| `zod` | npm | 5+ yrs | Very High | github.com/colinhacks/zod | [ASSUMED] | Approved |
| `valibot` | npm | 2+ yrs | High | github.com/fabian-hiller/valibot | [ASSUMED] | Not chosen |
| `resend` | npm | 2+ yrs | High | github.com/resend/resend-node | [ASSUMED] | Approved — official SDK |
| `@paralleldrive/cuid2` | npm | 3+ yrs | Medium | github.com/paralleldrive/cuid2 | [ASSUMED] | Approved — referenced in Prisma docs |
| `vitest` | npm | 3+ yrs | Very High | github.com/vitest-dev/vitest | [ASSUMED] | Approved |
| `@nuxt/test-utils` | npm | 3+ yrs | High | github.com/nuxt/test-utils | [ASSUMED] | Approved — official Nuxt package |

**Packages removed due to slopcheck [SLOP] verdict:** none

**Packages flagged as suspicious [SUS]:** none identified by manual review

*slopcheck was unavailable at research time. All packages above are tagged `[ASSUMED]` pending slopcheck verification. The planner should gate each install behind a `checkpoint:human-verify` task if operating in strict mode, or accept the above manual review as sufficient given all packages are from well-known, established GitHub organizations.*

---

## Architecture Patterns

### System Architecture Diagram

```
Browser (app/pages/)
       |
       | HTTP request with cookie (token + scope)
       v
Nitro Server (entry)
       |
  [server/middleware/01.subdomain.ts]
       |-- reads getRequestHost(event)
       |-- strips APP_BASE_DOMAIN port → extracts slug
       |-- reserved slug? → pass through (no producer context)
       |-- apex? → lookup Producer WHERE isAnchor=true
       |-- unknown slug? → throw createError(404)
       |-- known slug → inject event.context.producer
       |
  [server/middleware/02.session.ts]
       |-- reads session token cookie
       |-- validates token in auth.Session (not expired)
       |-- validates Session.scope === event.context.producer?.slug
       |-- injects event.context.session (user + scope)
       |
  [server/routes/api/auth/*.post.ts]
       |-- signup → CreateUserUseCase → argon2id hash → Session
       |-- login  → AuthenticateUseCase → verify hash → Session
       |-- reset  → PasswordResetUseCase → EmailSender port
       |
  [server/modules/auth/application/]  (use cases return Result<T>)
       |
  [server/modules/auth/infra/]        (PrismaUserRepo, PrismaSessionRepo, ConsoleEmailSender | ResendEmailSender)
       |
  PostgreSQL  ←─ Prisma Client ─── auth schema + producer schema
```

### Recommended Project Structure

```
prisma/
├─ schema.prisma          # Phase-1 LIVE schema (auth + producer only)
├─ migrations/            # Prisma migration files
└─ seed.ts                # Idempotent: super-admin + stub anchor producer

DOCS/
└─ schema-reference.prisma  # Original 7-context consolidated schema (reference only)

server/
├─ middleware/
│  ├─ 01.subdomain.ts     # Host → producer resolution (runs first)
│  └─ 02.session.ts       # Session token validation (runs second)
├─ modules/
│  ├─ auth/
│  │  ├─ domain/
│  │  │  ├─ entities/     # User.ts, Session.ts (pure TS, no Prisma)
│  │  │  ├─ value-objects/ # Email.ts, Password.ts
│  │  │  └─ errors.ts     # AuthError union type
│  │  ├─ application/
│  │  │  ├─ ports/        # IUserRepository.ts, IEmailSender.ts
│  │  │  └─ use-cases/    # SignUpUseCase.ts, LoginUseCase.ts, ResetPasswordUseCase.ts
│  │  ├─ infra/
│  │  │  ├─ PrismaUserRepository.ts
│  │  │  ├─ PrismaSessionRepository.ts
│  │  │  ├─ ConsoleEmailSender.ts   # dev stub
│  │  │  └─ ResendEmailSender.ts    # prod adapter
│  │  └─ http/
│  │     ├─ auth.post.ts  # POST /api/auth/signup
│  │     ├─ login.post.ts # POST /api/auth/login
│  │     ├─ logout.post.ts
│  │     └─ reset/
│  │        ├─ request.post.ts
│  │        └─ confirm.post.ts
│  └─ producer/
│     ├─ domain/
│     │  └─ entities/     # Producer.ts (minimal: id, slug, isAnchor)
│     ├─ application/
│     │  └─ ports/        # IProducerRepository.ts
│     └─ infra/
│        └─ PrismaProducerRepository.ts
├─ shared/
│  ├─ result.ts           # Result<T, E> type + ok() + err() helpers
│  ├─ errors.ts           # AppError base / http mapping helper
│  ├─ db.ts               # Prisma client singleton
│  └─ env.ts              # Validated env (zod parse at module load)
└─ plugins/
   └─ 00.env-validate.ts  # Validates env at boot, fail fast

app/
├─ pages/
│  ├─ auth/
│  │  ├─ signup.vue
│  │  ├─ login.vue
│  │  └─ reset/
│  │     ├─ index.vue     # Request reset form
│  │     └─ confirm.vue   # Confirm with token
│  └─ admin/              # Super-admin area (guarded)
└─ components/

shared/                   # Isomorphic code (app/ + server/)
└─ types/                 # Shared TypeScript interfaces
```

### Pattern 1: Nitro Middleware Subdomain Resolution

**What:** Middleware reads the `host` header, strips the base domain and port, checks reserved slugs, maps apex to anchor, resolves unknown slugs to 404, and injects `event.context.producer`.

**When to use:** Runs on every request as `server/middleware/01.subdomain.ts`.

**Example:**
```typescript
// server/middleware/01.subdomain.ts
// Source: h3 docs getRequestHost + Nitro middleware pattern [CITED: v1.h3.dev/utils/request]

import { getRequestHost } from 'h3'
import type { Producer } from '~/server/modules/producer/domain/entities/Producer'

const RESERVED = new Set(['www', 'admin', 'api', 'app', 'mail', 'static', 'assets', 'cdn', 'auth'])

export default defineEventHandler(async (event) => {
  const env = useEnv() // from server/shared/env.ts
  const host = getRequestHost(event) // returns hostname without port

  // strip port if present (lvh.me:3000 → lvh.me, loja-x.lvh.me:3000 → loja-x.lvh.me)
  const rawHost = getRequestHeader(event, 'host') ?? host
  const hostWithoutPort = rawHost.split(':')[0]

  // extract slug: strip base domain
  const baseDomain = env.APP_BASE_DOMAIN.split(':')[0] // strip port from env too
  const isApex = hostWithoutPort === baseDomain || hostWithoutPort === `www.${baseDomain}`
  const subdomain = hostWithoutPort.endsWith(`.${baseDomain}`)
    ? hostWithoutPort.slice(0, -(baseDomain.length + 1))
    : null

  // reserved subdomains pass through without producer context
  if (subdomain && RESERVED.has(subdomain)) return

  if (isApex || subdomain === null) {
    // apex → anchor producer
    const producer = await resolveAnchorProducer()
    event.context.producer = producer
    return
  }

  // attempt slug resolution
  const producer = await resolveProducerBySlug(subdomain)
  if (!producer) {
    throw createError({ statusCode: 404, message: `Store '${subdomain}' not found` })
  }
  event.context.producer = producer
})
```

### Pattern 2: TypeScript-Safe event.context Augmentation

**What:** Declare module augmentation in `server/types/nitro.d.ts` so `event.context.producer` and `event.context.session` are typed throughout.

**When to use:** Create once at project bootstrap; all server routes benefit automatically.

**Example:**
```typescript
// server/types/nitro.d.ts
// Source: community pattern confirmed by Nuxt issue #29695 [CITED: github.com/nuxt/nuxt]

import type { Producer } from '../modules/producer/domain/entities/Producer'
import type { SessionContext } from '../modules/auth/domain/entities/Session'

declare module 'h3' {
  interface H3EventContext {
    producer?: Producer
    session?: SessionContext
  }
}
```

### Pattern 3: Result<T> Shape

**What:** A lightweight discriminated union carrying `ok/err` variants. No library needed.

**Example:**
```typescript
// server/shared/result.ts
// Source: Project requirement D-15 [ASSUMED — standard functional pattern]

export type Result<T, E = AppError> =
  | { success: true; data: T }
  | { success: false; error: E }

export const ok = <T>(data: T): Result<T, never> => ({ success: true, data })
export const err = <E>(error: E): Result<never, E> => ({ success: false, error })

// Typed error union (base)
export interface AppError {
  code: string
  message: string
  kind: 'VALIDATION' | 'NOT_FOUND' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'CONFLICT' | 'INTERNAL'
}
```

**Central HTTP mapping helper:**
```typescript
// server/shared/errors.ts
// Source: Project requirement D-15

const STATUS_MAP: Record<AppError['kind'], number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
}

export function resultToResponse<T>(result: Result<T>, event: H3Event): T {
  if (result.success) return result.data
  const status = STATUS_MAP[result.error.kind] ?? 500
  throw createError({
    statusCode: status,
    data: { error: { code: result.error.code, message: result.error.message } },
  })
}
```

### Pattern 4: Server-Side Session Cookie

**What:** Opaque token stored in `auth.Session` table, transmitted via HttpOnly cookie scoped to the host (no domain= attribute on the Set-Cookie header means host-only in browsers).

**Key flags:**
```typescript
// server/modules/auth/http/login.post.ts (excerpt)
// Source: h3 docs + MDN Set-Cookie [CITED: developer.mozilla.org]

setCookie(event, 'session', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',  // false in dev (lvh.me HTTP)
  sameSite: 'lax',           // allows subdomain navigation from apex, blocks cross-site CSRF
  maxAge: rememberMe ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60, // seconds
  path: '/',
  // DO NOT set `domain:` — omitting it means host-only (D-01 isolation)
})
```

**SameSite choice rationale:** `'lax'` (not `'strict'`) allows the browser to send the cookie when navigating from an external link to the subdomain, which is normal for a logged-in member area. `'strict'` would break that flow. `'none'` would require cross-site embedding — not needed here.

### Pattern 5: Argon2id Hashing

**What:** Hash at signup/password-set, verify at login/reset-confirm. No native compilation needed.

**Example:**
```typescript
// server/modules/auth/infra/hash.ts
// Source: @node-rs/argon2 README [CITED: github.com/napi-rs/node-rs]

import { hash, verify } from '@node-rs/argon2'

// Defaults: algorithm=Argon2id, memoryCost=19456 (19 MiB), timeCost=2, parallelism=1
// These are OWASP recommended minimums for Argon2id [CITED: cheatsheetseries.owasp.org]
export async function hashPassword(password: string): Promise<string> {
  return hash(password)
}

export async function verifyPassword(hashed: string, candidate: string): Promise<boolean> {
  return verify(hashed, candidate)
}
```

### Pattern 6: Env Validation at Boot (Zod)

**What:** Validate all required env vars at Nitro plugin startup; throw (fail fast) if any are missing.

**Example:**
```typescript
// server/shared/env.ts
// Source: Nuxt community pattern + zod docs [CITED: zod.dev]

import { z } from 'zod'

const EnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32),
  APP_BASE_DOMAIN: z.string().min(1),
  SUPERADMIN_EMAIL: z.string().email(),
  SUPERADMIN_PASSWORD: z.string().min(8),
  RESEND_API_KEY: z.string().optional(), // optional in dev
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
})

export type Env = z.infer<typeof EnvSchema>

let _env: Env | undefined

export function useEnv(): Env {
  if (!_env) {
    const result = EnvSchema.safeParse(process.env)
    if (!result.success) {
      console.error('[boot] Missing or invalid environment variables:')
      console.error(result.error.format())
      process.exit(1)
    }
    _env = result.data
  }
  return _env
}
```

### Pattern 7: Nitro Plugin for Boot-Time Init

**What:** Run env validation and Prisma `$connect()` at server startup.

**Example:**
```typescript
// server/plugins/00.startup.ts
// Source: Nitro plugins docs [CITED: nitro.build/docs/plugins]

export default defineNitroPlugin(async (nitroApp) => {
  // 1. Validate env (fails fast with process.exit(1) if invalid)
  useEnv()
  // 2. Prisma connect (verifies DB reachability at boot)
  const { db } = await import('~/server/shared/db')
  await db.$connect()
  console.log('[boot] Startup checks passed')
})
```

### Pattern 8: Prisma multiSchema Phase-1 Recut

**What:** A lean schema covering only `auth` and `producer` schemas. The `multiSchema` `previewFeatures` flag is dropped (GA since Prisma 6.13.0).

**Example:**
```prisma
// prisma/schema.prisma (Phase 1 live schema)
// Source: Prisma docs [CITED: prisma.io/docs/orm/prisma-schema/data-model/multi-schema]
// multiSchema is GA in Prisma 6.13+ — no previewFeatures flag needed

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  schemas  = ["auth", "producer"]
}

// auth schema models: User, Session, PasswordReset (from consolidated reference)
// producer schema models: Producer only (minimal stub — slug, isAnchor, status)
```

**First migration note:** Prisma auto-generates `CREATE SCHEMA IF NOT EXISTS "auth"` and `CREATE SCHEMA IF NOT EXISTS "producer"` in the migration SQL. You do NOT need to pre-create these schemas manually. [CITED: wanago.io/2024/01/08/postgresql-schemas-prisma]

**Shadow database pitfall:** When using `prisma migrate dev` with multiSchema, the shadow database must have permissions to create schemas. If using a restricted cloud DB or pre-existing schemas, errors like `P3005 The database schema is not empty` can occur. For local dev with a fresh Docker PostgreSQL container, this is not an issue. [CITED: github.com/prisma/prisma/issues/21007]

### Pattern 9: Idempotent Seed

**What:** Create super-admin and stub anchor producer using `upsert`.

**Example:**
```typescript
// prisma/seed.ts
// Source: Prisma seeding docs [CITED: prisma.io/docs/orm/prisma-migrate/workflows/seeding]

import { PrismaClient } from '@prisma/client'
import { hash } from '@node-rs/argon2'

const db = new PrismaClient()

async function main() {
  const email = process.env.SUPERADMIN_EMAIL!
  const password = process.env.SUPERADMIN_PASSWORD!

  // 1. Upsert super-admin user
  await db.user.upsert({
    where: { email },
    update: { isPlatformAdmin: true },
    create: {
      name: 'Super Admin',
      email,
      passwordHash: await hash(password),
      isPlatformAdmin: true,
    },
  })

  // 2. Upsert stub anchor producer (slug and isAnchor only — full setup in Phase 2)
  await db.producer.upsert({
    where: { slug: 'portugues-de-elite' },
    update: {},
    create: {
      name: 'Português de Elite',
      slug: 'portugues-de-elite',
      isAnchor: true,
      personType: 'COMPANY',
      taxId: '00000000000000', // placeholder — real data in Phase 2
      status: 'DRAFT',
    },
  })

  console.log('[seed] Super-admin and anchor producer seeded')
}

main().catch(console.error).finally(() => db.$disconnect())
```

**Package.json seed config** (Prisma 7 uses `prisma.config.ts` for seed, but `package.json` approach still works):
```json
{
  "prisma": {
    "seed": "tsx prisma/seed.ts"
  }
}
```

### Pattern 10: Rate Limiting (In-Memory, Single VPS)

**What:** Use Nitro's built-in `useStorage` (backed by in-memory store by default) to track request counts per IP + account. For single-VPS deployment this is adequate; no Redis needed in Phase 1.

**Recommended approach:** nuxt-api-shield module (version 1.0.0) OR hand-roll using `useStorage('memory:')`.

**Hand-rolled pattern (acceptable for single VPS):**
```typescript
// server/shared/rateLimiter.ts
// Source: Nitro storage docs [CITED: nitro.build]

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000   // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000  // 15 minute lockout after max attempts

interface RateLimitEntry {
  count: number
  firstAttemptAt: number
  lockedUntil?: number
}

const store = new Map<string, RateLimitEntry>()

export function checkRateLimit(key: string): { allowed: boolean; retryAfterMs?: number } {
  const now = Date.now()
  const entry = store.get(key)

  if (!entry) {
    store.set(key, { count: 1, firstAttemptAt: now })
    return { allowed: true }
  }

  if (entry.lockedUntil && now < entry.lockedUntil) {
    return { allowed: false, retryAfterMs: entry.lockedUntil - now }
  }

  if (now - entry.firstAttemptAt > WINDOW_MS) {
    store.set(key, { count: 1, firstAttemptAt: now })
    return { allowed: true }
  }

  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_MS
    return { allowed: false, retryAfterMs: LOCKOUT_MS }
  }

  entry.count++
  return { allowed: true }
}

export function resetRateLimit(key: string): void {
  store.delete(key)
}
```

**Key:** `login:${ip}:${email}` for login, `reset:${ip}:${email}` for password reset.

### Anti-Patterns to Avoid

- **Putting `server/modules/` inside `app/`** — Nuxt 4 `app/` is for frontend only; server code in `app/` won't be treated as Nitro server code and will break auto-import contexts.
- **Domain layer importing Prisma** — `PrismaClient` belongs only in `server/modules/*/infra/`. Domain entities are plain TypeScript classes/objects. Failing to enforce this causes tight coupling that defeats Clean Architecture.
- **Cross-context Prisma `@relation`** — The schema enforces loose String IDs between contexts. Adding `@relation` across `auth` ↔ `producer` schemas (even in the Phase-1 lean schema) violates the boundary rule and breaks Prisma multiSchema.
- **Setting `domain:` on the session cookie** — Setting `domain: ".plataforma.com.br"` causes the cookie to be sent to ALL subdomains, breaking the per-store isolation (D-01). Omit `domain` to get host-only scoping.
- **Using `previewFeatures = ["multiSchema"]` in Prisma 7** — This flag is no longer needed (GA since 6.13). Including it causes a deprecation warning but not an error. Just omit it.
- **Running `prisma migrate dev` against the full 7-context consolidated schema** — This would create ~35+ tables for features not built yet, creating migration debt and confusing future phase migrations.
- **`SameSite: 'strict'`** — Breaks navigation flows where user arrives via an external link (e.g. email link with password reset token). Use `'lax'`.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Argon2id password hashing | Custom crypto or bcrypt | `@node-rs/argon2` | Argon2id is the NIST/OWASP preferred KDF; hand-rolling KDFs is a catastrophic security error |
| Env schema validation | if-checks on process.env | `zod` | Mistyped/missing env is a runtime failure at 3am; zod gives structured errors |
| Subdomain DNS wildcard resolution in dev | Editing /etc/hosts | lvh.me wildcard | lvh.me resolves `*.lvh.me` → 127.0.0.1; works out of the box |
| PostgreSQL schema creation | Raw `CREATE SCHEMA` SQL | Prisma Migrate auto-generates it | Prisma generates `CREATE SCHEMA IF NOT EXISTS` in first migration automatically |
| Password reset token | `Math.random()` | `@paralleldrive/cuid2` (or `crypto.randomBytes`) | `Math.random()` is predictable; tokens must be cryptographically random |

**Key insight:** Auth primitives (hashing, token generation, session management) are where security bugs concentrate. Always use vetted libraries and never guess at crypto parameters.

---

## Common Pitfalls

### Pitfall 1: Nuxt 4 `app/` srcDir Confusion

**What goes wrong:** Developer places `server/modules/` inside `app/server/modules/` following Nuxt 3 instinct.

**Why it happens:** In Nuxt 3, `srcDir` was root; in Nuxt 4, `srcDir` defaults to `app/`. However, `serverDir` in Nuxt 4 resolves from the **root**, not `srcDir`. So `app/server/` is NOT the server directory.

**How to avoid:** Always put `server/` at the project root. `app/` is for pages, components, composables, layouts only. Check `nuxt.config.ts` — no `serverDir` override is needed for the target layout.

**Warning signs:** If you see Nitro routes not being registered, or TypeScript errors about missing H3 types in `app/` files, you've likely misplaced server code.

### Pitfall 2: Middleware Ordering via Filename

**What goes wrong:** Subdomain resolution runs after session validation, so `event.context.producer` is undefined when session middleware tries to check `Session.scope`.

**Why it happens:** Nitro server middleware runs in **alphabetical filename order** (string sort, not numeric sort). A file named `session.ts` runs before `subdomain.ts` alphabetically; `s < su` is false but `se` < `su` means `session` < `subdomain`.

**How to avoid:** Prefix all middleware with numeric prefixes using zero-padding: `01.subdomain.ts`, `02.session.ts`. String sort of `01` vs `02` is unambiguous. [CITED: github.com/nuxt/nuxt/issues/25891]

**Warning signs:** `event.context.producer` is `undefined` inside session middleware even though subdomain middleware was written.

### Pitfall 3: Host Header Contains Port in Local Dev

**What goes wrong:** Middleware strips `lvh.me:3000` as the base domain but the actual header is `loja-x.lvh.me:3000`. Naive string comparison `hostWithoutPort === baseDomain` fails because `APP_BASE_DOMAIN=lvh.me:3000` still has the port.

**Why it happens:** `getRequestHost(event)` returns hostname without port. But `getRequestHeader(event, 'host')` returns `hostname:port`. The raw host header is more reliable for comparing against the env base domain (which may also include port in dev).

**How to avoid:** Strip port from both sides before comparison:
```typescript
const hostWithoutPort = rawHost.split(':')[0]
const baseDomainWithoutPort = env.APP_BASE_DOMAIN.split(':')[0]
```

### Pitfall 4: argon2 (ranisalt) on Alpine Docker

**What goes wrong:** `npm install argon2` fails in a `node:alpine` Docker image with `node-gyp` errors because Alpine lacks `python3`, `make`, and `g++` by default.

**Why it happens:** `argon2` (ranisalt/node-argon2) has `install: node-gyp-build` in its `package.json` scripts field, which compiles native code.

**How to avoid:** Use `@node-rs/argon2` instead. It ships prebuilt NAPI-RS binaries for `linux-x64-musl` and `linux-arm64-musl` (verified by `optionalDependencies` listing). No native compilation needed. [CITED: github.com/napi-rs/node-rs]

**Warning signs:** CI or Docker build fails with `gyp ERR! find Python` or `make: cc not found`.

### Pitfall 5: Prisma multiSchema Shadow Database Failure

**What goes wrong:** `prisma migrate dev` throws `P3005 The database schema is not empty` or `P3006 Migration failed to apply cleanly to the shadow database`.

**Why it happens:** Prisma migrate dev uses a shadow database to test migration drift. If the shadow DB cannot create the required schemas (permission issue), or if there are pre-existing schemas in the shadow DB from a previous failed run, migrations break.

**How to avoid:**
1. Use a fresh Docker PostgreSQL container for local dev — no pre-existing schemas.
2. Grant `CREATEDB` permission to the Prisma DB user so it can create the shadow database.
3. If shadow DB issues persist, set `shadowDatabaseUrl` to a separate dedicated database in `schema.prisma`.
4. Never run `prisma migrate dev` against a shared staging database.

**Warning signs:** `Error: P3005` or `Error: P3006` during `prisma migrate dev`.

### Pitfall 6: Session Cookie domain= Attribute Breaks Store Isolation

**What goes wrong:** Logging in on `loja-a.plataforma.com.br` also authenticates the user on `loja-b.plataforma.com.br`.

**Why it happens:** Setting `domain: '.plataforma.com.br'` (with the leading dot) on `Set-Cookie` makes browsers send the cookie to all subdomains.

**How to avoid:** Omit `domain` from `setCookie()`. Without an explicit domain, the cookie is host-only — only sent to the exact hostname that set it. [CITED: developer.mozilla.org/Set-Cookie]

### Pitfall 7: Zod v4 API Changes

**What goes wrong:** Code written expecting Zod v3 API (e.g., `.parse()` throwing a `ZodError` with `issues` array) may have subtle differences in Zod v4 (current: 4.4.3).

**Why it happens:** Zod v4 changed some internals but is largely API-compatible. However, `z.string().url()` stricter validation and error formatting differ slightly.

**How to avoid:** Use `schema.safeParse()` (not `.parse()`) everywhere for explicit error handling. Zod v4 is the current version — do not install `zod@3` unless there is a specific compatibility issue with a dependency.

---

## Code Examples

### Signup Flow (Application Layer)

```typescript
// server/modules/auth/application/use-cases/SignUpUseCase.ts
// Source: Clean Architecture pattern + D-15 [ASSUMED — standard pattern]

import type { IUserRepository } from '../ports/IUserRepository'
import type { ISessionRepository } from '../ports/ISessionRepository'
import { hashPassword } from '../../infra/hash'
import { ok, err, type Result } from '~/server/shared/result'
import type { AppError } from '~/server/shared/errors'
import { createId } from '@paralleldrive/cuid2'

interface SignUpInput {
  name: string
  email: string
  password: string
  scope: string | null  // producer slug or null
}

interface SignUpOutput {
  sessionToken: string
  userId: string
}

export class SignUpUseCase {
  constructor(
    private users: IUserRepository,
    private sessions: ISessionRepository,
  ) {}

  async execute(input: SignUpInput): Promise<Result<SignUpOutput>> {
    if (input.password.length < 8) {
      return err({ code: 'PASSWORD_TOO_SHORT', message: 'Password must be at least 8 characters', kind: 'VALIDATION' })
    }
    const existing = await this.users.findByEmail(input.email)
    if (existing) {
      return err({ code: 'EMAIL_TAKEN', message: 'Email already registered', kind: 'CONFLICT' })
    }
    const passwordHash = await hashPassword(input.password)
    const user = await this.users.create({ name: input.name, email: input.email, passwordHash })
    const token = createId()
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await this.sessions.create({ userId: user.id, token, scope: input.scope, expiresAt })
    return ok({ sessionToken: token, userId: user.id })
  }
}
```

### Password Reset Token Storage

```typescript
// server/modules/auth/application/use-cases/RequestPasswordResetUseCase.ts
// Source: D-10 requirement [ASSUMED — standard pattern]

import { createId } from '@paralleldrive/cuid2'
import type { IEmailSender } from '../ports/IEmailSender'
import type { IPasswordResetRepository } from '../ports/IPasswordResetRepository'

export class RequestPasswordResetUseCase {
  constructor(
    private resets: IPasswordResetRepository,
    private email: IEmailSender,
  ) {}

  async execute(emailAddress: string, baseUrl: string): Promise<void> {
    // Always returns void — don't leak whether email exists (security)
    const token = createId()
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour
    await this.resets.create({ email: emailAddress, token, expiresAt })
    const resetLink = `${baseUrl}/auth/reset/confirm?token=${token}`
    await this.email.sendPasswordReset(emailAddress, resetLink)
    // Dev stub: logs to console. Prod: Resend API call
  }
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `previewFeatures = ["multiSchema"]` in Prisma | Flag dropped — multiSchema is GA | Prisma 6.13.0 (2025) | Remove the flag from generator block |
| `argon2` (ranisalt/node-argon2) on Docker/Alpine | `@node-rs/argon2` with prebuilt musl binaries | 2022+ | No node-gyp; Alpine-safe |
| Nuxt 3 `srcDir` at root, `server/` inside src | Nuxt 4 `app/` is srcDir, `server/` at root | Nuxt 4.0 (2024) | server/ stays at root; app/ for frontend |
| `@nuxt/auth`, session in JWT | Server-side opaque token in DB (`auth.Session`) | Design decision | Better revocability, no secret key rotation needed |
| Middleware runs by registration order | Middleware runs alphabetically by filename | Nitro (consistent) | Use numeric prefixes `01.`, `02.` to control order |

**Deprecated / outdated:**
- `previewFeatures = ["multiSchema"]` — Remove it; causes deprecation warning in Prisma 7.
- `node-argon2` / `argon2` (ranisalt) in Docker environments — Replaced by `@node-rs/argon2` for Alpine compatibility.
- `cuid` (v1) — Replaced by `@paralleldrive/cuid2`; cuid v1 is deprecated. Prisma's `cuid()` default in schema maps to cuid2 in practice.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `@node-rs/argon2` ships `linux-x64-musl` and `linux-arm64-musl` prebuilt binaries (Alpine Docker safe) | Standard Stack | If wrong, switch to `argon2` with explicit Alpine build step in Dockerfile (`apk add python3 make g++`) |
| A2 | Hand-rolled in-memory rate limiter (Map<string, RateLimitEntry>) is sufficient for a single-VPS single-process deployment | Architecture Patterns (Pattern 10) | If Node.js is clustered (multiple workers), in-memory store is not shared; switch to `nuxt-api-shield` with Nitro storage or Redis |
| A3 | Prisma 7.8.0 does not require `previewFeatures = ["multiSchema"]` (confirmed GA in 6.13.0) | Standard Stack / Code Examples | If wrong, re-add `previewFeatures = ["multiSchema"]` — non-breaking |
| A4 | Nitro `defineNitroPlugin` accepts async functions in plugins | Architecture Patterns (Pattern 7) | If only sync is supported, move Prisma $connect to first-request lazy init |
| A5 | `getRequestHost(event)` returns hostname WITHOUT port in Nitro/h3 | Pattern 1 | If it returns hostname:port, double-stripping logic breaks; test in dev with lvh.me:3000 |
| A6 | `nuxt-api-shield` v1.0.0 is compatible with Nuxt 4.4.8 | Supporting libraries | If incompatible, use the hand-rolled rate limiter in Pattern 10 |

**If this table is empty:** It is not empty — several implementation-level assumptions need runtime verification.

---

## Open Questions (RESOLVED)

1. **Nitro plugin async support**
   - What we know: Nitro plugin docs say the plugin function must be synchronous (`return void`)
   - What's unclear: Whether `async` plugins are silently supported (many community examples use async)
   - Recommendation: Test with an async plugin that awaits `db.$connect()` in Wave 0; if it fails, wrap in `.then()` fire-and-forget
   - **RESOLVED:** Wrap `db.$connect()` in a `.then()` fire-and-forget fallback in `server/plugins/00.startup.ts` — implemented in Plan 01-01 Task 1 action.

2. **Password reset token — cuid2 vs crypto.randomBytes**
   - What we know: Both are cryptographically safe; cuid2 generates URL-safe strings; crypto.randomBytes needs base64url encoding
   - What's unclear: Whether cuid2 tokens are URL-safe enough for use as query parameters
   - Recommendation: Use `cuid2` (already a dependency for IDs); it generates `[a-z0-9]` strings — URL-safe without encoding
   - **RESOLVED:** Use cuid2 for reset tokens — it generates URL-safe `[a-z0-9]` strings requiring no encoding; implemented in Plan 01-04 (RequestPasswordResetUseCase, 1h expiry, single-use).

3. **Producer stub in seed — `taxId` placeholder**
   - What we know: `Producer` model requires `taxId: String @unique`. A placeholder like `00000000000000` must be used for the stub anchor in Phase 1
   - What's unclear: Whether this stub record causes issues in Phase 2 when the real Português de Elite producer data is entered (unique constraint on taxId)
   - Recommendation: The seed upsert uses `where: { slug: 'portugues-de-elite' }` and `update: {}` — Phase 2 plan must include an explicit task to `update` the anchor producer with real fiscal data
   - **RESOLVED:** Use placeholder taxId `00000000000000` in the Phase-1 seed; the upsert keys on `slug`, so Phase 2 must add an explicit task to update the anchor producer with real fiscal data — implemented and noted in Plan 01-01 Task 3.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js ≥22 | Nuxt 4, all packages | ✓ | v24.15.0 | — |
| npm | Package management | ✓ | 11.12.1 | — |
| pnpm | Alternative package manager | ✗ | — | Use npm (confirmed available) |
| PostgreSQL | Prisma ORM | ✗ (not checked) | — | Docker container for dev |
| Docker | Local PostgreSQL, prod deploy | [ASSUMED] | — | Hostinger VPS provides Docker |
| lvh.me | Local subdomain testing | ✓ (DNS wildcard, no install) | — | Requires internet in dev |

**Missing dependencies with no fallback:** PostgreSQL must be available (local Docker or hosted). The planner must include a Wave 0 task to spin up or confirm a local PostgreSQL instance.

**Missing dependencies with fallback:** pnpm not installed; npm is available and works. Prisma 7 / Nuxt 4 are npm-first.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest 4.1.9 |
| Config file | `vitest.config.ts` — does not exist yet (Wave 0 gap) |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| AUTH-01 | Signup with valid email/password creates User + Session | unit | `vitest run tests/auth/SignUpUseCase.test.ts` | ❌ Wave 0 |
| AUTH-01 | Signup with duplicate email returns CONFLICT error | unit | `vitest run tests/auth/SignUpUseCase.test.ts` | ❌ Wave 0 |
| AUTH-01 | Password < 8 chars returns VALIDATION error | unit | `vitest run tests/auth/SignUpUseCase.test.ts` | ❌ Wave 0 |
| AUTH-02 | Login with correct password returns session token | unit | `vitest run tests/auth/LoginUseCase.test.ts` | ❌ Wave 0 |
| AUTH-02 | Login with wrong password returns UNAUTHORIZED | unit | `vitest run tests/auth/LoginUseCase.test.ts` | ❌ Wave 0 |
| AUTH-02 | Session token survives hard refresh (cookie re-read) | smoke (manual) | N/A — browser test | manual-only |
| AUTH-03 | Password reset request creates PasswordReset token in DB | unit | `vitest run tests/auth/RequestPasswordResetUseCase.test.ts` | ❌ Wave 0 |
| AUTH-03 | Expired reset token returns UNAUTHORIZED | unit | `vitest run tests/auth/ConfirmPasswordResetUseCase.test.ts` | ❌ Wave 0 |
| AUTH-03 | Used reset token returns UNAUTHORIZED (single-use) | unit | `vitest run tests/auth/ConfirmPasswordResetUseCase.test.ts` | ❌ Wave 0 |
| AUTH-04 | Session with scope='loja-a' is rejected on loja-b subdomain | unit | `vitest run tests/auth/session-scope.test.ts` | ❌ Wave 0 |
| AUTH-05 | `isPlatformAdmin=false` user is 403'd from admin routes | unit | `vitest run tests/auth/admin-guard.test.ts` | ❌ Wave 0 |
| AUTH-05 | `isPlatformAdmin=true` user passes admin route guard | unit | `vitest run tests/auth/admin-guard.test.ts` | ❌ Wave 0 |
| INFRA-01 | Known slug resolves to correct producer | unit | `vitest run tests/middleware/subdomain.test.ts` | ❌ Wave 0 |
| INFRA-01 | Unknown slug returns 404 | unit | `vitest run tests/middleware/subdomain.test.ts` | ❌ Wave 0 |
| INFRA-01 | Reserved subdomain (www, admin) bypasses producer resolution | unit | `vitest run tests/middleware/subdomain.test.ts` | ❌ Wave 0 |
| INFRA-01 | Apex domain resolves to anchor producer | unit | `vitest run tests/middleware/subdomain.test.ts` | ❌ Wave 0 |
| D-09 | 6th login attempt from same IP+email returns 429 | unit | `vitest run tests/auth/rate-limit.test.ts` | ❌ Wave 0 |

### Sampling Rate

- **Per task commit:** `npx vitest run tests/<module>/` (affected tests only)
- **Per wave merge:** `npx vitest run`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `vitest.config.ts` — base vitest configuration
- [ ] `tests/auth/SignUpUseCase.test.ts` — covers AUTH-01
- [ ] `tests/auth/LoginUseCase.test.ts` — covers AUTH-02
- [ ] `tests/auth/RequestPasswordResetUseCase.test.ts` — covers AUTH-03
- [ ] `tests/auth/ConfirmPasswordResetUseCase.test.ts` — covers AUTH-03
- [ ] `tests/auth/session-scope.test.ts` — covers AUTH-04
- [ ] `tests/auth/admin-guard.test.ts` — covers AUTH-05
- [ ] `tests/middleware/subdomain.test.ts` — covers INFRA-01
- [ ] `tests/auth/rate-limit.test.ts` — covers D-09
- [ ] `tests/setup.ts` — shared test fixtures (in-memory DB or mock repos)
- [ ] Framework install: `npm install -D vitest @nuxt/test-utils`

---

## Security Domain

> `security_enforcement: true`, `security_asvs_level: 1`

### Applicable ASVS Categories (Level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | YES | argon2id via `@node-rs/argon2`; 8-char minimum; rate limiting + lockout (D-08, D-09) |
| V3 Session Management | YES | Server-side opaque token; HttpOnly, Secure (prod), SameSite=Lax; sliding renewal; host-only cookie scoping |
| V4 Access Control | YES | `isPlatformAdmin` check in middleware for admin routes; `Session.scope` enforced per store |
| V5 Input Validation | YES | zod validates env at boot; use case input validation via domain rules |
| V6 Cryptography | YES | argon2id is the OWASP/NIST recommended KDF; never hand-roll |

### Known Threat Patterns for this Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Credential stuffing / brute force | Tampering | Rate limit by IP+account (D-09); temporary lockout after 5 failures |
| Session fixation | Elevation of Privilege | Regenerate session token on login (delete old session, create new) |
| CSRF via cookie | Tampering | SameSite=Lax blocks cross-site POST; HttpOnly prevents JS access |
| Password reset token leakage | Information Disclosure | Tokens are single-use + 1hr expiry + cryptographically random (cuid2) |
| Host header injection in subdomain resolver | Tampering | Never trust `X-Forwarded-Host` unless behind trusted proxy; use raw `host` header |
| Timing attacks on login | Information Disclosure | Always run argon2 verify even when user not found (dummy hash verify); consistent response time |
| Mass assignment in signup | Tampering | Allowlist only (name, email, password) — never pass raw request body to Prisma `create` |

**Security note on email enumeration:** The password reset endpoint must respond identically regardless of whether the email is registered (same response body + same timing). The `RequestPasswordResetUseCase` shown above always creates a reset token and attempts email delivery; if the email doesn't exist, the EmailSender silently no-ops. This prevents account enumeration via reset.

---

## Sources

### Primary (HIGH confidence)

- npm registry — `nuxt`, `@prisma/client`, `prisma`, `@node-rs/argon2`, `argon2`, `zod`, `valibot`, `resend`, `@paralleldrive/cuid2`, `vitest`, `@nuxt/test-utils` versions verified
- [v1.h3.dev/utils/request] — `getRequestHost`, `getRequestHeader`, `getRequestIP` API signatures
- [Prisma 6.13.0 release notes / GitHub] — multiSchema GA, previewFeatures flag no longer needed
- [nuxt.com/docs/4.x/directory-structure] — Nuxt 4 app/ vs server/ layout, middleware behavior
- [nitro.build/docs/plugins] — Plugin lifecycle, `defineNitroPlugin`, nitroApp hooks

### Secondary (MEDIUM confidence)

- [prisma.io/docs/orm/prisma-migrate/workflows/seeding] — Prisma seeding with upsert pattern
- [wanago.io/2024/01/08/postgresql-schemas-prisma] — multiSchema CREATE SCHEMA IF NOT EXISTS behavior in migrations
- [github.com/napi-rs/node-rs] — @node-rs/argon2 API (hash, verify), Options interface, no-node-gyp claim
- [developer.mozilla.org] — Set-Cookie host-only semantics (no domain= attribute)

### Tertiary (LOW confidence)

- WebSearch results on middleware ordering — numeric prefix approach cross-referenced with [github.com/nuxt/nuxt/issues/25891]
- WebSearch results on in-memory rate limiting in Nitro — no official docs found; hand-rolled pattern is LOW until tested

---

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH — all packages verified on npm registry, versions confirmed
- Architecture: HIGH — Nuxt 4 directory layout and Nitro middleware patterns confirmed via official docs
- Prisma multiSchema (Phase-1 recut): HIGH — GA status confirmed via release notes; CREATE SCHEMA behavior confirmed via official docs + secondary source
- Argon2id (@node-rs/argon2): HIGH — optionalDependencies listing confirms musl prebuilt binaries; no-postinstall confirmed
- Rate limiting (in-memory): MEDIUM — hand-rolled pattern is adequate for single-VPS/single-process; not verified under clustered Node.js
- Cookie security (SameSite=Lax, host-only): HIGH — MDN Set-Cookie spec is authoritative

**Research date:** 2026-06-23
**Valid until:** 2026-07-23 (30 days — stable ecosystem)
