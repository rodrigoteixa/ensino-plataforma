// Port (application layer): persistence for password-reset tokens (auth.PasswordReset).
// Implemented by infra (PrismaPasswordResetRepository) and by the in-memory fake
// used in unit tests. No Prisma types leak across this boundary.

export interface PasswordResetRecord {
  email: string
  token: string
  expiresAt: Date
  usedAt: Date | null
}

export interface IPasswordResetRepository {
  /** Persist a new reset token row. */
  create(data: { email: string; token: string; expiresAt: Date }): Promise<void>
  /** Look up a reset row by its token, or null if no such token exists. */
  findByToken(token: string): Promise<PasswordResetRecord | null>
  /** Mark the token consumed (single-use). Idempotent. */
  markUsed(token: string): Promise<void>
}
