# Painéis — Produtor & Super-Admin (Bloco 4)

> Em boa parte, *views* sobre dados já modelados. As exceções: **analytics
> avançado** (novo contexto `analytics`, com captura de eventos) e o
> discriminador de **cupom global**. Demais painéis = leitura + ações de estado.

---

## 1. Decisões consolidadas

| Tema | Decisão |
|---|---|
| Métricas do produtor | **Avançado** — conversão, funil, churn |
| Notificações / e-mail | **Só transacionais** (compra, certificado, KYC) |
| Cupons / promoções | **Ambos** — produtor + promo global da plataforma |

---

## 2. Painel do Produtor

| Seção | Conteúdo | Fonte |
|---|---|---|
| Visão geral | receita, saldo (em liberação / disponível), vendas recentes, nº alunos | `commerce` · `billing` · `learning` |
| **Analytics** | conversão, funil, churn, por curso/período, gráficos | `analytics` (novo) |
| Produtos | CRUD + enviar p/ revisão | `catalog` |
| Alunos | lista, progresso, matrícula manual/cortesia | `learning` |
| Cupons | criar/gerir (escopo do produtor) | `commerce` |
| Financeiro | extrato (razão), solicitar saque | `billing` |
| Configurações | marca, fiscal, conta de recebimento, equipe, plano SaaS | `producer` · `billing` |

**RBAC** (papéis de `ProducerMember`): `OWNER`/`ADMIN` veem tudo; `EDITOR`
acessa produtos/alunos (sem financeiro); `FINANCE` acessa extrato/saque (sem
editar conteúdo).

---

## 3. Painel Super-Admin (você)

| Seção | Ações | Efeito |
|---|---|---|
| Fila de moderação | aprovar / pedir ajustes em produtos `IN_REVIEW` | `Product.status` → `PUBLISHED` / `CHANGES_REQUESTED` |
| Produtores / KYC | aprovar / recusar / suspender | `Producer.status` |
| Financeiro da plataforma | comissões + assinaturas SaaS + payouts | `commerce` · `billing` |
| Planos | CRUD de `PlatformPlan` (preço, take rate) | `billing` |
| Promoções globais | criar cupom da plataforma | `commerce` |

```mermaid
flowchart LR
  Q["Fila: produtos IN_REVIEW"] --> R{revisão do admin}
  R -- aprova --> P["PUBLISHED<br/>(notifica produtor)"]
  R -- ajustes --> C["CHANGES_REQUESTED<br/>(reviewNote → produtor)"]
  classDef ok fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  classDef warn fill:#FCEFE0,stroke:#E8812A,color:#7A4A12;
  class P ok
  class C warn
```

---

## 4. Analytics (novo contexto)

**Padrão:** eventos append-only + *rollups* diários por job. Os painéis leem os
rollups (rápidos); eventos crus servem só pra recomputar.

```mermaid
flowchart LR
  V["page view"] --> E[(FunnelEvent)]
  CK["checkout"] --> E
  PG["payment"] --> E
  PR["purchase / refund"] --> E
  E -->|job diário| RU[(ProductDailyStats)]
  RU --> D["painel: conversão · funil · receita"]
```

**Funil:** `SALES_PAGE_VIEW → CHECKOUT_STARTED → PAYMENT_INITIATED → PURCHASE`.
Conversão = `purchases / sales_page_views`. **Churn** = assinaturas canceladas /
ativas no período (derivado de `commerce.StudentSubscription`).

```prisma
// datasource.schemas += ["analytics"]

enum FunnelStep { SALES_PAGE_VIEW CHECKOUT_STARTED PAYMENT_INITIATED PURCHASE REFUND @@schema("analytics") }

model FunnelEvent {
  id         String     @id @default(cuid())
  producerId String
  productId  String?
  step       FunnelStep
  sessionId  String?    // anônimo, p/ ligar etapas do funil
  userId     String?
  orderId    String?
  createdAt  DateTime   @default(now())

  @@index([producerId, step, createdAt])
  @@index([productId, createdAt])
  @@schema("analytics")
}

model ProductDailyStats {
  id         String   @id @default(cuid())
  producerId String
  productId  String
  date       DateTime @db.Date
  views      Int      @default(0)
  checkouts  Int      @default(0)
  purchases  Int      @default(0)
  refunds    Int      @default(0)
  grossCents Int      @default(0)
  netCents   Int      @default(0)

  @@unique([productId, date])
  @@index([producerId, date])
  @@schema("analytics")
}
```

> **Custo honesto:** "avançado" é a capacidade mais pesada do bloco por causa da
> captura de eventos. Dá pra **faseado**: básico (receita/saldo/alunos) já sai
> dos contextos existentes; funil/churn entram assim que o `FunnelEvent` estiver
> instrumentado nas páginas de venda e checkout.

---

## 5. Cupons — produtor + promo global

```prisma
enum CouponOwner { PRODUCER PLATFORM @@schema("commerce") }

// Coupon ganha:
//   ownerType  CouponOwner @default(PRODUCER)
//   producerId String?     // null quando PLATFORM (global)
//   fundedBy   CouponOwner // quem absorve o desconto
```

- **Cupom do produtor**: escopo nos próprios produtos; o produtor absorve (reduz o líquido dele).
- **Promo global da plataforma**: vale em vários produtores; **quem absorve o desconto** é decisão aberta (a plataforma abrindo mão de comissão, ou o produtor).

---

## 6. Notificações transacionais (`comms`)

Eventos que disparam e-mail (chaves de `EmailTemplate`):

- **Aluno:** `purchase_confirmed`, `access_granted`, `certificate_issued`, `refund_processed`, `subscription_renewed/failed/canceled`.
- **Produtor:** `new_sale`, `payout_processed`, `product_approved`, `product_changes_requested`, `kyc_approved/rejected`, `saas_payment_failed`.
- **Admin:** `product_submitted` (novo na fila), `producer_kyc_pending`.

---

## 7. Regras & invariantes

- Painéis respeitam o escopo: produtor só vê os próprios dados; super-admin vê tudo.
- Ações de moderação/KYC só pelo super-admin; mudam estado e disparam notificação.
- Painéis leem **rollups**, não eventos crus (performance).
- `FunnelEvent` é anônimo até o `PURCHASE` (liga `userId`/`orderId`) — atenção LGPD.
- Cupom global exige `fundedBy` explícito p/ não furar o split.
- Matrícula manual/cortesia gera `Enrollment` com `source = MANUAL/GIFT` (sem `Order`).

---

## 8. Decisões em aberto

| # | Decisão | Default sugerido |
|---|---|---|
| D1 | Promo global: quem absorve o desconto | Plataforma (abre mão de parte da comissão) |
| D2 | Analytics: tudo no v1 vs básico + funil depois | Básico no v1, funil/churn fast-follow |
| D3 | Exportação (CSV) de vendas/alunos | Pós-v1 |
| D4 | Retenção de `FunnelEvent` (LGPD) | Anonimizar/expurgar após N meses |

---

## 9. Pendência de revisão (agora crítica)

Sexto spec do modelo multi-produtor; o sistema agora tem **7 contextos**
(`auth`, `producer`, `catalog`, `commerce`, `billing`, `learning`, `analytics`).
Os documentos-base (`schema.prisma`, `ARCHITECTURE.md`, `CLAUDE.md`) ainda
descrevem o single-producer de 2 contextos. O passe de consolidação virou o
próximo passo natural — sem ele, fica difícil garantir coerência das FKs entre
contextos.
