// Session cookie helper. Host-only (NO `domain=` attribute) per D-01 store
// isolation; HttpOnly; SameSite=Lax; Secure only in production. 01-RESEARCH.md
// Pattern 4 + Pitfall 6.
import { setCookie, deleteCookie, type H3Event } from 'h3'

export const SESSION_COOKIE_NAME = 'session'

const SEVEN_DAYS_S = 7 * 24 * 60 * 60
const THIRTY_DAYS_S = 30 * 24 * 60 * 60

export function setSessionCookie(event: H3Event, token: string, rememberMe: boolean): void {
  setCookie(event, SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: rememberMe ? THIRTY_DAYS_S : SEVEN_DAYS_S,
    path: '/',
    // INTENTIONALLY NO `domain:` key — omitting it yields a host-only cookie,
    // which gives per-store session isolation (D-01). Do not add `domain`.
  })
}

export function clearSessionCookie(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE_NAME, { path: '/' })
}
