// RequestPasswordResetUseCase — AUTH-03 request step. Pure application layer:
// no Prisma, no h3. Repos, the email sender, and the base URL are injected so
// the use case is unit-testable with in-memory fakes.
//
// Security properties (01-RESEARCH.md Security Domain + threat_model):
//  - No account enumeration (T-04-01): the result is ALWAYS the same ok, whether
//    or not the email exists. An unknown email creates no row and sends no mail,
//    but the caller cannot distinguish that from a real request.
//  - Token strength (T-04-02): cuid2 (cryptographically-random, URL-safe), 1h
//    expiry, single-use (the used flag is enforced at confirm time).
import { createId } from '@paralleldrive/cuid2'
import { ok, type Result } from '../../../../shared/result'
import type { IUserRepository } from '../ports/IUserRepository'
import type { IPasswordResetRepository } from '../ports/IPasswordResetRepository'
import type { IEmailSender } from '../ports/IEmailSender'

const ONE_HOUR_MS = 60 * 60 * 1000

export interface RequestPasswordResetInput {
  email: string
  /** Absolute base URL of the app (scheme + host), e.g. https://lojax.lvh.me:3000.
   *  The confirm link is `${baseUrl}/auth/reset/confirm?token=...`. */
  baseUrl: string
}

export class RequestPasswordResetUseCase {
  constructor(
    private readonly users: IUserRepository,
    private readonly resets: IPasswordResetRepository,
    private readonly emailSender: IEmailSender,
  ) {}

  async execute(input: RequestPasswordResetInput): Promise<Result<void>> {
    const user = await this.users.findByEmail(input.email)

    // Unknown email: do NOTHING observable, but return the SAME ok result so the
    // response cannot be used to probe which emails are registered (T-04-01).
    if (!user) {
      return ok(undefined)
    }

    const token = createId()
    const expiresAt = new Date(Date.now() + ONE_HOUR_MS)
    await this.resets.create({ email: user.email, token, expiresAt })

    const base = input.baseUrl.replace(/\/+$/, '')
    const resetLink = `${base}/auth/reset/confirm?token=${token}`
    await this.emailSender.sendPasswordReset(user.email, resetLink)

    return ok(undefined)
  }
}
