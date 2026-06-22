# Arquitetura — Plataforma de Ensino (multi-produtor)

> **Modelo:** marketplace curado estilo Hotmart enxuto, com **lojas por produtor
> em subdomínio** e **Português de Elite** como marca-âncora.
> **Stack:** Nuxt 4 + Nitro + Prisma + PostgreSQL · Clean Architecture · `Result<T>`.
>
> Este documento consolida 6 specs de definição. O modelo single-producer
> original foi **superado**.

---

## 1. Bounded contexts (7)

| Contexto (schema) | Responsabilidade |
|---|---|
| `auth` | Identidade global (aluno, produtor, super-admin), sessão, reset de senha |
| `producer` | Marca/escola, equipe (RBAC), fiscal, KYC, conta de recebimento |
| `catalog` | `Product` genérico (curso/ebook/mentoria/comunidade), conteúdo, quiz, página de venda |
| `commerce` | Venda aluno→produtor: pedido, pagamento, cupom, reembolso, assinatura do aluno |
| `billing` | Saldo/razão do produtor (payout) + cobrança SaaS da plataforma (planos) |
| `learning` | Matrícula, progresso, tentativas de quiz, certificado |
| `analytics` | Eventos de funil + rollups diários (painel avançado) |

### Regra de fronteira
Relações Prisma (`@relation`) **só dentro do mesmo contexto**. Entre contextos,
referência por **ID solto** (`String`, marcada `// → ctx.Model`), sem join no
banco. Cada contexto resolve referências externas via o repositório do outro —
mantém o desacoplamento exigido pela Clean Architecture.

---

## 2. Camadas (Clean Architecture)

```
server/
├─ modules/<contexto>/
│  ├─ domain/        # entidades, value objects, regras puras (sem Prisma)
│  ├─ application/   # use cases (retornam Result<T>) + ports
│  ├─ infra/         # repositórios Prisma, adapters (gateway, e-mail, storage)
│  └─ http/          # handlers Nitro
├─ shared/           # Result<T>, errors, env, db client
└─ middleware/       # resolução de subdomínio, sessão
```

Dependência: `http → application → domain`. `infra` implementa ports.

---

## 3. Multi-tenancy por subdomínio

- DNS **wildcard** (`*.plataforma.com.br`) + **SSL wildcard** (Certbot).
- Middleware Nitro lê `host` → resolve `Producer` pelo `slug` → injeta em
  `event.context.producer`. A âncora (Português de Elite) pode ocupar o domínio
  raiz ou um slug em destaque.
- **Área de membros escopada:** o aluno vê só os cursos do produtor do subdomínio
  (`Enrollment` filtrada por `userId` + `producerId`). Identidade global única;
  sessão escopada ao subdomínio.

---

## 4. Modelo financeiro

**Receita da plataforma (híbrida):** comissão `%` por venda (via split) +
mensalidade do **plano SaaS** cobrada do produtor. A `%` vem do plano e é
**congelada no pedido** (`takeRateSnapshot`).

**Split não-custódia (recomendado):** o split acontece **no gateway** (Asaas) —
a plataforma nunca segura o dinheiro do produtor, evitando enquadramento como
instituição de pagamento (BACEN). A comissão cai na conta da plataforma; o
líquido, na subconta do produtor.

**Garantia = retenção:** o líquido entra no razão (`LedgerEntry`) como `PENDING`
(em liberação) com `availableAt = paidAt + 7 dias`; um job diário promove para
`AVAILABLE`. Reembolso na janela só anula o crédito ainda não liberado — sem
reaver valor sacado. Saque (`Payout`) só de saldo `AVAILABLE`.

---

## 5. Fluxos críticos

- **Cadastro de produtor (KYC):** `DRAFT → PENDING_DOCS → UNDER_REVIEW → APPROVED/REJECTED`, espelhando o status da subconta no gateway via webhook. Só `APPROVED` vende/recebe.
- **Publicação de produto (moderação):** `DRAFT → IN_REVIEW → PUBLISHED/CHANGES_REQUESTED`, revisado pelo super-admin.
- **Checkout:** cria `Order`+`Payment` (PENDING) → gateway → **webhook assinado e idempotente** confirma → split aplicado → cria `Enrollment` → e-mail.
- **Consumo:** acesso = matrícula `ACTIVE` não expirada + drip liberado (ou free preview); progresso auto (vídeo ≥ `videoCompletePercent`) ou manual; conclusão pela regra do produtor → certificado.
- **Payout:** produtor solicita saque do saldo `AVAILABLE` → transferência via gateway → webhook confirma.

> **Invariante transversal:** o webhook (pagamento, estorno, transferência, status
> de conta) é sempre a **fonte da verdade**, e idempotente.

---

## 6. Infra & integrações

- **Gateway:** Asaas (PIX/cartão/boleto, subcontas, split). Atrás do port `PaymentGateway`.
- **Vídeo:** Panda/Bunny (DRM) p/ curso pago; YouTube só preview.
- **E-mail:** Resend (transacionais). Storage: S3/R2 (materiais, PDFs, certificados).
- **Webhooks separados:** pagamento, status de conta (KYC), transferência.
- **Jobs (cron Nitro):** liberação de saldo (7d), expiração de matrícula, rollups de analytics, dunning de assinaturas.

---

## 7. Roadmap por fases

**Fase 1 — Núcleo vendável**
Auth · Produtor (cadastro + KYC) · Curso + Ebook · Checkout + split + garantia ·
Área de membros + progresso + certificado · Painel produtor (básico) · Moderação.

**Fase 2 — Recorrência & comunidade**
Assinatura (aluno) + dunning · Produto COMMUNITY (fórum) · Analytics avançado (funil/churn) · Promo global.

**Fase 3 — Ao vivo & crescimento**
Produto MENTORSHIP (agenda) · Afiliados · Domínio próprio (CNAME) · Exportações.

---

## 8. Decisões em aberto (consolidadas)

| Origem | Pendência |
|---|---|
| billing | Definir planos SaaS concretos (nomes, preços, %) |
| commerce | Taxa do gateway: quem absorve · juros do parcelamento |
| painéis | Promo global: quem absorve o desconto · retenção LGPD de eventos |
| catalog | Quiz bloqueia avanço? · template de certificado |
| produto | Descoberta/homepage da plataforma (marketplace vs. só lojas) — encaminhado p/ "lojas" |
| transversal | LGPD/termos/consentimento (cadastro público) · afiliados (Fase 3) |

---

## 9. Índice de specs

`PRODUTOR.md` · `CURSO.md` · `COMMERCE.md` · `ALUNO.md` · `PAINEIS.md` ·
`SPRINT-1.md` (a revisar p/ multi-produtor) · `arquitetura.html` (explorador visual).
