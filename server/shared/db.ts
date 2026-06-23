// Singleton PrismaClient. A module-level singleton avoids exhausting the
// connection pool during dev HMR (each reload would otherwise spawn a new client).
import { PrismaClient } from '@prisma/client'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient }

export const db: PrismaClient = globalForPrisma.prisma ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db
}
