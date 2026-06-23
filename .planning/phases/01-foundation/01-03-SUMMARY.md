---
phase: 01-foundation
plan: 03
subsystem: infra
tags: [nuxt4, nitro, multi-tenancy, subdomain, middleware, session-scope, access-control, super-admin, clean-architecture, vitest]

# Dependency graph
requires:
  - "01-01: shared kernel (Result<T>/resultToResponse, useEnv, db), nitro.d.ts context augmentation, PrismaSessionRepository/PrismaUserRepository, 02.session middleware (read+inject), fake-repo test harness (tests/setup.ts)"
provides:
  - "INFRA-01 subdomain resolution: 01.subdomain.ts maps host -> producer (apex->anchor, reserved bypass, unknown 404) and injects event.context.producer + event.context.isApex"
  - "Producer stub module (D-12): ProducerEntity, IProducerRepository (findBySlug/findAnchor), PrismaProducerRepository"
  - "Pure host parser server/utils/subdomain.ts (parseHost + resolveProducer) — port-stripping, reserved Set, apex/store classification"
  - "AUTH-04 per-store session isolation: 02.session.ts rejects cross-store sessions via sessionScopeMatches; server/utils/sessionScope.ts (pure)"
  - "AUTH-05 super-admin guard: requireAdmin/assertAdmin (isPlatformAdmin server-side), GET /api/admin/ping, app/pages/admin/index.vue"
affects: [producer-onboarding, course-authoring, checkout-payments, members-area, subdomain-middleware, auth, access-control, admin]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pure host classifier (parseHost) + pure decision (resolveProducer) extracted from middleware so the DB/h3-touching branch is unit-testable with a fake repo"
    - "isApex context flag distinguishes apex/anchor (platform-root scope = null) from a store subdomain even though the anchor producer is injected on apex"
    - "Pure scope-match helper (sessionScopeMatches) drives 02.session.ts enforcement and is unit-tested without an h3 event"
    - "requireAdmin (h3+Prisma wiring) delegates to a pure assertAdmin guard (fake user lookup) for testability"
    - "Reserved-subdomain Set (D-05) bypasses store resolution entirely"

key-files:
  created:
    - server/modules/producer/domain/entities/Producer.ts
    - server/modules/producer/application/ports/IProducerRepository.ts
    - server/modules/producer/infra/PrismaProducerRepository.ts
    - server/utils/subdomain.ts
    - server/utils/sessionScope.ts
    - server/utils/requireAdmin.ts
    - server/middleware/01.subdomain.ts
    - server/api/admin/ping.get.ts
    - app/pages/admin/index.vue
    - tests/middleware/subdomain.test.ts
    - tests/auth/session-scope.test.ts
    - tests/auth/admin-guard.test.ts
  modified:
    - server/middleware/02.session.ts
    - server/types/nitro.d.ts
    - server/modules/auth/domain/errors.ts
    - tests/setup.ts

key-decisions:
  - "isApex context flag added so the anchor (injected on apex) is treated as platform-root scope (null) for AUTH-04, not as the anchor's own slug"
  - "Pure parseHost/resolveProducer + sessionScopeMatches + assertAdmin extracted so every host/scope/admin branch is unit-tested with fake repos (no live DB), matching the 01-01 mocked-repo pattern"
  - "Foreign Host header (not under APP_BASE_DOMAIN) classified as apex->anchor (defensive: no store to resolve) rather than 404; raw host header only, never X-Forwarded-Host (T-03-01)"
  - "findAnchor uses findFirst(isAnchor=true) — isAnchor is not unique in the schema; the seed guarantees a single anchor"
  - "tdd_mode=false in config — implementation + tests committed together per task (mirrors 01-01/01-02)"

requirements-completed: [INFRA-01, AUTH-04, AUTH-05]

# Metrics
duration: 6min
completed: 2026-06-23
---

# Phase 1 Plan 03: Multi-Tenancy & Access Control Summary

**Subdomain middleware that resolves host -> producer (apex->anchor, reserved bypass, unknown 404) and injects `event.context.producer`, per-store session isolation that rejects a session minted on one store when presented to another (AUTH-04), and a server-side super-admin route guard (AUTH-05) — plus the minimal `producer` stub module (D-12) the resolver consumes. INFRA-01 + AUTH-04 + AUTH-05 shipped, 26 new unit tests, full suite 41/41 green, no live DB required.**

