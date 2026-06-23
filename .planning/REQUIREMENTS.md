# Requirements: Plataforma de Ensino (multi-produtor)

**Defined:** 2026-06-22
**Core Value:** An approved producer goes from signup → published course → a real PIX purchase with an automatic gateway split → the student consuming the course in a subdomain-scoped members area.

## v1 Requirements

Lean-cut scope: the fastest credible path to a first real sale. Course-only, PIX-only.

### Authentication

- [x] **AUTH-01**: Visitor can sign up with email and password
- [x] **AUTH-02**: User can log in and the session persists across browser refresh
- [x] **AUTH-03**: User can reset their password via an email link
- [x] **AUTH-04**: Session is scoped to the active subdomain (producer store), with one global identity
- [x] **AUTH-05**: Super-admin is identified via `isPlatformAdmin` and can access platform-admin routes

### Producer Onboarding

- [ ] **PROD-01**: Visitor can self-register as a producer (creates `Producer` in DRAFT with an OWNER member)
- [ ] **PROD-02**: Producer can submit fiscal/KYC data (PF or PJ) and required documents
- [ ] **PROD-03**: Producer KYC status mirrors the gateway subaccount via webhook (DRAFT → PENDING_DOCS → UNDER_REVIEW → APPROVED/REJECTED)
- [ ] **PROD-04**: Only an APPROVED producer can publish, sell, and receive
- [ ] **PROD-05**: Producer is assigned a unique subdomain slug for their store
- [ ] **PROD-06**: *Português de Elite* exists as a first-party producer on an internal 0%-commission plan

### Course Authoring

- [ ] **CRSE-01**: Producer can create a course product (title, price in centavos, cover)
- [ ] **CRSE-02**: Producer can structure the course into modules and lessons
- [ ] **CRSE-03**: Producer can add video and text lessons and mark lessons as free preview
- [ ] **CRSE-04**: Producer can submit a course for moderation (DRAFT → IN_REVIEW)
- [ ] **CRSE-05**: Only a PUBLISHED (moderation-approved) course is sellable and visible to students

### Checkout & Payments

- [ ] **PAY-01**: Student can purchase a published course via PIX, creating an Order + Payment in PENDING
- [ ] **PAY-02**: A signed, idempotent webhook confirms payment (dedup by gateway id) as the source of truth
- [ ] **PAY-03**: On confirmation, a non-custody split is applied at the gateway (platform fee vs producer net)
- [ ] **PAY-04**: Commission is frozen on the order (`takeRateSnapshot` = plan `takeRate% × gross + perSaleFee`)
- [ ] **PAY-05**: A refund within the 7-day guarantee window reverses the unreleased credit, handled via webhook

### Billing & Payout

- [ ] **BILL-01**: A confirmed sale creates a PENDING ledger credit with `availableAt = paidAt + 7d`
- [ ] **BILL-02**: A scheduled job promotes ledger credits PENDING → AVAILABLE after the guarantee window with no refund
- [ ] **BILL-03**: Producer can request a payout only from AVAILABLE balance; transfer runs via the gateway and is confirmed by webhook

### Members Area & Learning

- [ ] **LRN-01**: A successful purchase creates an ACTIVE Enrollment for the student
- [ ] **LRN-02**: Student sees a subdomain-scoped members area listing only that producer's enrolled courses
- [ ] **LRN-03**: Lesson access requires free preview OR an active, non-expired enrollment
- [ ] **LRN-04**: Lesson progress is tracked manually and automatically (video ≥ `videoCompletePercent`)

### Admin & Moderation

- [ ] **ADM-01**: Super-admin can review and approve/reject producer KYC
- [ ] **ADM-02**: Super-admin can moderate course publication (approve or request changes)

### Compliance (LGPD)

- [ ] **LGPD-01**: User gives explicit consent at signup; privacy policy and terms of use are published
- [ ] **LGPD-02**: Legal basis is recorded and a user can request account/data deletion

### Platform & Deploy

- [x] **INFRA-01**: Subdomain middleware resolves host → producer and scopes the request/session
- [ ] **INFRA-02**: Production deploy via Docker + Nginx + Certbot with wildcard DNS/SSL (Hostinger VPS)

## v2 Requirements

Deferred to future releases. Tracked, not in the current roadmap.

### Products

