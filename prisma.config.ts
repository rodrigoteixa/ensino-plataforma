// Prisma 7 config (replaces datasource.url in schema.prisma).
// The migrate engine reads the connection URL from here; the runtime PrismaClient
// uses the @prisma/adapter-pg driver adapter (server/shared/db.ts).
import { defineConfig } from '@prisma/config'

// Prisma 7 no longer auto-loads .env. Node 24's built-in loader fills process.env
// for local dev / CLI commands (no-op if .env is absent, e.g. in CI with real env).
try {
  process.loadEnvFile?.()
} catch {
  // .env not present — rely on the ambient environment.
}

// NOTE: we read process.env.DATABASE_URL directly rather than @prisma/config's
// `env()` helper, which throws when the var is unset. Schema-only commands
// (`prisma validate` / `prisma generate`) do not connect, so they must work
// offline; a harmless placeholder keeps them green. `migrate dev` / `migrate
// deploy` require a REAL DATABASE_URL (set it in .env before running them).
const databaseUrl =
  process.env.DATABASE_URL ?? 'postgresql://placeholder:placeholder@localhost:5432/placeholder'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: databaseUrl,
  },
  migrations: {
    seed: 'tsx prisma/seed.ts',
  },
})
