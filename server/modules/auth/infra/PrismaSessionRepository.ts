// Infra adapter: implements ISessionRepository against Prisma (auth.Session).
import { db } from '../../../shared/db'
import type { ISessionRepository } from '../application/ports/ISessionRepository'

export class PrismaSessionRepository implements ISessionRepository {
  async create(data: { userId: string; token: string; scope: string | null; expiresAt: Date }): Promise<void> {
    await db.session.create({
      data: {
        userId: data.userId,
        token: data.token,
        scope: data.scope,
        expiresAt: data.expiresAt,
      },
    })
  }

  async findByToken(token: string): Promise<{ userId: string; scope: string | null; expiresAt: Date } | null> {
    const row = await db.session.findUnique({ where: { token } })
    return row ? { userId: row.userId, scope: row.scope, expiresAt: row.expiresAt } : null
  }

  async deleteByToken(token: string): Promise<void> {
    await db.session.deleteMany({ where: { token } })
  }
}
