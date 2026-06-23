// Auth domain entity — plain TypeScript, no Prisma import.

/** Persisted session row shape (server-side opaque token). */
export interface SessionEntity {
  userId: string
  token: string
  scope: string | null // producer slug the session is scoped to; null = platform root
  expiresAt: Date
}

/**
 * The session context injected into `event.context.session` by the session
 * middleware once a valid, unexpired token is resolved (see server/types/nitro.d.ts).
 */
export interface SessionContext {
  userId: string
  scope: string | null
}
