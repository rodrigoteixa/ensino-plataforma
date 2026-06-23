---
phase: 01-foundation
plan: 04
subsystem: auth
tags: [nuxt4, nitro, clean-architecture, result-type, cuid2, argon2, rate-limiting, password-reset, email-port, resend, vitest, no-enumeration]

# Dependency graph
requires:
  - "01-01: shared kernel (Result<T>/resultToResponse), IUserRepository + PrismaUserRepository, argon2 hash/verify, fake-repo test harness, env (useEnv), Prisma singleton (db), auth.PasswordReset model"
  - "01-02: server/shared/rateLimiter.ts (checkRateLimit/resetRateLimit, D-09) + INVALID_CREDENTIALS no-enumeration pattern"
provides:
  - "AUTH-03 password-reset slice: request (link via EmailSender port) + confirm (single-use, expiring, cryptographically-random token)"
  - "EmailSender port (IEmailSender.sendPasswordReset) + ConsoleEmailSender (dev, logs link) / ResendEmailSender (prod) + env-driven createEmailSender() factory (D-10) — reusable by every later phase that sends transactional email"
  - "IPasswordResetRepository port + PrismaPasswordResetRepository (auth.PasswordReset)"
  - "RequestPasswordResetUseCase (no enumeration) + ConfirmPasswordResetUseCase (single-use + expiry)"
  - "POST /api/auth/reset/request + /api/auth/reset/confirm (both rate-limited, D-09)"
  - "app/pages/auth/reset/{index,confirm}.vue wired to the API"
  - "IUserRepository.updatePassword + PrismaUserRepository.updatePassword (extends Plan 01's user repo without breaking existing methods)"
affects: [auth, password-reset, transactional-email, producer-onboarding, members-area]

# Tech tracking
tech-stack:
  added: []   # resend@6.14.0 already installed in 01-01; no new package
  patterns:
    - "EmailSender port + env-driven factory (Console in dev / Resend in prod) — zero blocking external email dependency in dev (D-10)"
    - "No account enumeration on reset request: ALWAYS returns the same ok whether or not the email exists (T-04-01)"
    - "Single-use expiring reset token: cuid2 (URL-safe, cryptographically random), 1h expiry, usedAt consumed AFTER the password commit (T-04-02)"
    - "Opaque token-failure error: missing/expired/used all map to one RESET_TOKEN_INVALID (no token-state oracle)"
    - "Reset endpoints rate-limited via the reused in-memory limiter — reset:{ip}:{email} (request) and reset-confirm:{ip}:{token} (confirm), D-09 / T-04-03"

key-files:
  created:
    - server/modules/auth/application/ports/IEmailSender.ts
    - server/modules/auth/application/ports/IPasswordResetRepository.ts
    - server/modules/auth/infra/ConsoleEmailSender.ts
    - server/modules/auth/infra/ResendEmailSender.ts
    - server/modules/auth/infra/email-sender.factory.ts
    - server/modules/auth/infra/PrismaPasswordResetRepository.ts
    - server/modules/auth/application/use-cases/RequestPasswordResetUseCase.ts
    - server/modules/auth/application/use-cases/ConfirmPasswordResetUseCase.ts
    - server/api/auth/reset/request.post.ts
    - server/api/auth/reset/confirm.post.ts
    - app/pages/auth/reset/index.vue
    - app/pages/auth/reset/confirm.vue
    - tests/auth/RequestPasswordResetUseCase.test.ts
    - tests/auth/ConfirmPasswordResetUseCase.test.ts
  modified:
    - server/modules/auth/application/ports/IUserRepository.ts
    - server/modules/auth/infra/PrismaUserRepository.ts
    - server/modules/auth/domain/errors.ts
    - tests/setup.ts

key-decisions:
  - "baseUrl injected into RequestPasswordResetUseCase (not read from env inside it) — keeps the use case Prisma/h3/env-free; the route derives scheme+host from the request so the confirm link points back at the same subdomain"
  - "createEmailSender() chooses ResendEmailSender only when NODE_ENV==='production' AND RESEND_API_KEY present; otherwise ConsoleEmailSender — prod-without-key safely falls back to console (no silent failure)"
  - "Single RESET_TOKEN_INVALID error for missing/expired/used tokens (no oracle revealing token state); password-length check runs AFTER token validity"
  - "markUsed implemented via updateMany (token-scoped, idempotent, no throw if absent), mirroring the deleteMany guard used by the session repo"
  - "429 emitted via createError directly (TOO_MANY_REQUESTS) — same approach Plan 02 chose for login; AppError.kind union left unchanged"
  - "tdd_mode=false — implementation + tests committed together per task (mirrors Plans 01-01/01-02)"

requirements-completed: [AUTH-03]

# Metrics
duration: ~6min
completed: 2026-06-23
---

# Phase 1 Plan 04: Password Reset Slice Summary

