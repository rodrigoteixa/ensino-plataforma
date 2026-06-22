# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Plataforma de Ensino (multi-produtor) — contexto de projeto para continuidade entre sessões.

## Estado do repositório (importante)

**Fase de planejamento — ainda não há código de aplicação.** O repositório contém
apenas o schema Prisma consolidado e a documentação de design. Não existe
`package.json`, app Nuxt, nem diretório `server/` — não procure por eles.

Conteúdo atual:

- `prisma/schema.prisma` — schema consolidado dos 7 contextos (fonte da verdade do modelo).
- `DOCS/ARCHITECTURE.md` — bounded contexts, camadas, multi-tenancy, fluxos críticos.
- `DOCS/DECISIONS.md` — registro consolidado de decisões (resolvidas, defaults, abertas).
- `DOCS/ROADMAP.md` — sprints da Fase 1-3 e estimativas.
- `DOCS/specs/` — specs de definição: `PRODUTOR.md` · `CURSO.md` · `COMMERCE.md` · `ALUNO.md` · `PAINEIS.md`.

Não há ainda comandos de build/lint/test. O primeiro passo de implementação
(Sprint 1) é o bootstrap do Nuxt 4 + Clean Architecture + `Result<T>` + env.
Após o bootstrap, atualize este arquivo com os comandos reais (`pnpm dev`,
`prisma migrate`, etc.).

## O que é

Marketplace curado estilo Hotmart enxuto: **multi-produtor com auto-cadastro
público**, lojas por **subdomínio**, marca-âncora **Português de Elite**.

## Stack & convenções

- Nuxt 4 + Nitro · PostgreSQL via Prisma (multiSchema) · Clean Architecture · `Result<T>`.
- Deploy: Docker + Nginx + Certbot (VPS Hostinger). IDs `cuid()`. Dinheiro em **centavos** (Int).
- **Fronteira entre contextos:** `@relation` só intra-contexto; entre contextos, ID solto (`String` + `// → ctx.Model`), sem join cross-schema.

## 7 contextos (schemas)

`auth` · `producer` · `catalog` · `commerce` · `billing` · `learning` · `analytics`
(ver `prisma/schema.prisma` consolidado e `DOCS/ARCHITECTURE.md`).

## Layout-alvo (Clean Architecture)

Quando a implementação começar, o código segue esta estrutura por contexto
(detalhe em `DOCS/ARCHITECTURE.md` §2):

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

Dependência: `http → application → domain`. `infra` implementa os ports da
`application`. O domínio nunca importa Prisma.

## Identidade & acesso

- `auth.User` global; super-admin = `isPlatformAdmin`. "Produtor" = `producer.ProducerMember` (papéis OWNER/ADMIN/EDITOR/FINANCE). "Aluno" é implícito.
- Área de membros escopada por subdomínio: filtra `Enrollment` por `userId` + `producerId`. Sessão escopada ao subdomínio.

## Invariantes críticas

- **Webhook é a fonte da verdade** (pagamento, estorno, transferência, KYC) e **idempotente** (dedup por id do gateway).
- Só produtor `APPROVED` vende/recebe. Produto só público em `PUBLISHED` (após moderação).
- **Split no gateway (não-custódia)** — plataforma nunca segura saldo do produtor (evita enquadramento BACEN).
- Comissão = `takeRatePercent` do plano, **congelada no pedido** (`takeRateSnapshot`).
- Crédito de venda nasce `PENDING`; vira `AVAILABLE` em `paidAt + 7d` sem reembolso. Saque só de `AVAILABLE`.
- Acesso à aula = free preview **ou** (matrícula `ACTIVE` não expirada + drip liberado).
- Conclusão segue regra do produtor (`ALL_LESSONS`/`MIN_PROGRESS`/`PASS_ASSESSMENT`) → certificado se habilitado.
- Domínio não importa Prisma; infra implementa ports.

## Modelo financeiro

**Marketplace-first**: plano Free com % alto é o motor; mensalidade (`billing.PlatformPlan`) **reduz a %** e **libera recursos** (domínio, equipe, analytics, destaque). Comissão = `takeRate% × gross + perSaleFee`, congelada no pedido (`takeRateSnapshot`).
Garantia de 7 dias = janela de retenção do saldo. Gateway: Asaas (port `PaymentGateway`).
Descoberta: **vitrine central + lojas por subdomínio** (catalog.Category / Product.listedInMarketplace).

## Status

- [x] Specs de definição: Produtor, Curso, Commerce, Aluno, Painéis.
- [x] `prisma/schema.prisma` consolidado (7 contextos) + `DOCS/ARCHITECTURE.md` + este arquivo.
- [ ] `prisma validate`/`migrate` no ambiente local (não rodou no sandbox: host de binário do Prisma bloqueado).
- [ ] Criar `SPRINT-1.md` (ainda não existe) p/ incluir contexto `producer` na fundação.
- [ ] Implementação (Fase 1).

## Decisões em aberto

Ver **`DOCS/DECISIONS.md`** (registro consolidado). Restam abertas: âncora PdE (plano interno vs comum) ·
números finais dos planos SaaS · domínio próprio CNAME (Fase 3) · profundidade mentoria/comunidade (Fases 2/3).
Requisito não-negociável: **LGPD** (consentimento, política, termos, base legal, direito de exclusão).

## Próximo passo

Revisar a Sprint 1 para a fundação multi-produtor (auth + bootstrap + `producer`),
ou iniciar implementação da Fase 1.

<!-- GSD:project-start source:PROJECT.md -->

## Project

**Plataforma de Ensino (multi-produtor)**

A curated, lean Hotmart-style course marketplace where **producers self-register publicly**, get their own store on a **subdomain**, and sell courses to students. *Português de Elite* is the anchor brand (a first-party producer). The platform earns via a marketplace commission split at the payment gateway plus optional SaaS plans — it never holds producer balances (non-custody, to avoid BACEN payment-institution classification).

**Core Value:** An approved producer can go from signup → published course → **a real student purchase with an automatic gateway split** → the student consuming the course in a scoped members area. If everything else fails, this end-to-end money-and-access path must work.

### Constraints

- **Tech stack**: Nuxt 4 + Nitro · PostgreSQL via Prisma (multiSchema) · Clean Architecture · `Result<T>` — fixed by existing design.
- **Compliance**: LGPD is non-negotiable for public launch (consent, policy, terms, legal basis, deletion).
- **Regulatory**: Non-custody split only — the platform must never hold producer funds (BACEN risk).
- **Invariant**: Commission = `takeRate% × gross + perSaleFee`, frozen on the order (`takeRateSnapshot`). Sale credit released only after the 7-day no-refund window; payouts only from `AVAILABLE`.
- **Process**: Solo dev + Claude as pair; sprints are effort (2 weeks), not calendar. Gateway/payment/financial work (Asaas sandbox, webhook idempotency, ledger reconciliation) is the schedule bottleneck — reserve slack there.
- **Team**: Super-admin is the sole moderator/reviewer in v1 (SLA TBD).

<!-- GSD:project-end -->

<!-- GSD:stack-start source:STACK.md -->

## Technology Stack

Technology stack not yet documented. Will populate after codebase mapping or first phase.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, `.github/skills/`, or `.codex/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:

- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
