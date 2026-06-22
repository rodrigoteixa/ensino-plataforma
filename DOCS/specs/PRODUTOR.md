# Cadastro de Produtor — Dados & Fluxos

> Multi-produtor curado (estilo Hotmart enxuto). Marca-âncora: **Português de Elite**.
> Novo bounded context: `producer`. Casa com Nuxt 4 + Nitro + Prisma + Clean Arch.

---

## 1. Decisões consolidadas

| Tema | Decisão |
|---|---|
| Modelo | Multi-produtor com **auto-cadastro público** |
| Marca-âncora | Português de Elite (`isAnchor = true`) |
| Natureza fiscal | **PF e PJ** — discriminador `personType` |
| Verificação | **KYC com estados** (pendente → aprovado), espelhado do gateway |
| Identidade | Por produtor, **incl. subdomínio próprio** (`slug`.plataforma) |
| Recebimento | **Decidir depois** — estruturado p/ conta por produtor |

**Defaults assumidos** (ajustáveis): quem cadastra vira `OWNER` e convida equipe depois;
uma mesma `User` pode ser produtor e aluno.

---

## 2. Modelo de dados

Entidades do contexto `producer`:

- **Producer** — a marca/escola. Identidade pública, fiscal e ciclo de vida.
- **ProducerMember** — vínculo `User` ↔ `Producer` com papel (RBAC do produtor).
- **ProducerBranding** — logo, cores, favicon (a loja em subdomínio).
- **ProducerAddress** — endereço legal (necessário p/ KYC e NF futura).
- **ProducerPaymentAccount** — subconta no gateway + status de habilitação.

Impactos em outros contextos:
- `catalog.Course` ganha `producerId` (todo curso pertence a um produtor).
- `commerce.Order`/`Payment` ganham `producerId` (roteia o recebimento).
- `auth.User`: o papel global `ADMIN/STUDENT` sai; entra `isPlatformAdmin`
  (super-admin = você). "Produtor" passa a vir de `ProducerMember`; "aluno" é
  implícito (qualquer usuário compra/matricula).

```prisma
// datasource.schemas += ["producer"]

enum PersonType {
  INDIVIDUAL // PF — CPF
  COMPANY    // PJ — CNPJ

  @@schema("producer")
}

enum ProducerStatus {
  DRAFT        // recém-criado, preenchendo cadastro
  PENDING_DOCS // aguardando envio de documentos
  UNDER_REVIEW // em análise (KYC no gateway)
  APPROVED     // habilitado a vender e receber
  REJECTED     // recusado (ver rejectionReason)
  SUSPENDED    // bloqueado após aprovação

  @@schema("producer")
}

enum ProducerRole {
  OWNER   // dono — quem cadastrou
  ADMIN   // gestão geral
  EDITOR  // conteúdo (cursos/aulas)
  FINANCE // financeiro/recebimento

  @@schema("producer")
}

enum PaymentAccountStatus {
  NONE
  PENDING
  UNDER_REVIEW
  APPROVED
  REJECTED

  @@schema("producer")
}

model Producer {
  id              String         @id @default(cuid())
  // identidade pública / storefront
  name            String         // nome da marca (ex.: "Português de Elite")
  slug            String         @unique // subdomínio: <slug>.plataforma.com.br
  customDomain    String?        @unique // futuro: domínio próprio (CNAME)
  isAnchor        Boolean        @default(false)
  // fiscal / legal
  personType      PersonType
  legalName       String?        // razão social (PJ) ou nome completo (PF)
  taxId           String         @unique // CPF ou CNPJ normalizado (só dígitos)
  // ciclo de vida
  status          ProducerStatus @default(DRAFT)
  rejectionReason String?
  approvedAt      DateTime?
  createdAt       DateTime       @default(now())
  updatedAt       DateTime       @updatedAt

  members        ProducerMember[]
  branding       ProducerBranding?
  address        ProducerAddress?
  paymentAccount ProducerPaymentAccount?

  @@index([status])
  @@schema("producer")
}

model ProducerMember {
  id         String       @id @default(cuid())
  producerId String
  producer   Producer     @relation(fields: [producerId], references: [id], onDelete: Cascade)
  userId     String       // → auth.User
  role       ProducerRole @default(OWNER)
  createdAt  DateTime     @default(now())

  @@unique([producerId, userId])
  @@index([userId])
  @@schema("producer")
}

model ProducerBranding {
  producerId   String   @id
  producer     Producer @relation(fields: [producerId], references: [id], onDelete: Cascade)
  logoUrl      String?
  faviconUrl   String?
  primaryColor String?  // hex
  accentColor  String?  // hex
  updatedAt    DateTime @updatedAt

  @@schema("producer")
}

model ProducerAddress {
  producerId String   @id
  producer   Producer @relation(fields: [producerId], references: [id], onDelete: Cascade)
  zip        String?
  street     String?
  number     String?
  complement String?
  district   String?
  city       String?
  state      String?  // UF

  @@schema("producer")
}

model ProducerPaymentAccount {
  producerId       String               @id
  producer         Producer             @relation(fields: [producerId], references: [id], onDelete: Cascade)
  gateway          String               // "asaas"
  gatewayAccountId String?              @unique // id da subconta no gateway
  status           PaymentAccountStatus @default(NONE)
  webhookSecret    String?              // valida webhooks da subconta
  payoutPixKey     String?              // opcional (saque pode ficar no gateway)
  rawStatus        Json?                // payload bruto p/ auditoria
  updatedAt        DateTime             @updatedAt

  @@schema("producer")
}
```

