// SignUpUseCase — signup business logic returning Result<T> (D-15).
// Pure application layer: no Prisma, no h3. Dependencies (repos, hasher) are
// injected so the use case is unit-testable with in-memory fakes.
import { createId } from '@paralleldrive/cuid2'
import { ok, err, type Result } from '~/server/shared/result'
import { AuthErrors } from '~/server/modules/auth/domain/errors'
import type { IUserRepository } from '~/server/modules/auth/application/ports/IUserRepository'
import type { ISessionRepository } from '~/server/modules/auth/application/ports/ISessionRepository'
import { hashPassword } from '~/server/modules/auth/infra/hash'

const MIN_PASSWORD_LENGTH = 8
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export interface SignUpInput {
  name: string
  email: string
  password: string
  scope: string | null // producer slug or null (platform root)
}

export interface SignUpOutput {
  sessionToken: string
  userId: string
}

/** Injected hasher type — defaults to argon2id but overridable in tests. */
export type PasswordHasher = (plain: string) => Promise<string>

export class SignUpUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly sessions: ISessionRepository,
    private readonly hasher: PasswordHasher = hashPassword,
  ) {}

  async execute(input: SignUpInput): Promise<Result<SignUpOutput>> {
    // 1. Validate password policy (D-08: minimum 8 chars).
    if (input.password.length < MIN_PASSWORD_LENGTH) {
      return err(AuthErrors.passwordTooShort())
    }

    // 2. Reject duplicate email.
    const existing = await this.users.findByEmail(input.email)
    if (existing) {
      return err(AuthErrors.emailTaken())
    }

    // 3. Hash the password (never store plaintext — threat T-01-01).
    const passwordHash = await this.hasher(input.password)

    // 4. Create the user with an allowlisted payload only (name/email/passwordHash)
    //    — never spread the raw request body (mass-assignment, threat T-01-02).
    const user = await this.users.create({
      name: input.name,
      email: input.email,
      passwordHash,
    })

    // 5. Create the server-side session (opaque cuid2 token, 7-day expiry).
    const token = createId()
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
    await this.sessions.create({ userId: user.id, token, scope: input.scope, expiresAt })

    return ok({ sessionToken: token, userId: user.id })
  }
}