## Performance

- **Duration:** ~6 min
- **Tasks:** 2 `type="auto"` (tdd in frontmatter; `tdd_mode=false` so impl+tests committed together)
- **Files created/modified:** 16 (12 created, 4 modified)
- **Tests:** 26 new (14 subdomain + 6 session-scope + 4 admin-guard + 2 expectedScopeFor); full suite 41/41 green

## Accomplishments

- **Producer stub module (D-12):** `ProducerEntity` (plain TS, Prisma-free), `IProducerRepository` port (`findBySlug`/`findAnchor`), `PrismaProducerRepository` (the only Prisma importer in the module). `ProducerStatus` union matches the live schema enum exactly (DRAFT/PENDING_DOCS/UNDER_REVIEW/APPROVED/REJECTED/SUSPENDED). `event.context.producer` retyped from the old inline stub to the full `ProducerEntity`.
- **Pure host parser (`server/utils/subdomain.ts`):** `parseHost(rawHost, baseDomain)` strips ports from BOTH sides (Pitfall 3), case-folds, classifies apex / `www.`-apex / reserved (D-05 Set) / store, and takes only the first label as the store slug. `resolveProducer` is a pure decision over the repo (apex->anchor `viaApex:true`, known slug->producer, unknown->`not-found`, reserved->bypass, apex-no-anchor->placeholder). No `db`/`h3` imports — fully unit-testable.
- **Subdomain middleware (`01.subdomain.ts`):** numeric prefix `01.` guarantees it runs before `02.session.ts` (Pitfall 2). Delegates to `resolveProducer`, injects `event.context.producer` for stores/anchor, sets `event.context.isApex` for apex/reserved, throws `createError(404)` for an unknown slug. Reads the raw `host` header only — never `X-Forwarded-Host` (T-03-01).
- **Session-scope enforcement (AUTH-04, `02.session.ts`):** existing read/validate/expiry preserved; added a scope gate via pure `sessionScopeMatches`. A `loja-a` token on `loja-b` is left unauthenticated; a store token does not leak onto the apex; a `null`-scope (platform-root) session authenticates on apex/anchor. The `isApex` flag distinguishes apex (scope=null) from the anchor's own slug.
- **Super-admin guard (AUTH-05):** `assertAdmin` (pure, fake-lookup-testable) -> 401 no session, 403 non-admin / missing user, ok for `isPlatformAdmin===true`; `requireAdmin(event)` wires it to the session context + `PrismaUserRepository`. `AuthErrors.forbidden()` (FORBIDDEN kind) added. `GET /api/admin/ping` calls the guard at handler entry; `app/pages/admin/index.vue` probes it and bounces to `/auth/login` on 403/401.
- `npx vitest run` 41/41 green; `npx nuxt typecheck` exit 0.

## Task Commits

1. **Task 1: Producer stub module + pure host parser + subdomain middleware** — `5d7e2dc` (feat — module + parseHost/resolveProducer + 01.subdomain.ts + nitro.d.ts retype + 14 tests)
2. **Task 2: Session-scope enforcement (AUTH-04) + super-admin guard (AUTH-05)** — `b915e42` (feat — sessionScope util + 02.session.ts enforcement + isApex plumbing + requireAdmin/assertAdmin + admin route/page + 12 tests)

**Plan metadata:** committed with this SUMMARY + STATE.md + ROADMAP.md.

## Files Created/Modified

