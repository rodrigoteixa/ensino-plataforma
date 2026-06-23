// LoginUseCase — login business logic returning Result<T> (D-15).
// Pure application layer: no Prisma, no h3. Dependencies (repos, verifier) are
// injected so the use case is unit-testable with in-memory fakes.
//
// Security properties (01-RESEARCH.md Security Domain + threat_model):
//  - Session fixation (T-02-02): a FRESH cuid2 token is generated on every login;
//    a pre-auth token is never reused.
//  - Account enumeration / timing (T-02-03): on an unknown email we still run the
//    password verifier against a fixed dummy argon2 hash so the work performed is
//    equivalent to the found-user path, and we return the SAME UNAUTHORIZED error.
import { createId } from '@paralleldrive/cuid2'
import { ok, err, type Result } from '../../../../shared/result'
import { AuthErrors } from '../../domain/errors'
import type { IUserRepository } from '../ports/IUserRepository'
import type { ISessionRepository } from '../ports/ISessionRepository'
import { verifyPassword } from '../../infra/hash'

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

// A fixed, valid argon2id hash (of a random throwaway string) used ONLY to
// equalize timing when the email is unknown. Never matches any real password —
// the login still returns UNAUTHORIZED afterwards. Generated once with
// @node-rs/argon2 defaults; it is intentionally a constant, not env-derived.
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c29tZS1kdW1teS1zYWx0LXZhbHVl$Zm9yLXRpbWluZy1lcXVhbGl6YXRpb24tb25seS1ub3QtYS1yZWFsLXB3'

export interface LoginInput {
  email: string
  password: string
  rememberMe: boolean
  scope: string | null // producer slug or null (platform root)
}

export interface LoginOutput {
  sessionToken: string
  userId: string
}

/** Injected verifier type — defaults to argon2id but overridable in tests. */
export type PasswordVerifier = (hashed: string, candidate: string) => Promise<boolean>

export class LoginUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly sessions: ISessionRepository,
    private readonly verifier: PasswordVerifier = verifyPassword,
  ) {}

  async execute(input: LoginInput): Promise<Result<LoginOutput>> {
    const user = await this.users.findByEmail(input.email)

    // Unknown email: still run the verifier against a dummy hash to equalize
    // timing, then return the SAME error as a wrong password (no enumeration).
    if (!user) {
      await this.verifier(DUMMY_HASH, input.password)
      return err(AuthErrors.invalidCredentials())
    }

    const valid = await this.verifier(user.passwordHash, input.password)
    if (!valid) {
      return err(AuthErrors.invalidCredentials())
    }

    // Fresh session token on every login (session-fixation mitigation, T-02-02).
    const token = createId()
    const ttlMs = input.rememberMe ? THIRTY_DAYS_MS : SEVEN_DAYS_MS
    const expiresAt = new Date(Date.now() + ttlMs)
    await this.sessions.create({ userId: user.id, token, scope: input.scope, expiresAt })

    return ok({ sessionToken: token, userId: user.id })
  }
}
