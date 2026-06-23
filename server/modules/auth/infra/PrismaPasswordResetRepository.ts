// Infra adapter: implements IPasswordResetRepository against Prisma
// (auth.PasswordReset). The only place in this slice that imports Prisma.
import { db } from '../../../shared/db'
import type {
  IPasswordResetRepository,
  PasswordResetRecord,
} from '../application/ports/IPasswordResetRepository'

export class PrismaPasswordResetRepository implements IPasswordResetRepository {
  async create(data: { email: string; token: string; expiresAt: Date }): Promise<void> {
    await db.passwordReset.create({
      data: { email: data.email, token: data.token, expiresAt: data.expiresAt },
    })
  }

  async findByToken(token: string): Promise<PasswordResetRecord | null> {
    const row = await db.passwordReset.findUnique({ where: { token } })
    return row
      ? { email: row.email, token: row.token, expiresAt: row.expiresAt, usedAt: row.usedAt }
      : null
  }

  async markUsed(token: string): Promise<void> {
    // deleteMany-style guard: scope the update to the token; no-op if absent.
    await db.passwordReset.updateMany({ where: { token }, data: { usedAt: new Date() } })
  }
}