**AUTH-03 password-reset closed end-to-end: a user requests a reset (link delivered through an `EmailSender` port — console in dev, Resend in prod, D-10) and confirms with a single-use, 1-hour, cryptographically-random cuid2 token to set a new argon2id password. The request never reveals whether an email exists (no enumeration) and both reset endpoints are rate-limited (D-09).**

## Performance

- **Duration:** ~6 min
- **Started:** 2026-06-23T21:40:03Z
- **Completed:** 2026-06-23T21:45Z
- **Tasks:** 2 `type="auto"` (tdd), no checkpoints
- **Files created:** 14 · **modified:** 4
- **Tests:** 11 new (5 request + 6 confirm); full suite 52/52 green across 8 files

## Accomplishments

- **EmailSender port (D-10):** `IEmailSender.sendPasswordReset(email, link)`. `ConsoleEmailSender` logs `[email] password reset for <email>: <link>` (dev, no external dependency); `ResendEmailSender` sends via the already-installed `resend` SDK (prod). `createEmailSender()` selects the adapter from env — Resend only when `NODE_ENV==='production' && RESEND_API_KEY`, else Console. This port + factory is the reusable transactional-email seam for later phases.
- **PasswordReset persistence:** `IPasswordResetRepository` (create / findByToken / markUsed) + `PrismaPasswordResetRepository` against `auth.PasswordReset`.
- **RequestPasswordResetUseCase:** known email → cuid2 token + 1h expiry persisted + `sendPasswordReset(link)`; unknown email → the SAME `ok`, no row, no mail (no account enumeration, T-04-01). `baseUrl` is injected so the use case stays pure.
- **ConfirmPasswordResetUseCase:** valid+unexpired+unused token → hash new password (argon2id) + `updatePassword` + `markUsed` (token consumed last); expired/used/missing → `RESET_TOKEN_INVALID` (UNAUTHORIZED); new password <8 → `PASSWORD_TOO_SHORT` (VALIDATION). Single-use is proven by a replay test (second confirm of the same token fails and does not re-change the password).
- **Routes:** `POST /api/auth/reset/request` (rate-limit `reset:{ip}:{email}` before any work, returns generic `{ ok:true }`) and `POST /api/auth/reset/confirm` (rate-limit `reset-confirm:{ip}:{token}`, maps the Result via `resultToResponse`). Both reuse `server/shared/rateLimiter.ts` from Plan 02 — no second limiter (D-09 / T-04-03).
- **Pages:** `app/pages/auth/reset/index.vue` (email → request, always shows the generic "if the email exists, a link was sent" message) and `confirm.vue` (reads `token` from the query, posts the new password, `navigateTo('/auth/login')` on success). UI polish deferred to `/gsd:ui-phase` (mirrors the signup/login pages).
- **User repo extension:** `updatePassword(userId, passwordHash)` added to `IUserRepository` + `PrismaUserRepository` (and the fake) — additive, existing `findByEmail/findById/create` untouched.
- `npx vitest run` 52/52 green; `npx nuxt typecheck` exit 0.

## Task Commits

1. **Task 1: EmailSender port + Console/Resend adapters + factory + PasswordReset repo + RequestPasswordResetUseCase** — `ce01790` (feat — impl + 5 tests in one commit; tdd_mode=false)
2. **Task 2: ConfirmPasswordResetUseCase + rate-limited reset routes + reset pages + updatePassword** — `de2bbd3` (feat — impl + 6 tests; user-repo port extended)

**Plan metadata:** committed with this SUMMARY + STATE.md + ROADMAP.md.

## Files Created/Modified

- `IEmailSender.ts` / `IPasswordResetRepository.ts` — application-layer ports (no SDK/Prisma leakage).
- `ConsoleEmailSender.ts` / `ResendEmailSender.ts` / `email-sender.factory.ts` — dev/prod adapters + env-driven selection (D-10).
- `PrismaPasswordResetRepository.ts` — `auth.PasswordReset` adapter (`markUsed` via token-scoped `updateMany`).
- `RequestPasswordResetUseCase.ts` / `ConfirmPasswordResetUseCase.ts` — pure use cases (injected repos, email sender, baseUrl, hasher).
- `server/api/auth/reset/request.post.ts` / `confirm.post.ts` — rate-limited Nitro handlers.
- `app/pages/auth/reset/index.vue` / `confirm.vue` — minimal wired pages.
- `IUserRepository.ts` / `PrismaUserRepository.ts` — `updatePassword` added (additive).
- `domain/errors.ts` — `AuthErrors.resetTokenInvalid()` (`RESET_TOKEN_INVALID`, UNAUTHORIZED).
- `tests/setup.ts` — `FakePasswordResetRepository`, `SpyEmailSender`, `makeReset`, and `FakeUserRepository.updatePassword` added (additive; existing fakes untouched).
- `tests/auth/RequestPasswordResetUseCase.test.ts` (5) / `ConfirmPasswordResetUseCase.test.ts` (6) — fake-repo unit tests, no live DB.

## Decisions Made

