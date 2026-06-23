---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: Ready to execute
last_updated: "2026-06-23T20:31:17.399Z"
progress:
  total_phases: 6
  completed_phases: 0
  total_plans: 4
  completed_plans: 0
  percent: 0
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
| **Current Plan** | None (not started) |
| **Phase Status** | Not started |
| **Overall Progress** | 0/6 phases complete |

```
Progress: [░░░░░░░░░░░░░░░░░░░░] 0%
Phase:    1 ▸ 2 ▸ 3 ▸ 4 ▸ 5 ▸ 6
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
| Plans complete | 0/? |
| Requirements shipped | 0/30 |
| Session count | 1 |

---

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

None currently.

---

## Session Continuity

| Field | Value |
|-------|-------|
| Last session | 2026-06-22 (roadmap creation) |
| Last action | Roadmap written — 6 phases, 30 requirements mapped |
| Next action | `/gsd:plan-phase 1` |

---

*State initialized: 2026-06-22*
*Last updated: 2026-06-22 — roadmap created, no phases started*
