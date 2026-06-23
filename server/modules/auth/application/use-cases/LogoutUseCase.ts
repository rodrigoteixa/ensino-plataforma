// LogoutUseCase — deletes the server-side session for a given token (D-02).
// Pure application layer: no Prisma, no h3. Idempotent — deleting an unknown
// token is a no-op, so logout never errors.
import { ok, type Result } from '../../../../shared/result'
import type { ISessionRepository } from '../ports/ISessionRepository'

export class LogoutUseCase {
  constructor(private readonly sessions: ISessionRepository) {}

  async execute(token: string): Promise<Result<{ ok: true }>> {
    await this.sessions.deleteByToken(token)
    return ok({ ok: true })
  }
}
