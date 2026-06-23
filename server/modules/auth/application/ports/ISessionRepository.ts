// Port (application layer) — implemented by infra (PrismaSessionRepository) and by
// the in-memory fake used in unit tests.

export interface ISessionRepository {
  create(data: { userId: string; token: string; scope: string | null; expiresAt: Date }): Promise<void>
  findByToken(token: string): Promise<{ userId: string; scope: string | null; expiresAt: Date } | null>
  deleteByToken(token: string): Promise<void>
}