- `server/modules/producer/domain/entities/Producer.ts` — `ProducerEntity` + `ProducerStatus` union (Prisma-free).
- `server/modules/producer/application/ports/IProducerRepository.ts` — `findBySlug`/`findAnchor` port.
- `server/modules/producer/infra/PrismaProducerRepository.ts` — Prisma adapter (`findUnique` by slug, `findFirst` isAnchor).
- `server/utils/subdomain.ts` — pure `parseHost` + `resolveProducer` + `RESERVED_SUBDOMAINS` (D-05).
- `server/utils/sessionScope.ts` — pure `expectedScopeFor` / `sessionScopeMatches` (AUTH-04).
- `server/utils/requireAdmin.ts` — `assertAdmin` (pure guard) + `requireAdmin` (h3+Prisma wiring) (AUTH-05).
- `server/middleware/01.subdomain.ts` — host->producer resolution, injects producer + isApex, 404 on unknown slug.
- `server/middleware/02.session.ts` — **modified**: added scope-match gate before injecting the session (existing read/validate/expiry preserved verbatim).
- `server/types/nitro.d.ts` — **modified**: `producer` retyped to `ProducerEntity`; added `isApex?: boolean`.
- `server/modules/auth/domain/errors.ts` — **modified**: added `forbidden()` (FORBIDDEN) factory.
- `server/api/admin/ping.get.ts` — admin-gated `{ ok, admin }` endpoint.
- `app/pages/admin/index.vue` — admin landing; bounces to login on 403/401 (UI polish deferred to /gsd:ui-phase).
- `tests/setup.ts` — **modified**: added `FakeProducerRepository` + `makeProducer` factory.
- `tests/middleware/subdomain.test.ts` — 14 tests (parseHost classification + resolveProducer over fake repo).
- `tests/auth/session-scope.test.ts` — 8 tests (scope mismatch/match, null on apex, store token on apex rejected, expectedScopeFor).
- `tests/auth/admin-guard.test.ts` — 4 tests (non-admin 403, admin passes, no-session 401, missing user 403).

## Decisions Made

- **`isApex` context flag** — the anchor producer is injected on the apex host, so its `slug` (`portugues-de-elite`) is present on `event.context.producer` even at the root. To honor AUTH-04's "null-scope session authenticates on apex" without letting the anchor's slug masquerade as a store scope, the subdomain middleware sets `event.context.isApex`, and `expectedScopeFor` returns `null` (platform root) whenever `isApex` is true. This cleanly separates the three behavior cases (store match, store mismatch, apex/null).
- **Pure helpers extracted for testability** — `parseHost`/`resolveProducer`, `sessionScopeMatches`, and `assertAdmin` carry all decision logic with no `h3` event or live DB, so the DB/host branches are exercised with the fake-repo pattern from `tests/setup.ts` (consistent with 01-01/01-02; the live-DB blocker from 01-01 is sidestepped, not faked).
- **Foreign Host -> apex/anchor** — a Host header not under `APP_BASE_DOMAIN` has no store to resolve; classified as apex (anchor/placeholder) rather than 404. Combined with reading only the raw `host` header (never `X-Forwarded-Host`), this mitigates T-03-01 host-spoofing into store resolution.
- **`findAnchor` via `findFirst`** — `isAnchor` is a non-unique boolean in the schema; the seed guarantees a single anchor, so `findFirst({ where: { isAnchor: true } })` is correct (a `findUnique` is not available on a non-unique field).
- **Tests committed with implementation** — `tdd_mode=false` in `config.json`; no separate RED/GREEN commits (mirrors 01-01/01-02).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `noUncheckedIndexedAccess` typecheck errors on `.split(...)[0]`**
- **Found during:** Task 1 (`npx nuxt typecheck`)
- **Issue:** `host.split(':')[0]` and `label.split('.')[0]` are typed `string | undefined` under the project's strict `noUncheckedIndexedAccess`, failing `nuxt typecheck` where a `string` was required.
- **Fix:** Added explicit `?? ''` / `?? label` fallbacks (a `split` always yields at least one element at runtime, so the fallback is unreachable — it only satisfies the type checker). No behavior change; the 14 subdomain tests re-ran green afterward.
- **Files modified:** server/utils/subdomain.ts
- **Verification:** `npx nuxt typecheck` exit 0; `npx vitest run tests/middleware/subdomain.test.ts` 14/14.
- **Committed in:** `5d7e2dc` (Task 1)

**2. [Rule 2 - Missing critical functionality] Explicit `createError` import in `requireAdmin.ts`**
- **Found during:** Task 2 (designing for unit-testability)
- **Issue:** `assertAdmin` throws via `createError`, which is a Nitro/h3 auto-import inside server runtime but is NOT globally available when vitest imports the util directly (plain node env). Relying on the auto-import would make the admin-guard test crash with `createError is not defined`.
- **Fix:** Imported `createError` explicitly from `h3` in `requireAdmin.ts` (works in both the Nitro runtime and the vitest node env).
- **Files modified:** server/utils/requireAdmin.ts
- **Verification:** `npx vitest run tests/auth/admin-guard.test.ts` 4/4; `npx nuxt typecheck` exit 0.
- **Committed in:** `b915e42` (Task 2)

