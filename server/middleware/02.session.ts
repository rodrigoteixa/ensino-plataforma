// Session middleware (runs after 01.subdomain.* — numeric prefix ordering,
// 01-RESEARCH.md Pitfall 2). Reads the session cookie, validates the token via
// PrismaSessionRepository, and if valid + unexpired + scope-matched injects
// event.context.session.
//
// AUTH-04 (D-01): a session is bound to one store (Session.scope = producer slug,
// null = platform root). When the resolved store does not match the session scope,
// the request is left UNAUTHENTICATED for that store (a loja-a token is rejected on
// loja-b; a store token does not leak onto the apex). See server/utils/sessionScope.ts.
import { getCookie } from 'h3'
import { PrismaSessionRepository } from '../modules/auth/infra/PrismaSessionRepository'
import { SESSION_COOKIE_NAME } from '../modules/auth/infra/session-cookie'
import { sessionScopeMatches } from '../utils/sessionScope'

const sessions = new PrismaSessionRepository()

export default defineEventHandler(async (event) => {
  const token = getCookie(event, SESSION_COOKIE_NAME)
  if (!token) return

  const session = await sessions.findByToken(token)
  if (!session) return

  // Expired token → ignore (do not inject). Cleanup/renewal handled in later plans.
  if (session.expiresAt.getTime() <= Date.now()) return

  // AUTH-04: reject cross-store sessions. The subdomain middleware (01.subdomain.ts)
  // ran first and set context.producer / context.isApex.
  const matches = sessionScopeMatches(
    {
      producerSlug: event.context.producer?.slug ?? null,
      isApex: event.context.isApex ?? false,
    },
    session.scope,
  )
  if (!matches) return

  event.context.session = { userId: session.userId, scope: session.scope }
})
