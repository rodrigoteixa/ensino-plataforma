// AUTH-05 — super-admin route guard. Server-side access control: the platform-admin
// boundary is NEVER trusted from a client flag (threat T-03-03). The guard reads the
// session injected by 02.session.ts, loads the user, and throws 403 unless the user is
// a platform admin.
//
// `requireAdmin` does the h3 + Prisma wiring; the pure decision lives in `assertAdmin`
// so it can be unit-tested against a fake user lookup (no live DB, no h3 event).
import { createError, type H3Event } from 'h3'
import { PrismaUserRepository } from '../modules/auth/infra/PrismaUserRepository'
import { AuthErrors } from '../modules/auth/domain/errors'

const users = new PrismaUserRepository()

/** Minimal session shape the guard needs (subset of SessionContext). */
export interface AdminSession {
  userId: string
}

/** Minimal user-lookup surface (matches IUserRepository.findById). */
export interface AdminUserLookup {
  findById(id: string): Promise<{ isPlatformAdmin: boolean } | null>
}

/**
 * Pure guard decision. Returns the admin user's id on success; throws a 403/401 H3
 * error otherwise. Reused by `requireAdmin` (prod wiring) and the unit tests.
 *
 *   - no session                       → 401 (not authenticated)
 *   - session but user not found       → 403 (forbidden)
 *   - user.isPlatformAdmin !== true    → 403 (forbidden)
 *   - user.isPlatformAdmin === true    → ok
 */
export async function assertAdmin(
  session: AdminSession | undefined,
  lookup: AdminUserLookup,
): Promise<string> {
  if (!session) {
    const e = AuthErrors.notAuthenticated()
    throw createError({ statusCode: 401, statusMessage: e.message, data: { error: { code: e.code, message: e.message } } })
  }

  const user = await lookup.findById(session.userId)
  if (!user || user.isPlatformAdmin !== true) {
    const e = AuthErrors.forbidden()
    throw createError({ statusCode: 403, statusMessage: e.message, data: { error: { code: e.code, message: e.message } } })
  }

  return session.userId
}

/** Route-entry guard: 403 unless the current session belongs to a platform admin. */
export async function requireAdmin(event: H3Event): Promise<string> {
  return assertAdmin(event.context.session, users)
}
