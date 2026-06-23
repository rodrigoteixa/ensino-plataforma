// GET /api/me — returns the authenticated user, or 401 if no valid session.
// Reads ONLY event.context.session.userId (set by 02.session middleware) — never
// trusts a client-supplied id (threat T-01-05).
import { PrismaUserRepository } from '../modules/auth/infra/PrismaUserRepository'
import { AuthErrors } from '../modules/auth/domain/errors'
import { resultToResponse } from '../shared/errors'
import { ok, err } from '../shared/result'

const users = new PrismaUserRepository()

export default defineEventHandler(async (event) => {
  const session = event.context.session
  if (!session) {
    // Map to a 401 via the central error helper.
    return resultToResponse(err(AuthErrors.notAuthenticated()), event)
  }

  const user = await users.findById(session.userId)
  if (!user) {
    return resultToResponse(err(AuthErrors.notAuthenticated()), event)
  }

  return resultToResponse(
    ok({
      id: user.id,
      name: user.name,
      email: user.email,
      isPlatformAdmin: user.isPlatformAdmin,
    }),
    event,
  )
})