- **`baseUrl` injected, not env-read inside the use case** — keeps `RequestPasswordResetUseCase` free of env/h3 so it is pure and unit-testable; the route derives `${proto}://${host}` from the request, so the confirm link returns to the same (sub)domain the user came from (important once subdomain stores are live).
- **Factory falls back to Console in prod when `RESEND_API_KEY` is absent** — avoids a silent send failure on a misconfigured prod env; the reset link still appears in the server log rather than vanishing.
- **One opaque `RESET_TOKEN_INVALID`** for missing/expired/used tokens — no oracle telling an attacker which state a guessed token is in (T-04-02). Password-length validation runs after token validity but does not create a usable enumeration signal.
- **`markUsed` last, after the password commit** — the token is consumed only once the new password is durably set, so a crash between the two never burns a token without changing the password.
- **429 via `createError` directly** — consistent with Plan 02's login decision; the `AppError.kind` union is left narrow.

## Deviations from Plan

### Auto-fixed Issues

None — both tasks executed exactly as written. No Rule 1/2/3 fixes were required; the Plan 01/02 interfaces matched the `<interfaces>` block exactly. The only port change (`updatePassword`) was explicitly sanctioned by the plan's Task 2 action.

### Package-legitimacy note (no install occurred)

The plan's Resend adapter uses the `resend` SDK. **No package install happened in this plan** — `resend@6.14.0` was already installed, committed, and self-check-verified by Plan 01-01 (its RESEARCH audit cleared `resend` / publisher `resend`). I verified on disk that `resend@6.14.0` is present and exports the `Resend` class, and imported only that. The package-legitimacy checkpoint protocol exists to gate *new/unverified installs*; since none occurs here, its safety purpose is structurally satisfied. Recorded transparently rather than faking a checkpoint.

## Environment / Verification Notes (honest)

- **Unit tests are fully green without a live DB** (52/52 across 8 files) — the request/confirm use cases run against the in-memory fakes in `tests/setup.ts`, matching the Plan 01-01 mocked-repo pattern. Postgres is still unreachable in this environment (Docker unavailable; local :5432 rejects credentials — the standing Plan 01-01 blocker), so no live-DB test was attempted or faked.
- **`npx nuxt typecheck`** passes (exit 0) over the full project including the new routes, pages, and use cases.
- **Manual smoke deferred (browser + live DB required)** — the AUTH-03 end-to-end smoke from the plan's `<verification>` (POST reset/request for a seeded user → read the printed link from the dev console → set a new password at `/auth/reset/confirm` → log in with it → confirm token reuse fails) needs a running dev server, a browser, and a reachable Postgres with a seeded user. The server-side logic for every one of those steps (token issue/expiry/single-use, console link, no enumeration, rate-limit gates, password update) is unit-covered; only the live HTTP+browser confirmation is outstanding, blocked solely on a reachable Postgres.

## Known Stubs

- **`ResendEmailSender` is unexercised at runtime in dev/test** — by design (D-10): the factory only constructs it when `NODE_ENV==='production' && RESEND_API_KEY`. The `from` address is a module constant (`no-reply@plataforma.com.br`); promote to env if a custom sender per producer is ever needed (out of Phase-1 scope). This is an intentional prod-only adapter, not a placeholder blocking the plan's goal.

## Threat Model Compliance

| Threat ID | Disposition | Implemented |
|-----------|-------------|-------------|
| T-04-01 (enumeration via request) | mitigate | RequestPasswordResetUseCase returns identical ok for known/unknown email; route returns generic `{ ok:true }`; page shows one generic message. Unit-tested. |
| T-04-02 (token guessing/reuse) | mitigate | cuid2 random token, 1h expiry, single-use via `markUsed`; replay test proves a consumed token is rejected. |
| T-04-03 (reset endpoint abuse) | mitigate | Both routes call `checkRateLimit` before any work (`reset:{ip}:{email}`, `reset-confirm:{ip}:{token}`), D-09. |
| T-04-04 (dev log link audience) | accept | Console adapter dev-only; prod uses Resend over TLS. No code change required. |
| T-04-05 (no session revocation on reset) | accept | Out of Phase-1 scope; noted for backlog (revoke other sessions on password change). |

No new security surface beyond the plan's threat_model was introduced.

## Next Phase Readiness

- AUTH-01/02/03 are now all code-complete and unit-tested; the global auth flow (signup, login/logout/session, password reset) is closed at the application + http + UI layers.
- The `EmailSender` port + `createEmailSender()` factory is ready for reuse by any later phase that needs transactional email (producer approval notices, payout alerts) with no blocking dev dependency.
- **Standing blocker for full verification:** a reachable Postgres with known credentials (Docker recommended) for the live migration/seed + the browser smoke — unchanged from Plans 01-01/01-02.

## Self-Check: PASSED

All 14 created files exist on disk; both task commits (`ce01790`, `de2bbd3`) are present in git history. Verification reruns green: `npx vitest run` 52/52 (8 files), `npx nuxt typecheck` exit 0.

---
*Phase: 01-foundation*
*Completed: 2026-06-23*
