# Commerce & Financeiro — "O que destrava o dinheiro"

> O loop de receita: checkout → pagamento → split → liberação → saque, mais
> reembolso/garantia e a cobrança SaaS do produtor. Contextos: `commerce`
> (venda aluno→produtor) e `billing` (saldo do produtor + cobrança da plataforma).

---

## 1. Decisões consolidadas

| Tema | Decisão |
|---|---|
| Receita da plataforma | **Híbrido: % por venda + assinatura SaaS do produtor** |
| Divisão do dinheiro | **Split automático no gateway** (recomendado) com retenção pela garantia |
| Garantia de reembolso | **7 dias** (padrão CDC, art. 49) |

A comissão `%` vem do **plano SaaS** que o produtor assina; o split no gateway
separa a comissão da plataforma do líquido do produtor já na venda. O líquido
fica "em liberação" por 7 dias antes de virar sacável.

---

## 2. Fluxo do dinheiro

```mermaid
flowchart LR
  S["Aluno paga R$ X"] --> GW["Gateway (Asaas)"]
  GW -->|split: comissão %| PF["Conta da Plataforma"]
  GW -->|split: líquido| PA["Subconta do Produtor<br/>saldo EM LIBERAÇÃO"]
  PA -->|7 dias sem reembolso| AV["saldo DISPONÍVEL"]
  AV -->|saque| BANK["Conta bancária do produtor"]
  SAAS["Assinatura mensal SaaS"] -. cobra do produtor .-> PF

  classDef plat fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  classDef hold fill:#FCEFE0,stroke:#E8812A,color:#7A4A12;
  class PF,SAAS plat
  class PA,AV hold
```

A plataforma fatura por **dois canais independentes**: comissão por venda (via
split) e mensalidade do plano (cobrada do produtor). São fluxos separados.

---

## 3. Cálculo da comissão (snapshot na venda)

```
grossCents        = preço pago pelo aluno (− desconto de cupom)
gatewayFeeCents   = taxa do gateway (PIX/cartão/boleto)
platformFeeCents  = takeRatePercent (do plano do produtor) × grossCents
producerNetCents  = grossCents − gatewayFeeCents − platformFeeCents
```

O `takeRatePercent` é gravado no pedido **no momento da venda** (snapshot), pra
não mudar retroativamente se o produtor trocar de plano depois.

*Exemplo* — plano Pro (5% + R$49/mês), aluno paga R$197 via PIX:
`platformFee = 5% × 197 = R$9,85` · `producerNet = 197 − taxa_gateway − 9,85`.

---

## 4. Modelo de dados

