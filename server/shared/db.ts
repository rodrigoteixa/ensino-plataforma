// Singleton PrismaClient. A module-level singleton avoids exhausting the
// connection pool during dev HMR (each reload would otherwise spawn a new client).
//
// Prisma 7 requires a driver adapter — the connection URL is no longer read from
// the schema's datasource. We use @prisma/adapter-pg with DATABASE_URL (validated
// at boot by server/shared/env.ts).
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

function createClient(): PrismaClient {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
  return new PrismaClient({ adapter })
}

export const db: PrismaClient = globalForPrisma.prisma ?? createClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
}
