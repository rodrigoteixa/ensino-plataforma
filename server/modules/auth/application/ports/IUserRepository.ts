// Port (application layer) — implemented by infra (PrismaUserRepository) and by
// the in-memory fake used in unit tests. No Prisma types leak across this boundary.
import type { UserEntity } from '../../domain/entities/User'

export interface IUserRepository {
  findByEmail(email: string): Promise<UserEntity | null>
  findById(id: string): Promise<UserEntity | null>
  // Allowlist: only name/email/passwordHash — never the raw request body
  // (mass-assignment protection, threat T-01-02).
  create(data: { name: string; email: string; passwordHash: string }): Promise<UserEntity>
  // Set a user's password hash (used by the password-reset confirm flow, AUTH-03).
  updatePassword(userId: string, passwordHash: string): Promise<void>
}
