// Infra adapter: implements IUserRepository against Prisma (auth.User).
// This is the ONLY place in the auth module that imports Prisma.
import { db } from '../../../shared/db'
import type { IUserRepository } from '../application/ports/IUserRepository'
import type { UserEntity } from '../domain/entities/User'

function toEntity(row: {
  id: string
  name: string
  email: string
  passwordHash: string
  isPlatformAdmin: boolean
}): UserEntity {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.passwordHash,
    isPlatformAdmin: row.isPlatformAdmin,
  }
}

export class PrismaUserRepository implements IUserRepository {
  async findByEmail(email: string): Promise<UserEntity | null> {
    const row = await db.user.findUnique({ where: { email } })
    return row ? toEntity(row) : null
  }

  async findById(id: string): Promise<UserEntity | null> {
    const row = await db.user.findUnique({ where: { id } })
    return row ? toEntity(row) : null
  }

  async create(data: { name: string; email: string; passwordHash: string }): Promise<UserEntity> {
    // Allowlisted fields only — never spread a raw request body (threat T-01-02).
    const row = await db.user.create({
      data: { name: data.name, email: data.email, passwordHash: data.passwordHash },
    })
    return toEntity(row)
  }

  async updatePassword(userId: string, passwordHash: string): Promise<void> {
    await db.user.update({ where: { id: userId }, data: { passwordHash } })
  }
}
