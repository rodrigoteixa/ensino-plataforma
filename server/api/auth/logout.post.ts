// POST /api/auth/logout — deletes the server-side session and clears the cookie.
// Reads the session token cookie, runs LogoutUseCase (idempotent), clears the
// host-only cookie. Always returns { ok: true } (logout never errors).
import { getCookie } from 'h3'
import { LogoutUseCase } from '../../modules/auth/application/use-cases/LogoutUseCase'
import { PrismaSessionRepository } from '../../modules/auth/infra/PrismaSessionRepository'
import { SESSION_COOKIE_NAME, clearSessionCookie } from '../../modules/auth/infra/session-cookie'

const useCase = new LogoutUseCase(new PrismaSessionRepository())

export default defineEventHandler(async (event) => {
  const token = getCookie(event, SESSION_COOKIE_NAME)
  if (token) {
    await useCase.execute(token)
  }
  // Clear the cookie regardless (no-op if it was already absent).
  clearSessionCookie(event)
  return { ok: true }
})
