# Plataforma de Ensino (multi-produtor)

Marketplace curado estilo Hotmart enxuto: **multi-produtor com auto-cadastro
público**, lojas por **subdomínio**, marca-âncora **Português de Elite**.

Stack: **Nuxt 4 + Nitro · PostgreSQL via Prisma (multiSchema) · Clean Architecture · `Result<T>`**.

## Pré-requisitos

- Node.js >= 22 (testado em v24)
- npm (pnpm não é necessário)
- Docker (para o PostgreSQL local)

## Rodar localmente (full-stack)

```bash
# 1. Suba o PostgreSQL local
docker compose up -d

# 2. Configure as variáveis de ambiente
cp .env.example .env
#   edite SESSION_SECRET (>= 32 chars), SUPERADMIN_EMAIL e SUPERADMIN_PASSWORD

# 3. Instale as dependências
npm install

# 4. Aplique a migração e rode o seed idempotente (super-admin + âncora stub)
npm run db:migrate && npm run db:seed

# 5. Suba o servidor de desenvolvimento
npm run dev
```

App em `http://lvh.me:3000`. O wildcard `*.lvh.me → 127.0.0.1` permite testar
lojas por subdomínio sem editar `/etc/hosts`, por exemplo `http://loja-x.lvh.me:3000`.

Fluxo de fumaça da Fase 1: abra `http://lvh.me:3000/auth/signup`, cadastre-se com
e-mail + senha (>= 8 chars), e confirme o redirecionamento para `/dashboard`
exibindo o seu e-mail (escrita real em `auth.User` + leitura real de volta).

## Scripts

| Script             | O que faz                                  |
| ------------------ | ------------------------------------------ |
| `npm run dev`      | Servidor de desenvolvimento (`nuxt dev`)   |
| `npm run build`    | Build de produção                          |
| `npm test`         | Testes unitários (`vitest run`)            |
| `npm run db:migrate` | `prisma migrate dev` (desenvolvimento)   |
| `npm run db:seed`  | Seed idempotente (`tsx prisma/seed.ts`)    |
| `npm run db:deploy`| `prisma migrate deploy` (produção)         |

## Arquitetura

Clean Architecture por contexto sob `server/modules/<contexto>/{domain,application,infra,http}`.
Dependência: `http → application → domain`; o domínio **nunca** importa Prisma.
Ver `DOCS/ARCHITECTURE.md`. O schema consolidado dos 7 contextos é referência de
design em `DOCS/schema-reference.prisma`; o schema vivo (`prisma/schema.prisma`)
é um recorte incremental por fase (Fase 1: `auth` + stub `producer`).

> A UI da Fase 1 é mínima/utilitária (operador escolheu `--skip-ui`). O polimento
> visual é adiado para uma passada dedicada `/gsd:ui-phase`.