No Rule 1 (behavioral bug) or Rule 4 (architectural) deviations. The existing `02.session.ts` behavior was preserved exactly and extended with the scope gate as the plan directed.

## Threat Model Coverage

| Threat ID | Disposition | How handled this plan |
|-----------|-------------|------------------------|
| T-03-01 (Host/X-Forwarded-Host spoofing) | mitigate | `01.subdomain.ts` reads only the raw `host` header; foreign hosts fall back to apex/anchor, never blind store resolution |
| T-03-02 (cross-store session reuse) | mitigate | `02.session.ts` rejects a session whose scope != resolved producer slug (AUTH-04, D-01) via `sessionScopeMatches` |
| T-03-03 (non-admin reaching admin routes) | mitigate | `requireAdmin`/`assertAdmin` enforce `isPlatformAdmin` server-side at handler entry; never trusts a client flag |
| T-03-05 (reserved-subdomain confusion) | mitigate | explicit `RESERVED_SUBDOMAINS` Set (D-05) bypasses store resolution entirely |
| T-03-04 (unknown-slug DB flood) | accept | single indexed unique-slug lookup per request; caching deferred (per plan) |

## Issues Encountered

- CRLF/LF line-ending warnings on commit (Windows checkout) — cosmetic, same as 01-01/01-02.

## Known Stubs

- **Anchor producer is still the Phase-1 seed stub** (`portugues-de-elite`, placeholder `taxId`, `status DRAFT`) — apex resolution targets it, but the real Português de Elite producer setup is Phase 2 (PROD-06), as already tracked by 01-01. The resolver works against whatever the seed provides; no new stub introduced here.
- **`app/pages/admin/index.vue` is functional-minimal** — it gates correctly (probes the server guard, bounces on 403/401) but UI polish is deferred to `/gsd:ui-phase`, consistent with the signup/login/dashboard pages.

## Environment / Verification Notes (honest)

- **All 26 new tests are green without a live DB** (full suite 41/41) — they use the in-memory fake repos from `tests/setup.ts` (`FakeProducerRepository`/`FakeUserRepository`), matching the 01-01 mocked-repo pattern. The pure helpers (`parseHost`/`resolveProducer`, `sessionScopeMatches`, `assertAdmin`) carry the decision logic so no Postgres is required.
- **Browser/host-dependent smoke deferred** — the manual checks in the plan's `<verification>` (visiting `lvh.me:3000`, `portugues-de-elite.lvh.me:3000`, `nope.lvh.me:3000`->404, `admin.lvh.me:3000` bypass, and the admin login flow) require a running dev server + a reachable Postgres (the seeded anchor + a user to log in). Postgres remains unreachable here (Docker unavailable; local :5432 rejects credentials — the 01-01 blocker), so these were NOT executed or faked. The server-side decision logic for every one of those cases is unit-covered.

## Next Phase Readiness

- `event.context.producer` (+ `isApex`) is now populated on every request — the integration point Phase 2 (producer onboarding), Phase 3 (catalog), and Phase 6 (members area) consume. The login/signup routes already read `event.context.producer?.slug` for `Session.scope`, so sessions minted from here on will carry the correct store scope automatically (no route change needed).
- `requireAdmin` is ready for any future `/api/admin/*` route (moderation, payouts).
- **Blocker for full end-to-end verification** (unchanged from 01-01/01-02): a reachable Postgres with known credentials (Docker recommended) for the live subdomain/seed/login browser smoke. Until then `prisma/migrations/` stays intentionally empty.

## Self-Check: PASSED

All 12 claimed created files exist on disk; the 4 modified files carry the documented changes. Both task commits (`5d7e2dc`, `b915e42`) are present in git history. Verification reruns green: `npx vitest run` 41/41, `npx nuxt typecheck` exit 0.

---
*Phase: 01-foundation*
*Completed: 2026-06-23*
