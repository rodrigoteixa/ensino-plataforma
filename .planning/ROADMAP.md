# ROADMAP — Plataforma de Ensino (multi-produtor)

**Milestone:** v1 Lean-Cut — First real sale
**Mode:** mvp (Vertical MVP — end-to-end sellable slice as early as possible)
**Granularity:** standard
**Coverage:** 30/30 v1 requirements mapped

---

## Phases

- [x] **Phase 1: Foundation** - Nuxt 4 project scaffold, Clean Architecture layout, subdomain middleware, global auth (signup/login/reset/session-scope) (completed 2026-06-23)
- [ ] **Phase 2: Producer Onboarding** - Public producer self-registration, KYC state machine mirrored via Asaas webhook, subdomain slug assignment, anchor brand setup
- [ ] **Phase 3: Course Authoring & Moderation** - Producer creates and structures a course, submits for moderation, super-admin publishes; only PUBLISHED courses are sellable
- [ ] **Phase 4: Checkout & Payments** - Student PIX checkout, idempotent signed webhook confirms payment, non-custody gateway split, 7-day guarantee window, refund handling
- [ ] **Phase 5: Billing & Payout** - Ledger PENDING-to-AVAILABLE promotion job, producer payout request and webhook confirmation
- [ ] **Phase 6: Members Area, Learning & Compliance** - Subdomain-scoped members area, lesson access control, progress tracking, LGPD baseline, production deploy

---

## Phase Details

### Phase 1: Foundation

**Goal**: A runnable Nuxt 4 + Nitro application with Clean Architecture scaffolding, subdomain middleware that resolves host to producer context, and a fully working global auth (signup, login, session, password reset)
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04, AUTH-05, INFRA-01
**Success Criteria** (what must be TRUE):

  1. Visitor can sign up with email and password and receives a session
  2. User can log in and the session persists across a hard browser refresh
  3. User can reset their password by requesting an email link and completing the flow
  4. A request to `<slug>.plataforma.com.br` resolves to the correct producer context; a request to an unknown slug returns an appropriate error
  5. A super-admin (`isPlatformAdmin = true`) can access admin routes that are rejected for regular users

**Plans:** 4/4 plans complete

  1. [ ] 01-01-PLAN.md — Walking Skeleton: scaffold + shared kernel + Prisma recut/migrate/seed + signup→dashboard slice (AUTH-01, AUTH-02)
  2. [ ] 01-02-PLAN.md — Login + session persistence + logout + rate limiting/lockout (AUTH-02, D-09)
  3. [ ] 01-03-PLAN.md — Subdomain middleware + session scoping + super-admin guard + producer stub (INFRA-01, AUTH-04, AUTH-05)
  4. [ ] 01-04-PLAN.md — Password reset flow: EmailSender port + console/Resend adapters + single-use token (AUTH-03)

**UI hint**: yes

### Phase 2: Producer Onboarding

**Goal**: A visitor can self-register as a producer, submit KYC fiscal data, and the platform mirrors the gateway subaccount status via webhook until the producer reaches APPROVED (or REJECTED); the anchor brand Portugues de Elite exists on a 0%-commission plan
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: PROD-01, PROD-02, PROD-03, PROD-04, PROD-05, PROD-06
**Success Criteria** (what must be TRUE):

  1. Visitor can complete the producer self-registration form and see their store created in DRAFT with a unique subdomain slug
  2. Producer can submit fiscal/KYC documents; status advances to PENDING_DOCS then UNDER_REVIEW via Asaas subconta webhook
  3. When Asaas approves the subconta, producer status transitions to APPROVED automatically (idempotent webhook); rejection transitions to REJECTED
  4. An APPROVED producer can access the producer dashboard; a non-APPROVED producer is blocked from publishing or selling
  5. The anchor brand Portugues de Elite exists with `isAnchor = true` and its plan carries `takeRatePercent = 0`

**Plans**: TBD
**UI hint**: yes

### Phase 3: Course Authoring & Moderation

**Goal**: An APPROVED producer can build a course (modules and lessons, including free-preview lessons) and submit it for super-admin moderation; once approved the course is PUBLISHED and visible to students as a sellable product
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: CRSE-01, CRSE-02, CRSE-03, CRSE-04, CRSE-05, ADM-02
**Success Criteria** (what must be TRUE):

  1. An APPROVED producer can create a course with title, price in centavos, and cover image
  2. Producer can create modules and lessons (video and text) under a course, set lesson positions, and mark individual lessons as free preview
  3. Producer can submit the course for moderation; status changes from DRAFT to IN_REVIEW and the super-admin sees it in the moderation queue
  4. Super-admin can approve the course (status becomes PUBLISHED) or request changes (status becomes CHANGES_REQUESTED with a review note)
  5. A PUBLISHED course is visible and accessible as a sellable product; a non-PUBLISHED course is not surfaced to students

**Plans**: TBD
**UI hint**: yes

### Phase 4: Checkout & Payments

