# Plataforma de Ensino (multi-produtor)

## What This Is

A curated, lean Hotmart-style course marketplace where **producers self-register publicly**, get their own store on a **subdomain**, and sell courses to students. *Português de Elite* is the anchor brand (a first-party producer). The platform earns via a marketplace commission split at the payment gateway plus optional SaaS plans — it never holds producer balances (non-custody, to avoid BACEN payment-institution classification).

## Core Value

An approved producer can go from signup → published course → **a real student purchase with an automatic gateway split** → the student consuming the course in a scoped members area. If everything else fails, this end-to-end money-and-access path must work.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

(None yet — ship to validate)

### Active

<!-- Lean-cut v1: fastest credible path to a first real sale. -->

- [ ] Global identity (auth) with subdomain-scoped sessions
- [ ] Public producer self-registration + KYC state machine mirrored from the gateway; only `APPROVED` can sell/receive
- [ ] Producer can create and publish a **course** (modules/lessons), gated by super-admin moderation
- [ ] Student checkout via **PIX**, confirmed by an idempotent signed webhook, with non-custody split at the gateway
- [ ] 7-day guarantee window as a balance-release hold (sale credit `PENDING` → `AVAILABLE` at `paidAt + 7d`)
- [ ] Subdomain-scoped members area: enrolled student consumes lessons; progress tracked (manual + auto-video)
- [ ] Anchor brand *Português de Elite* modeled as a first-party producer on an internal **0%-commission** plan
- [ ] LGPD baseline at public launch: consent, privacy policy, terms, legal basis, right to deletion
- [ ] Production deploy (Docker + Nginx + Certbot, wildcard DNS/SSL on Hostinger VPS)

### Out of Scope

<!-- Lean-cut boundaries. Deferred items are real but not in this milestone. -->

- Ebook / Mentorship / Community product types — deferred to keep v1 to a single sellable product (course)
- Card & boleto payments — PIX-only for v1 (fastest path, lowest dispute surface)
- Quiz / assessments & certificates — not required for a first sale
- Central marketplace vitrine & cross-producer discovery — stores-by-subdomain only for v1
- Student subscriptions, dunning, affiliates, custom domains (CNAME), advanced analytics — later phases
- Invoice (NF) emission — data captured, emission out of v1

## Context

- **Greenfield code, mature design.** No application code yet; the repo already holds a consolidated `prisma/schema.prisma` (7 schemas) plus `DOCS/ARCHITECTURE.md`, `DOCS/DECISIONS.md`, `DOCS/ROADMAP.md`, and definition specs under `DOCS/specs/`. These are the source of truth and should be read before planning.
- **7 bounded contexts** = Postgres schemas: `auth · producer · catalog · commerce · billing · learning · analytics`. `@relation` only intra-context; cross-context references are loose String IDs (`// → ctx.Model`), no cross-schema joins.
- **Clean Architecture**, `Result<T>`, domain never imports Prisma; infra implements ports. Target layout `server/modules/<context>/{domain,application,infra,http}` (see `DOCS/ARCHITECTURE.md` §2).
- **Webhook is the source of truth** for payment, refund, transfer, and KYC status — always idempotent (dedup by gateway id).
- Gateway: **Asaas** (PIX/subaccounts/split) behind a `PaymentGateway` port. Money stored in **centavos (Int)**; IDs are `cuid()`.

## Constraints

- **Tech stack**: Nuxt 4 + Nitro · PostgreSQL via Prisma (multiSchema) · Clean Architecture · `Result<T>` — fixed by existing design.
- **Compliance**: LGPD is non-negotiable for public launch (consent, policy, terms, legal basis, deletion).
- **Regulatory**: Non-custody split only — the platform must never hold producer funds (BACEN risk).
- **Invariant**: Commission = `takeRate% × gross + perSaleFee`, frozen on the order (`takeRateSnapshot`). Sale credit released only after the 7-day no-refund window; payouts only from `AVAILABLE`.
- **Process**: Solo dev + Claude as pair; sprints are effort (2 weeks), not calendar. Gateway/payment/financial work (Asaas sandbox, webhook idempotency, ledger reconciliation) is the schedule bottleneck — reserve slack there.
- **Team**: Super-admin is the sole moderator/reviewer in v1 (SLA TBD).

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Lean-cut scope (course-only, PIX-only) for first sale | Validate the marketplace thesis with a real transaction before completeness | — Pending |
| *Português de Elite* = first-party producer, internal 0%-commission plan | Anchor brand is the platform's own store; avoids paying commission to self | — Pending |
| Skip GSD domain research | Stack and product decisions already locked in `DOCS/` | ✓ Good |
| Non-custody split at gateway (Asaas) | Avoid BACEN payment-institution classification | — Pending (design-locked) |
| 7-day guarantee = balance-release hold | Aligns CDC guarantee with payout safety | — Pending (design-locked) |
| Cross-context references as loose String IDs | Keep bounded contexts decoupled per Clean Architecture | ✓ Good (design-locked) |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-06-22 after initialization*
