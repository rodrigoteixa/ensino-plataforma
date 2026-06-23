---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: Phase complete — ready for verification
last_updated: "2026-06-23T21:47:10.617Z"
progress:
  total_phases: 6
  completed_phases: 1
  total_plans: 4
  completed_plans: 4
  percent: 17
---

# STATE — Plataforma de Ensino (multi-produtor)

*Project memory. Updated at phase transitions and plan completions.*

---

## Project Reference

**Core Value**: An approved producer goes from signup → published course → a real PIX purchase with an automatic gateway split → the student consuming the course in a subdomain-scoped members area.

**Milestone**: v1 Lean-Cut — First real sale (Course-only, PIX-only)

**Current Focus**: Phase 1 — Foundation

---

## Current Position

| Field | Value |
|-------|-------|
| **Current Phase** | 1 — Foundation |
| **Current Plan** | 4 of 4 (plans 01, 02, 03, 04 complete) |
| **Phase Status** | Complete (all 4 plans executed; AUTH-01..05 + INFRA-01 code-complete) |
| **Overall Progress** | 0/6 phases complete (4/4 Phase-1 plans) |

```
Progress: [░░░░░░░░░░░░░░░░░░░░] 0%
Phase: 01 (foundation) — COMPLETE [██████████] 100%
Plan: 4 of 4
```

---

## Phase Map

| # | Phase | Status |
|---|-------|--------|
| 1 | Foundation | Not started |
| 2 | Producer Onboarding | Not started |
| 3 | Course Authoring & Moderation | Not started |
| 4 | Checkout & Payments | Not started |
| 5 | Billing & Payout | Not started |
| 6 | Members Area, Learning & Compliance | Not started |

---

## Performance Metrics

| Metric | Value |
|--------|-------|
| Phases complete | 0/6 |
| Plans complete | 2/4 (Phase 1) |
| Requirements shipped | 2/30 (AUTH-01, AUTH-02 — login slice completes AUTH-02) |
| Session count | 3 |

---
| Phase 01 P01 | 18min | 4 tasks | 36 files |
| Phase 01 P02 | 12min | 2 tasks | 8 files |
| Phase 01 P03 | 6min | 2 tasks | 16 files |
| Phase 1 P4 | 6min | 2 tasks | 18 files |

## Accumulated Context

### Key Decisions (locked)

- **Stack**: Nuxt 4 + Nitro + Prisma multiSchema (7 schemas) + Clean Architecture + `Result<T>`
- **Non-custody split**: Asaas does the split at the gateway — platform never holds producer funds
- **Webhook = source of truth**: payment, refund, transfer, KYC all confirmed via idempotent signed webhook
- **7-day guarantee**: sale credit PENDING → AVAILABLE only after `paidAt + 7d` with no refund
- **Money in centavos (Int)**, IDs as `cuid()`
- **Cross-context references**: loose String IDs only, no cross-schema Prisma joins
- **PIX only** for v1 (no card, no boleto)
- **Course only** for v1 (no ebook, mentorship, community)
- **Anchor brand**: Portugues de Elite = `isAnchor = true`, internal 0%-commission plan

### Architecture Conventions

- Module layout: `server/modules/<context>/{domain,application,infra,http}`
- Subdomain middleware: `server/middleware/` reads `host` → resolves `Producer` by slug → injects into `event.context.producer`
- `Result<T>` pattern throughout application layer; domain never imports Prisma
- Infra implements ports (PaymentGateway, EmailService, StorageService)

### Schedule Bottlenecks

- **Phase 4 (Checkout & Payments)** is the critical path bottleneck: Asaas sandbox setup, webhook signature verification, idempotency, split confirmation — this is wall-clock time, not typing time
- **Phase 5 (Billing & Payout)** flows from Phase 4; payout webhook confirmation has the same wall-clock nature

### Open Decisions

- Anchor PdE plan: internal plan vs. common plan modified (resolve before Phase 2 plan execution)
- SaaS plan numbers: Free ~9% + R$1/venda, Pro ~5% ~R$97/mo, Scale ~2% ~R$297/mo (calibrate before go-live)
- Asaas sandbox account setup: needed before Phase 2 KYC work can be verified

### TODOs for Next Session

- Start Phase 1 with `/gsd:plan-phase 1`
- Decide anchor PdE plan structure before Phase 2
- Confirm Asaas sandbox credentials available before Phase 4

### Blockers

- **Live DB verification deferred (Plan 01-01 Task 3):** Docker unavailable and the local Postgres on :5432 rejects known credentials, so `prisma migrate dev` + seed were NOT executed. Schema/seed are authored, validated, and runnable. Resolve by running `docker compose up -d` + `npm run db:migrate && npm run db:seed` on a machine with Docker before relying on Phase-1 DB state.

### Decisions from Plan 01-01 (Walking Skeleton)

- **npm, not pnpm** (pnpm unavailable; RESEARCH-sanctioned fallback). npm scripts: db:migrate/db:seed/db:deploy.
- **Prisma 7 driver-adapter pattern**: `datasource.url` removed → connection URL lives in `prisma.config.ts`; `PrismaClient` constructed with `@prisma/adapter-pg`.
- **Result<T, AppError>** kernel + `resultToResponse` http mapper established for all later phases (D-15).
- **Host-only session cookie** (no `domain=`, HttpOnly, SameSite=Lax, Secure in prod) for per-store isolation (D-01).
- **Incremental schema**: live = auth+producer recut; 7-context consolidated preserved at `DOCS/schema-reference.prisma` (D-13).
- **Stub anchor producer** seeded with placeholder taxId `00000000000000` — Phase 2 (PROD-06) must update with real fiscal data.

---

## Session Continuity

| Field | Value |
|-------|-------|
| Last session | 2026-06-23 (Phase 1 execution) |
| Last action | Completed 01-03-PLAN.md (multi-tenancy + access control) — 01.subdomain.ts host->producer resolution (INFRA-01), 02.session.ts cross-store session rejection (AUTH-04), requireAdmin super-admin gate (AUTH-05), producer stub module (D-12); 26 new unit tests, full suite 41/41 green, typecheck clean |
| Next action | Execute 01-04-PLAN.md (password reset / AUTH-03) — or `docker compose up -d` to verify the live DB + browser subdomain/cookie smoke for plans 01-03 |

---

*State initialized: 2026-06-22*
*Last updated: 2026-06-23 — Plan 01-03 (Multi-Tenancy & Access Control) complete; INFRA-01 + AUTH-04 + AUTH-05 shipped (unit-tested, no live DB)*

## Decisions

- [Phase 01]: Plan 01-02 (login slice, AUTH-02): fresh cuid2 token per login (session fixation), dummy-hash verify on unknown email (no enumeration), in-memory IP+account rate limiter 5/15min + 15min lockout (D-09), reset-on-success
- [Phase 01]: Rate-limit 429 via createError(429) directly (AppError.kind union not widened); rateLimiter.ts reusable for AUTH-03 reset in Plan 04
- [Phase ?]: Plan 01-03 (multi-tenancy): 01.subdomain.ts host->producer (apex->anchor, reserved bypass, unknown 404) + event.context.producer/isApex; 02.session.ts cross-store scope rejection (AUTH-04); requireAdmin isPlatformAdmin gate (AUTH-05)
- [Phase 01]: Plan 01-04 (password reset, AUTH-03): EmailSender port + env-driven factory (Console dev / Resend prod, D-10); reset token cuid2 1h single-use; request never enumerates accounts; reset endpoints rate-limited (D-09)