**Goal**: A student can purchase a PUBLISHED course via PIX; the signed Asaas webhook is the source of truth and idempotently confirms payment; the non-custody gateway split applies at the gateway level; the 7-day guarantee window blocks ledger release; refunds within the window are handled via webhook
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: PAY-01, PAY-02, PAY-03, PAY-04, PAY-05
**Success Criteria** (what must be TRUE):

  1. Student can initiate a PIX checkout for a published course and receive a PIX QR code / copy-paste string; Order and Payment records are created in PENDING
  2. When the Asaas payment webhook fires, payment is confirmed idempotently (duplicate webhook calls do not double-credit); Order transitions to PAID
  3. The gateway applies the non-custody split at confirmation: platform fee lands in the platform account, producer net lands in the producer subaccount
  4. The order records `takeRateSnapshot` frozen from the producer's plan at the time of purchase; `guaranteeUntil = paidAt + 7d` is set
  5. A refund-request webhook within the 7-day guarantee window is processed idempotently, Order transitions to REFUNDED, and the corresponding PENDING ledger credit is cancelled

**Plans**: TBD

### Phase 5: Billing & Payout

**Goal**: The ledger correctly tracks sale credits as PENDING and promotes them to AVAILABLE after the 7-day guarantee window; producers can request a payout of AVAILABLE balance and the transfer is confirmed via Asaas webhook
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: BILL-01, BILL-02, BILL-03
**Success Criteria** (what must be TRUE):

  1. Every confirmed payment creates a `LedgerEntry` of type SALE_CREDIT with status PENDING and `availableAt = paidAt + 7d`
  2. A scheduled Nitro cron job runs daily and promotes PENDING ledger entries to AVAILABLE once `availableAt` has passed and no refund occurred
  3. Producer can view their AVAILABLE balance and request a payout; the transfer is initiated via Asaas; a webhook confirms completion and marks the payout PAID

**Plans**: TBD

### Phase 6: Members Area, Learning & Compliance

**Goal**: A student with an ACTIVE enrollment can access a subdomain-scoped members area and consume lessons; progress is tracked; LGPD consent and deletion are in place; the application is deployed to production on the Hostinger VPS with wildcard DNS/SSL
**Mode:** mvp
**Depends on**: Phase 4 (enrollment from purchase), Phase 1 (subdomain middleware), Phase 2 (producer KYC admin — ADM-01)
**Requirements**: LRN-01, LRN-02, LRN-03, LRN-04, ADM-01, LGPD-01, LGPD-02, INFRA-02
**Success Criteria** (what must be TRUE):

  1. A confirmed purchase automatically creates an ACTIVE Enrollment for the buyer; the student is redirected to the producer's members area
  2. In the subdomain members area, a logged-in student sees only the courses they are enrolled in for that producer (no cross-producer leakage)
  3. A student can access a free-preview lesson without enrollment; gated lessons require an ACTIVE, non-expired enrollment
  4. Lesson progress is recorded: manually (student marks complete) and automatically (video watched to at least `videoCompletePercent`); overall course progress percent updates
  5. At signup, the user must explicitly accept the privacy policy and terms of use; consent is recorded with timestamp and legal basis; user can request account deletion and data is removed
  6. The application is reachable in production at `*.plataforma.com.br` with wildcard SSL, served via Docker + Nginx + Certbot on the Hostinger VPS; super-admin can approve/reject producer KYC from the deployed admin panel

**Plans**: TBD
**UI hint**: yes

---

## Progress Table

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 4/4 | Complete   | 2026-06-23 |
| 2. Producer Onboarding | 0/? | Not started | - |
| 3. Course Authoring & Moderation | 0/? | Not started | - |
| 4. Checkout & Payments | 0/? | Not started | - |
| 5. Billing & Payout | 0/? | Not started | - |
| 6. Members Area, Learning & Compliance | 0/? | Not started | - |

---

## Coverage Map

| Requirement | Phase |
|-------------|-------|
| AUTH-01 | Phase 1 |
| AUTH-02 | Phase 1 |
| AUTH-03 | Phase 1 |
| AUTH-04 | Phase 1 |
| AUTH-05 | Phase 1 |
| INFRA-01 | Phase 1 |
| PROD-01 | Phase 2 |
| PROD-02 | Phase 2 |
| PROD-03 | Phase 2 |
| PROD-04 | Phase 2 |
| PROD-05 | Phase 2 |
| PROD-06 | Phase 2 |
| CRSE-01 | Phase 3 |
| CRSE-02 | Phase 3 |
| CRSE-03 | Phase 3 |
| CRSE-04 | Phase 3 |
| CRSE-05 | Phase 3 |
| ADM-02 | Phase 3 |
| PAY-01 | Phase 4 |
| PAY-02 | Phase 4 |
| PAY-03 | Phase 4 |
| PAY-04 | Phase 4 |
| PAY-05 | Phase 4 |
| BILL-01 | Phase 5 |
| BILL-02 | Phase 5 |
| BILL-03 | Phase 5 |
| LRN-01 | Phase 6 |
| LRN-02 | Phase 6 |
| LRN-03 | Phase 6 |
| LRN-04 | Phase 6 |
| ADM-01 | Phase 6 |
| LGPD-01 | Phase 6 |
| LGPD-02 | Phase 6 |
| INFRA-02 | Phase 6 |

**Total mapped: 34 entries covering 30 unique requirements (ADM-01 and ADM-02 cover two distinct admin capabilities across phases 3 and 6)**

---

*Roadmap created: 2026-06-22*
*Last updated: 2026-06-22 — initial roadmap*
