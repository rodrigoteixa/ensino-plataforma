---
phase: 1
slug: foundation
status: draft
nyquist_compliant: true
wave_0_complete: false
created: 2026-06-23
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest 4.1.9 (Wave 0 installs — greenfield repo, no framework yet) |
| **Config file** | `vitest.config.ts` — Wave 0 (01-01 Task 0) creates it |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run tests/<module>/` (affected tests)
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| T0 — Scaffold Nuxt 4 + test runner + DB harness | 01-01 | 1 | AUTH-01, AUTH-02 | T-01-SC | Audited package set only; no out-of-set installs | scaffold | `npx vitest run --reporter=verbose 2>&1 \| head -5; test -f nuxt.config.ts && test -f vitest.config.ts && test -f docker-compose.yml && echo SCAFFOLD_OK` | ❌ W0 | ⬜ pending |
| T1 — Shared kernel + SignUpUseCase | 01-01 | 1 | AUTH-01 | T-01-01, T-01-02, T-01-04 | argon2id hash (no plaintext); mass-assignment allowlist; env fail-fast | unit | `npx vitest run tests/auth/SignUpUseCase.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| T2 — Prisma recut + infra repos + signup route/page + dashboard | 01-01 | 1 | AUTH-01, AUTH-02 | T-01-03, T-01-05 | Host-only session cookie (no domain=); /api/me reads own session only | typecheck/integration | `npx prisma validate && test "$(grep -c '@@schema(\"catalog\")' prisma/schema.prisma)" = "0" && grep -q 'model User' prisma/schema.prisma && test -f DOCS/schema-reference.prisma && npx nuxt typecheck 2>&1 \| tail -3` | ❌ W0 | ⬜ pending |
| T3 [BLOCKING] — First migration + idempotent seed | 01-01 | 1 | AUTH-01 | T-01-04 | Super-admin seeded from env; idempotent upsert (no dup leak) | integration | `docker compose up -d && npx prisma migrate deploy && npm run db:seed && npm run db:seed && ls prisma/migrations/*/migration.sql >/dev/null && echo MIGRATE_SEED_OK` | ❌ W0 | ⬜ pending |
| T1 — LoginUseCase + LogoutUseCase + routes + login page | 01-02 | 2 | AUTH-02 | T-02-02, T-02-03 | Fresh token (no fixation); dummy-hash verify (no enumeration) | unit | `npx vitest run tests/auth/LoginUseCase.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| T2 — In-memory rate limiter + lockout wired into login | 01-02 | 2 | AUTH-02 (D-09) | T-02-01, T-02-05 | Rate limit IP+account, 5/15min + lockout; reset on success | unit | `npx vitest run tests/auth/rate-limit.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| T1 — Producer stub + pure host parser + subdomain middleware | 01-03 | 2 | INFRA-01 | T-03-01, T-03-05 | Raw host (not X-Forwarded-Host); explicit reserved-set bypass | unit | `npx vitest run tests/middleware/subdomain.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| T2 — Session-scope enforcement + super-admin guard | 01-03 | 2 | AUTH-04, AUTH-05 | T-03-02, T-03-03 | Cross-store session rejected; isPlatformAdmin gate server-side | unit | `npx vitest run tests/auth/session-scope.test.ts tests/auth/admin-guard.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| T1 — EmailSender port + adapters + factory + reset repo + RequestPasswordResetUseCase | 01-04 | 3 | AUTH-03 | T-04-01 | Identical response regardless of email existence (no enumeration) | unit | `npx vitest run tests/auth/RequestPasswordResetUseCase.test.ts --reporter=verbose` | ❌ W0 | ⬜ pending |
| T2 — ConfirmPasswordResetUseCase + reset routes (rate-limited) + reset pages | 01-04 | 3 | AUTH-03 (D-09) | T-04-02, T-04-03 | Single-use + 1h-expiry cuid2 token; reset endpoints rate-limited | unit | `npx vitest run tests/auth/ConfirmPasswordResetUseCase.test.ts --reporter=verbose && npx nuxt typecheck 2>&1 \| tail -3` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

> Note: the 01-02 package-legitimacy `checkpoint:human-verify` task is a blocking-human gate, not a code task, so it carries no automated row here. Its threat coverage is T-01-SC (audited above in 01-01 T0).

---

## Wave 0 Requirements

- [ ] Install vitest + `@nuxt/test-utils` + create `vitest.config.ts` (01-01 Task 0)
- [ ] `tests/setup.ts` — in-memory fake `IUserRepository` / `ISessionRepository` for use-case unit tests (01-01 Task 0)
- [ ] Docker Postgres harness (`docker-compose.yml`) for the BLOCKING migration + seed (01-01 Task 0 + Task 3)
- [ ] Shared fixtures (test user, stub anchor producer slug `portugues-de-elite`, lvh.me host helpers)

*Wave 0 completes during execution, not planning.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Session token survives a hard refresh (cookie re-read) | AUTH-02 | Browser cookie round-trip is not unit-testable | Sign up / log in at `lvh.me:3000`, hard-refresh `/dashboard`, confirm still authenticated |
| Password-reset email link surfaces in dev | AUTH-03 | Dev `ConsoleEmailSender` prints to server log (D-10) | Trigger reset, confirm the link is printed to the server console |
| Subdomain resolution in a real browser | INFRA-01 | Wildcard host behavior (lvh.me) | Visit `loja-x.lvh.me:3000` / `portugues-de-elite.lvh.me:3000` / `nope.lvh.me:3000` (404) / `admin.lvh.me:3000` (bypass) |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references (completes during execution)
- [x] No watch-mode flags (all commands use `vitest run`)
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** Nyquist coverage confirmed — every implementation task carries an automated verify command. Wave 0 setup (test framework + fixtures) is the only outstanding gate and completes during execution.