```prisma
// datasource.schemas += ["commerce", "billing"]

// ===================== COMMERCE (venda aluno → produtor) =====================

enum OrderStatus   { PENDING PAID REFUNDED CHARGEBACK EXPIRED CANCELED  @@schema("commerce") }
enum PaymentMethod { PIX CREDIT_CARD BOLETO                              @@schema("commerce") }
enum PaymentStatus { PENDING CONFIRMED FAILED REFUNDED CHARGEBACK        @@schema("commerce") }
enum RefundType    { GUARANTEE MANUAL CHARGEBACK                         @@schema("commerce") }
enum RefundStatus  { REQUESTED PROCESSING DONE FAILED                    @@schema("commerce") }

model Order {
  id               String      @id @default(cuid())
  buyerUserId      String      // aluno → auth.User
  producerId       String      // → producer.Producer
  status           OrderStatus @default(PENDING)
  // valores (centavos) — split registrado no pedido
  grossCents       Int
  discountCents    Int         @default(0)
  gatewayFeeCents  Int         @default(0)
  platformFeeCents Int         @default(0) // comissão da plataforma
  producerNetCents Int         @default(0) // líquido do produtor
  takeRateSnapshot Decimal     @db.Decimal(5,2) @default(0) // % no momento da venda
  couponId         String?
  paidAt           DateTime?
  guaranteeUntil   DateTime?   // paidAt + 7 dias
  createdAt        DateTime    @default(now())
  updatedAt        DateTime    @updatedAt

  items    OrderItem[]
  payments Payment[]
  refunds  Refund[]

  @@index([producerId, status])
  @@index([buyerUserId])
  @@schema("commerce")
}

model OrderItem {
  id         String @id @default(cuid())
  orderId    String
  order      Order  @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId  String // → catalog.Product
  priceCents Int

  @@index([orderId])
  @@schema("commerce")
}

model Payment {
  id              String        @id @default(cuid())
  orderId         String
  order           Order         @relation(fields: [orderId], references: [id], onDelete: Cascade)
  gateway         String
  gatewayChargeId String?       @unique
  method          PaymentMethod
  status          PaymentStatus @default(PENDING)
  installments    Int           @default(1)
  amountCents     Int
  pixQrCode       String?       @db.Text
  pixCopyPaste    String?       @db.Text
  boletoUrl       String?
  rawPayload      Json?
  paidAt          DateTime?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  @@index([orderId])
  @@schema("commerce")
}

model Coupon {
  id             String    @id @default(cuid())
  producerId     String    // cupom é do produtor
  code           String
  discountType   String    // percent | fixed
  discountValue  Int
  productId      String?   // null = todos os produtos do produtor
  maxRedemptions Int?
  redemptions    Int       @default(0)
  expiresAt      DateTime?
  active         Boolean   @default(true)

  @@unique([producerId, code])
  @@schema("commerce")
}

model Refund {
  id          String       @id @default(cuid())
  orderId     String
  order       Order        @relation(fields: [orderId], references: [id], onDelete: Cascade)
  type        RefundType   // GUARANTEE (≤7d) | MANUAL | CHARGEBACK
  status      RefundStatus @default(REQUESTED)
  amountCents Int
  reason      String?
  requestedAt DateTime     @default(now())
  processedAt DateTime?

  @@index([orderId])
  @@schema("commerce")
}

// Assinatura do ALUNO (produtos SUBSCRIPTION) — distinta da SaaS do produtor
model StudentSubscription {
  id               String    @id @default(cuid())
  buyerUserId      String
  producerId       String
  productId        String
  gateway          String
  gatewaySubId     String?   @unique
  status           String    // active | past_due | canceled
  amountCents      Int
  cycle            String    // monthly | yearly
  currentPeriodEnd DateTime?
  createdAt        DateTime  @default(now())

  @@index([buyerUserId])
  @@schema("commerce")
}

// ===================== BILLING (saldo do produtor + SaaS da plataforma) ======

enum LedgerType   { SALE_CREDIT REFUND_DEBIT CHARGEBACK_DEBIT PAYOUT_DEBIT ADJUSTMENT @@schema("billing") }
enum LedgerStatus { PENDING AVAILABLE SETTLED                                          @@schema("billing") }
enum PayoutStatus { REQUESTED PROCESSING PAID FAILED                                   @@schema("billing") }

// Razão do produtor: crédito da venda (em liberação → disponível), débitos de saque/reembolso
model LedgerEntry {
  id          String       @id @default(cuid())
  producerId  String
  orderId     String?
  type        LedgerType
  status      LedgerStatus @default(PENDING) // PENDING = em liberação (janela 7d)
  amountCents Int          // crédito (+) / débito (−)
  availableAt DateTime?    // paidAt + 7d → quando vira AVAILABLE
  createdAt   DateTime     @default(now())

  @@index([producerId, status])
  @@schema("billing")
}

model Payout {
  id                String       @id @default(cuid())
  producerId        String
  amountCents       Int
  status            PayoutStatus @default(REQUESTED)
  method            String       // pix
  gatewayTransferId String?      @unique
  requestedAt       DateTime     @default(now())
  processedAt       DateTime?

  @@index([producerId, status])
  @@schema("billing")
}

// Plano SaaS cobrado do PRODUTOR — define a comissão e a mensalidade
model PlatformPlan {
  id              String   @id @default(cuid())
  name            String   @unique // Starter, Pro, ...
  monthlyFeeCents Int      @default(0)
  takeRatePercent Decimal  @db.Decimal(5,2) // % por venda
  active          Boolean  @default(true)

  @@schema("billing")
}

model ProducerPlatformSubscription {
  producerId       String    @id // 1 produtor : 1 plano ativo
  planId           String
  gateway          String
  gatewaySubId     String?   @unique
  status           String    // active | past_due | canceled
  currentPeriodEnd DateTime?
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt

  @@schema("billing")
}
```