- **PROD2-01**: Ebook product type (file delivery)
- **PROD2-02**: Mentorship product type (scheduling)
- **PROD2-03**: Community product type (forum)

### Payments

- **PAY2-01**: Credit card payments (with installments)
- **PAY2-02**: Boleto payments
- **PAY2-03**: Student subscriptions + dunning/grace period

### Catalog & Discovery

- **DISC-01**: Central marketplace vitrine with cross-producer categories
- **DISC-02**: Featured placement for higher SaaS plans

### Learning

- **LRN2-01**: Quizzes/assessments with passing scores
- **LRN2-02**: Certificates per producer completion rule
- **LRN2-03**: Content drip (release after N days)

### Producer & Growth

- **GROW-01**: Multiple SaaS plans (Pro/Scale) reducing commission and unlocking features
- **GROW-02**: Team invites UI and full RBAC management
- **GROW-03**: Advanced analytics (funnel, churn)
- **GROW-04**: Affiliates
- **GROW-05**: Custom domain (CNAME)
- **GROW-06**: Coupons (producer + platform-funded global promos)

## Out of Scope

Explicitly excluded for the foreseeable future.

| Feature | Reason |
|---------|--------|
| Holding/custody of producer balances | Regulatory (BACEN payment-institution risk) — non-custody split only, permanent |
| Invoice (NF) emission | Fiscal data captured, but emission is out of product scope for v1 |
| Order bump / upsell | Not core to validating the marketplace thesis |
| Receivables anticipation | Financial-product complexity, far out of scope |
| Native mobile app | Web-first; responsive web only |

## Traceability

Which phases cover which requirements. Populated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1 — Foundation | Complete |
| AUTH-02 | Phase 1 — Foundation | Complete |
| AUTH-03 | Phase 1 — Foundation | Complete |
| AUTH-04 | Phase 1 — Foundation | Complete |
| AUTH-05 | Phase 1 — Foundation | Complete |
| INFRA-01 | Phase 1 — Foundation | Complete |
| PROD-01 | Phase 2 — Producer Onboarding | Pending |
| PROD-02 | Phase 2 — Producer Onboarding | Pending |
| PROD-03 | Phase 2 — Producer Onboarding | Pending |
| PROD-04 | Phase 2 — Producer Onboarding | Pending |
| PROD-05 | Phase 2 — Producer Onboarding | Pending |
| PROD-06 | Phase 2 — Producer Onboarding | Pending |
| CRSE-01 | Phase 3 — Course Authoring & Moderation | Pending |
| CRSE-02 | Phase 3 — Course Authoring & Moderation | Pending |
| CRSE-03 | Phase 3 — Course Authoring & Moderation | Pending |
| CRSE-04 | Phase 3 — Course Authoring & Moderation | Pending |
| CRSE-05 | Phase 3 — Course Authoring & Moderation | Pending |
| ADM-02 | Phase 3 — Course Authoring & Moderation | Pending |
| PAY-01 | Phase 4 — Checkout & Payments | Pending |
| PAY-02 | Phase 4 — Checkout & Payments | Pending |
| PAY-03 | Phase 4 — Checkout & Payments | Pending |
| PAY-04 | Phase 4 — Checkout & Payments | Pending |
| PAY-05 | Phase 4 — Checkout & Payments | Pending |
| BILL-01 | Phase 5 — Billing & Payout | Pending |
| BILL-02 | Phase 5 — Billing & Payout | Pending |
| BILL-03 | Phase 5 — Billing & Payout | Pending |
| LRN-01 | Phase 6 — Members Area, Learning & Compliance | Pending |
| LRN-02 | Phase 6 — Members Area, Learning & Compliance | Pending |
| LRN-03 | Phase 6 — Members Area, Learning & Compliance | Pending |
| LRN-04 | Phase 6 — Members Area, Learning & Compliance | Pending |
| ADM-01 | Phase 6 — Members Area, Learning & Compliance | Pending |
| LGPD-01 | Phase 6 — Members Area, Learning & Compliance | Pending |
| LGPD-02 | Phase 6 — Members Area, Learning & Compliance | Pending |
| INFRA-02 | Phase 6 — Members Area, Learning & Compliance | Pending |

**Coverage:**

- v1 requirements: 30 total
- Mapped to phases: 30 ✓
- Unmapped: 0 ✓

---
*Requirements defined: 2026-06-22*
*Last updated: 2026-06-22 — traceability table populated after roadmap creation*
