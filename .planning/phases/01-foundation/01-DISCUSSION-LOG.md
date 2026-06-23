# Phase 1: Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-23
**Phase:** 1-Foundation
**Areas discussed:** Session/cookie scope, Root domain behavior, Reset email delivery, Super-admin bootstrap, Reserved subdomains + slug format, Local dev subdomains, Session duration/remember-me, Password policy + rate limit, Module scaffold scope, Prisma schema/migrations strategy, Result<T> error taxonomy, Env validation

---

## Session / Cookie Scope

| Option | Description | Selected |
|--------|-------------|----------|
| Isolada por loja | Cookie host-only; login em loja-a não loga em loja-b; bate com DECISIONS A1; Session.scope = slug | ✓ |
| SSO leve entre lojas | Identidade global reconhecida; sessão criada automaticamente ao visitar nova loja | |

**User's choice:** Isolada por loja
**Notes:** Consistent with locked decision A1 (login por subdomínio, identidade compartilhada).

---

## Root Domain Behavior (no slug)

| Option | Description | Selected |
|--------|-------------|----------|
| Loja da âncora (PdE) | Apex serves Português de Elite store; middleware maps apex → producer isAnchor=true | ✓ |
| Landing mínima da plataforma | Institutional page; all stores live on subdomains | |
| Redirect simples | Apex redirects to a store/landing | |

**User's choice:** Loja da âncora (PdE)
**Notes:** Anchor gets the prime domain; no central vitrine in lean-cut v1. Implies apex resolves to the anchor producer (real record created in Phase 2; stub in Phase 1).

---

## Reset Email Delivery (AUTH-03)

| Option | Description | Selected |
|--------|-------------|----------|
| Porta + stub em dev, Resend no deploy | EmailSender port; dev prints link to log; Resend adapter via env at deploy | ✓ |
| Resend real já na Fase 1 | Integrate Resend now (requires account, API key, verified domain) | |

**User's choice:** Porta + stub em dev, Resend no deploy
**Notes:** Keeps Phase 1 free of a blocking external dependency; Clean Architecture port/adapter.

---

## Super-Admin Bootstrap (AUTH-05)

| Option | Description | Selected |
|--------|-------------|----------|
| Seed script idempotente (env) | Reads SUPERADMIN_EMAIL/PASSWORD; creates/promotes User; repeatable | ✓ |
| Flag por env em runtime | Listed emails become admin on login | |
| Comando CLI manual | On-demand script to promote a user | |

**User's choice:** Seed script idempotente (env)

---

## Reserved Subdomains + Slug Format

| Option | Description | Selected |
|--------|-------------|----------|
| Lista ampla + slug kebab-case | Reserve www/admin/api/app/mail/static/assets/cdn/auth; slug [a-z0-9-], 3-63, no edge hyphen | ✓ |
| Mínima (www/admin) + slug flexível | Reserve only essentials; permissive slug | |
| Você decide | Claude defines defaults | |

**User's choice:** Lista ampla + slug kebab-case

---

## Local Dev Subdomains

| Option | Description | Selected |
|--------|-------------|----------|
| Curinga lvh.me | *.lvh.me → 127.0.0.1; any slug works, no hosts editing | ✓ |
| Arquivo hosts | Manual host entries per test slug | |
| Override por header/query | Simulate subdomain via ?__host= or header in dev | |

**User's choice:** Curinga lvh.me

---

## Session Duration / Remember-Me

| Option | Description | Selected |
|--------|-------------|----------|
| Curta + 'lembrar de mim' | Default ~7d; remember-me ~30d; sliding renewal | ✓ |
| Longa fixa, sem toggle | Fixed ~30d for everyone | |
| Curta, sem remember-me | Expires ~1d / browser session | |

**User's choice:** Curta + 'lembrar de mim'

---

## Password Policy + Rate Limit

| Option | Description | Selected |
|--------|-------------|----------|
| Mín. 8 + rate limit/lockout | Min 8 chars (NIST-style); rate limit + temporary lockout on login/reset by IP/account | ✓ |
| Mín. 8, rate limit pós-v1 | Validate length now; defer rate limit | |
| Você decide | Claude defines | |

**User's choice:** Mín. 8 + rate limit/lockout

---

## Module Scaffold Scope

| Option | Description | Selected |
|--------|-------------|----------|
| Sob demanda | Only auth + shared + middleware + minimal producer stub; other contexts later | ✓ |
| Todos os 7 módulos vazios | Scaffold all 7 context folders now | |

**User's choice:** Sob demanda

---

## Prisma Schema / Migrations Strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Incremental por fase | Live schema starts with auth (+ producer stub); each phase adds models; consolidated file becomes design reference | ✓ |
| Materializar o consolidado inteiro | First migration creates all 7-context tables at once | |

**User's choice:** Incremental por fase
**Notes:** Implies the consolidated prisma/schema.prisma must be preserved as a design reference and the live schema recut to Phase 1 scope.

---

## Result<T> Error Taxonomy

| Option | Description | Selected |
|--------|-------------|----------|
| Erros tipados + mapa http central | Typed error union (code/kind); central http helper maps Result.err → status + { error: { code, message } } | ✓ |
| Error simples + mapeamento ad-hoc | Generic Error; each handler decides status | |

**User's choice:** Erros tipados + mapa http central

---

## Env Validation

| Option | Description | Selected |
|--------|-------------|----------|
| Schema validado no boot (falha rápida) | zod/valibot validates vars at boot; missing required var fails boot | ✓ |
| process.env direto, sem validação | Read env on demand, no schema | |

**User's choice:** Schema validado no boot (falha rápida)

---

## Claude's Discretion

- Password hashing algorithm (default argon2id)
- Env-validation library (zod vs valibot)
- Exact rate-limit thresholds and lockout windows
- Dev-vs-prod cookie flags (Secure / SameSite)

## Deferred Ideas

- Anchor producer real record + internal 0%-plan (PROD-06) → Phase 2
- Email verification at signup → out of v1 scope
- Cross-store SSO → rejected for v1
- Custom domains (CNAME) → later growth phase