---

## 3. Máquina de estados (KYC)

O status do produtor **espelha** o status da subconta no gateway. A verificação
acontece no gateway; o webhook é a fonte da verdade.

```mermaid
stateDiagram-v2
  [*] --> DRAFT: cria conta + escolhe slug
  DRAFT --> PENDING_DOCS: completa dados fiscais (CPF/CNPJ)
  PENDING_DOCS --> UNDER_REVIEW: cria subconta no gateway + envia documentos
  UNDER_REVIEW --> APPROVED: webhook "account.approved"
  UNDER_REVIEW --> REJECTED: webhook "account.rejected"
  REJECTED --> UNDER_REVIEW: corrige e reenvia
  APPROVED --> SUSPENDED: fraude / chargeback alto
  SUSPENDED --> APPROVED: reativado
```

---

## 4. Fluxo de cadastro (auto-cadastro)

```mermaid
flowchart TB
  A["Visitante em /seja-produtor"] --> B{Tem conta?}
  B -- não --> C["Cria User"]
  B -- sim --> D["Login"]
  C --> E["Cria Producer<br/>nome · slug · personType"]
  D --> E
  E --> F{slug livre e válido?}
  F -- não --> E
  F -- sim --> G["Preenche dados fiscais<br/>CPF/CNPJ · razão social · endereço"]
  G --> H["Cria subconta no gateway (Asaas)<br/>status = UNDER_REVIEW"]
  H --> I["Envia documentos (KYC)"]
  I --> J{Webhook do gateway}
  J -- aprovado --> K["status = APPROVED<br/>provisiona subdomínio · libera publicar/vender"]
  J -- recusado --> L["status = REJECTED<br/>mostra motivo · permite reenvio"]
  K --> M["Produtor publica cursos e recebe"]

  classDef ok fill:#E8F0FA,stroke:#2D5FA4,color:#1E2A3A;
  classDef warn fill:#FCEFE0,stroke:#E8812A,color:#7A4A12;
  class K,M ok
  class H,I,J warn
```

**Passos em texto:**
1. Visitante acessa `/seja-produtor`, cria conta ou loga.
2. Cria o `Producer`: nome da marca, `slug` (vira subdomínio), PF ou PJ.
3. Valida `slug` — único, formato válido, não-reservado (`www`, `app`, `api`, `admin`…).
4. Preenche dados fiscais e endereço.
5. Sistema cria a subconta no gateway → `UNDER_REVIEW`.
6. Produtor envia documentos (KYC) ao gateway.
7. Webhook atualiza status: `APPROVED` provisiona o subdomínio e libera publicar/vender; `REJECTED` mostra o motivo e permite reenvio.

---

## 5. Regras & invariantes

- Produtor só **publica curso e recebe** com `status = APPROVED`.
- Antes da aprovação: pode criar cursos em `DRAFT`, mas não publicar.
- `slug` único, validado e fora da lista de reservados → garante subdomínio limpo.
- `taxId` (CPF/CNPJ) único e validado por dígito verificador.
- Quem cadastra vira `ProducerMember` com papel `OWNER`.
- Uma `User` pode ser `OWNER` de um produtor e **aluno** em outro (conta unificada).
- Subdomínio público só depois de `APPROVED`.
- `customDomain` previsto no schema; fluxo de verificação por CNAME fica p/ depois.

---

## 6. Decisões em aberto

| # | Decisão | Observação |
|---|---|---|
| **P1** | **Comissão da plataforma por venda?** | Modelo público quase sempre cobra %. Define o split do pagamento — precisa fechar antes do checkout. |
| P2 | Recebimento: split numa conta vs subconta por produtor | "Decidir depois". Schema já comporta subconta. |
| P3 | Emissão de Nota Fiscal | Dados fiscais já guardados; integração (NFE.io/eNotas) fora do v1. |
| P4 | Domínio próprio (CNAME) | Campo previsto; fluxo de verificação depois. |
| P5 | Convite de equipe (UI) | Membership já modelada; tela de convite pode ser pós-v1. |

---

## 7. Infra que isso exige

- **DNS wildcard** (`*.plataforma.com.br`) + **certificado SSL wildcard** (Certbot
  já é seu padrão) p/ atender subdomínios de produtor.
- Resolução de subdomínio → `Producer` em middleware Nitro (lê `host`, encontra
  produtor pelo `slug`, injeta no `event.context`).
- Webhook dedicado p/ eventos de conta do gateway (separado do webhook de pagamento).
