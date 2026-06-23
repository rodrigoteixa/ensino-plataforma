// ConfirmPasswordResetUseCase — AUTH-03 confirm step. Pure application layer:
// no Prisma, no h3. Repos and the hasher are injected for unit-testability.
//
// Security properties (01-RESEARCH.md Security Domain + threat_model T-04-02):
//  - Single-use: a token whose row already has `usedAt` set is rejected, and a
//    successful reset calls markUsed so the token cannot be replayed.
//  - Expiry: a token past `expiresAt` is rejected.
//  - Opaque failure: missing/expired/used all map to the SAME RESET_TOKEN_INVALID
//    error (no oracle revealing which state the token is in).
import { ok, err, type Result } from '../../../../shared/result'
import { AuthErrors } from '../../domain/errors'
import type { IUserRepository } from '../ports/IUserRepository'
import type { IPasswordResetRepository } from '../ports/IPasswordResetRepository'
import { hashPassword } from '../../infra/hash'

const MIN_PASSWORD_LENGTH = 8

export interface ConfirmPasswordResetInput {
  token: string
  newPassword: string
}

/** Injected hasher — defaults to argon2id but overridable in tests. */
export type PasswordHasher = (password: string) => Promise<string>

export class ConfirmPasswordResetUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly resets: IPasswordResetRepository,
    private readonly hasher: PasswordHasher = hashPassword,
  ) {}

  async execute(input: ConfirmPasswordResetInput): Promise<Result<void>> {
    const row = await this.resets.findByToken(input.token)

    // Missing token (never issued, or already cleaned up).
    if (!row) {
      return err(AuthErrors.resetTokenInvalid())
    }

    // Single-use: a consumed token cannot be replayed.
    if (row.usedAt) {
      return err(AuthErrors.resetTokenInvalid())
    }

    // Expired token.
    if (row.expiresAt.getTime() <= Date.now()) {
      return err(AuthErrors.resetTokenInvalid())
    }

    // Password policy (D-08): minimum 8 characters. Checked AFTER token validity
    // so an invalid token never leaks a different error than a weak password
    // would — but the order does not create an enumeration oracle here.
    if (input.newPassword.length < MIN_PASSWORD_LENGTH) {
      return err(AuthErrors.passwordTooShort())
    }

    // The reset row carries the email; resolve the user it belongs to.
    const user = await this.users.findByEmail(row.email)
    if (!user) {
      // The account was removed after the token was issued — treat as invalid.
      return err(AuthErrors.resetTokenInvalid())
    }

    const passwordHash = await this.hasher(input.newPassword)
    await this.users.updatePassword(user.id, passwordHash)
    // Consume the token LAST, after the password is committed (single-use).
    await this.resets.markUsed(input.token)

    return ok(undefined)
  }
}
