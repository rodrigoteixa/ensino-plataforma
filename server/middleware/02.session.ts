// Session middleware (runs after 01.subdomain.* — numeric prefix ordering,
// 01-RESEARCH.md Pitfall 2). Reads the session cookie, validates the token via
// PrismaSessionRepository, and if valid + unexpired injects event.context.session.
//
// NOTE: scope-vs-producer enforcement (AUTH-04) is added in Plan 03. Here we only
// READ the token and INJECT the session context.
import { getCookie } from 'h3'
import { PrismaSessionRepository } from '../modules/auth/infra/PrismaSessionRepository'
import { SESSION_COOKIE_NAME } from '../modules/auth/infra/session-cookie'

const sessions = new PrismaSessionRepository()

export default defineEventHandler(async (event) => {
  const token = getCookie(event, SESSION_COOKIE_NAME)
  if (!token) return

  const session = await sessions.findByToken(token)
  if (!session) return

  // Expired token → ignore (do not inject). Cleanup/renewal handled in later plans.
  if (session.expiresAt.getTime() <= Date.now()) return

  event.context.session = { userId: session.userId, scope: session.scope }
})