---

## 5. Máquina de estados do pedido

```mermaid
stateDiagram-v2
  [*] --> PENDING: checkout (cria Order + Payment)
  PENDING --> PAID: webhook confirmado (split aplicado)
  PENDING --> EXPIRED: PIX/boleto vence
  PENDING --> CANCELED: aluno desiste
  PAID --> REFUNDED: reembolso na garantia (≤ 7 dias)
  PAID --> CHARGEBACK: contestação no cartão
  PAID --> [*]: passou 7 dias → saldo liberado
```

Liberação de saldo: ao `PAID`, cria-se `LedgerEntry` `SALE_CREDIT` em `PENDING`
com `availableAt = paidAt + 7d`. Um job diário promove para `AVAILABLE` os que
venceram a janela sem reembolso/chargeback.

---

## 6. Fluxo de reembolso (garantia 7 dias)

1. Aluno pede reembolso em ≤ 7 dias → cria `Refund` (`GUARANTEE`), aprovado automaticamente.
2. Estorno no gateway (reverte o split) → `Payment` e `Order` → `REFUNDED`.
3. `LedgerEntry` da venda (ainda `PENDING`) é anulado por um `REFUND_DEBIT`.
4. Matrícula/acesso do aluno é revogada.

> Como o crédito ainda estava "em liberação", **não há valor já sacado a reaver** —
> é o motivo de a janela de garantia = período de retenção do saldo.

---

## 7. Fluxo de saque (payout)

1. Produtor solicita saque de até o `saldo AVAILABLE`.
2. Cria `Payout` (`REQUESTED`) + `LedgerEntry` `PAYOUT_DEBIT`.
3. Transferência via gateway (PIX) → webhook → `Payout` `PAID`.
4. Falha → `FAILED` e o débito é revertido.

---

## 8. Regras & invariantes

- **Webhook é a fonte da verdade** de pagamento, estorno e transferência (idempotente).
- Comissão = `takeRatePercent` do plano ativo, **congelada no pedido** (`takeRateSnapshot`).
- Crédito de venda nasce `PENDING`; vira `AVAILABLE` em `paidAt + 7d` sem reembolso/chargeback.
- Saque só de saldo `AVAILABLE`; nunca de `PENDING`.
- Reembolso na garantia é total e automático; após 7 dias, vira reembolso `MANUAL` (a critério do produtor).
- A plataforma **não custodia** o saldo do produtor (split no gateway) — evita enquadramento como instituição de pagamento.
- Assinatura do aluno (`commerce.StudentSubscription`) ≠ assinatura SaaS do produtor (`billing.ProducerPlatformSubscription`).

---

## 9. Decisões em aberto

| # | Decisão | Default sugerido |
|---|---|---|
| M1 | Quem absorve a taxa do gateway | Produtor (desconta do líquido) |
| M2 | Juros do parcelamento no cartão | Repassado ao aluno (produtor recebe à vista) |
| M3 | Definir os planos SaaS concretos (nomes, preços, %) | Ex.: Free 9% / Pro R$49 5% / Scale R$149 3% — a validar |
| M4 | Dunning de assinatura (falha de cobrança) | Retry + grace period antes de cancelar |
| M5 | Chargeback: débito do saldo + contestação | Débito imediato + status `CHARGEBACK` |
| M6 | Order bump / upsell no checkout | Fora do v1 |
| M7 | Antecipação de recebíveis | Fora do v1 |

---

## 10. Pendência de revisão

Junto com Produtor e Curso, este spec consolida o modelo multi-produtor. Os
documentos-base (`schema.prisma`, `ARCHITECTURE.md`, `CLAUDE.md`) seguem
defasados e pedem um passe de reconciliação.
