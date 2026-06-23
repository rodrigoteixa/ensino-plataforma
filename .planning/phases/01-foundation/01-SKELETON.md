# Walking Skeleton — Plataforma de Ensino (multi-produtor)

**Phase:** 1
**Generated:** 2026-06-23

## Capability Proven End-to-End

> One sentence: the smallest user-visible capability that exercises the full stack.

A visitor can open the running Nuxt 4 app at `lvh.me:3000`, submit the signup form, have a real `auth.User` row written to PostgreSQL, receive a host-only session cookie, and land on an authenticated dashboard page that reads their own user back from the database — all via a documented `pnpm dev` (+ Docker Postgres) command.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Nuxt 4.4.x + Nitro | Locked by project design (CLAUDE.md). Nuxt 4 is current GA; `server/` is root-relative (not under `app/`). |
| Server layout | Clean Architecture per context: `server/modules/<ctx>/{domain,application,infra,http}` + `server/shared/` + `server/middleware/` | Mandated by ARCHITECTURE.md §2. Dependency direction `http → application → domain`; domain never imports Prisma. |
| Data layer | PostgreSQL via Prisma 7 (multiSchema GA — no `previewFeatures` flag) | Locked by design. Phase-1 LIVE schema is a recut subset: `auth` + minimal `producer` stub only (D-13). Consolidated 7-context file preserved at `DOCS/schema-reference.prisma`. |
| Migrations | `prisma migrate dev --name init_auth_producer` (dev) / `prisma migrate deploy` (prod) (D-14) | Migrations, not raw `db push` — auditable migration history per phase. |
| ID / money conventions | `cuid()` IDs (cuid2 in practice via `@paralleldrive/cuid2`); money in centavos (Int) | Locked by CLAUDE.md. Not heavily exercised in Phase 1 but conventions set here. |
| Auth — password | argon2id via `@node-rs/argon2` (Alpine/musl prebuilt, no node-gyp) | D-08. OWASP-preferred KDF; avoids `argon2` (ranisalt) Docker build failures. |
| Auth — session | Server-side opaque token in `auth.Session`; HttpOnly host-only cookie (no `domain=`); `SameSite=Lax`; `Secure` in prod only; `Session.scope` = producer slug (D-01, D-02, D-03) | Revocable, no JWT secret rotation. Host-only cookie gives per-store isolation. |
| Result pattern | Hand-rolled `Result<T, AppError>` discriminated union + central http error mapper → `{ error: { code, message } }` (D-15) | Trivial type; no `neverthrow` dependency. Inherited by every later phase. |
| Env validation | `zod` schema parsed at boot in a Nitro plugin; fail fast on missing required var (D-16) | Catches misconfiguration at startup, not at 3am runtime. |
| Email delivery | `EmailSender` port; dev `ConsoleEmailSender` prints reset link to log; `ResendEmailSender` prod adapter wired by env (D-10) | No blocking external email dependency in Phase 1. |
| Local dev domains | `lvh.me` wildcard (`*.lvh.me → 127.0.0.1`); `APP_BASE_DOMAIN` env drives base domain | D-07. Zero `/etc/hosts` editing; any slug works. |
| Test runner | vitest 4.x + `@nuxt/test-utils` | Unit tests for domain/application/middleware; smoke for full-stack. |
| Package manager | npm (pnpm not installed in env; npm confirmed available) | RESEARCH Environment Availability. Note: VALIDATION.md mentions `pnpm test` — actual commands use `npx vitest` / npm scripts. |

## Stack Touched in Phase 1

- [x] Project scaffold (Nuxt 4, Nitro build, lint config, vitest runner)
- [x] Routing — real Nitro API routes (`/api/auth/*`) + real Nuxt pages (`/auth/signup`, dashboard)
- [x] Database — real read (authed dashboard reads `User`) AND real write (signup inserts `User` + `Session`)
- [x] UI — interactive signup form wired to `POST /api/auth/signup`
- [x] Deployment — documented local full-stack run command (`docker compose up` Postgres + `npm run dev`) in README; production Docker/Nginx/Certbot deferred to Phase 6 (INFRA-02)

## Out of Scope (Deferred to Later Slices)

> Anything that is *not* in the skeleton. Explicit so future phases do not re-litigate Phase 1's minimalism.

- Real anchor producer Português de Elite + 0%-commission plan (PROD-06) — Phase 1 seeds only a **stub** anchor producer so apex resolution has a target.
- Producer self-registration, KYC state machine, Asaas subaccount webhook (PROD-01..05) — Phase 2.
- Email verification at signup (`emailVerified` stays nullable/unused).
- Cross-store SSO (explicitly rejected, D-01).
- Custom domain (CNAME) resolution (`Producer.customDomain` exists but unused).
- The other 5 contexts (catalog, commerce, billing, learning, analytics) — scaffolded in the phases that first use them (D-12). No empty dead folders.
- Production deploy (Docker + Nginx + Certbot + wildcard SSL) — Phase 6 (INFRA-02).
- Auth UI polish / formal design contract — operator chose `--skip-ui`; screens are minimal/utilitarian. A dedicated `/gsd:ui-phase` pass refines them later.

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- **Phase 2 — Producer Onboarding:** visitor self-registers as a producer (DRAFT + OWNER member + unique slug), submits KYC, status mirrors Asaas subaccount via webhook to APPROVED/REJECTED; real anchor PdE on 0% plan.
- **Phase 3 — Course Authoring & Moderation:** APPROVED producer builds a course (modules/lessons, free-preview), submits for moderation; super-admin publishes.
- **Phase 4 — Checkout & Payments:** student PIX checkout, idempotent signed webhook, non-custody gateway split, `takeRateSnapshot`, 7-day guarantee, refunds.
- **Phase 5 — Billing & Payout:** ledger PENDING→AVAILABLE promotion cron, producer payout via gateway + webhook confirmation.
- **Phase 6 — Members Area, Learning & Compliance:** subdomain-scoped members area, lesson access control, progress tracking, LGPD baseline, production deploy.
