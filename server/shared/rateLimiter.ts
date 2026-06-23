// In-memory rate limiter with temporary lockout (D-09) — 01-RESEARCH.md Pattern 10.
//
// LIMITATION (Assumption A2): the counter lives in a single process-local Map. It
// is correct for the single-VPS / single-process deployment targeted in Phase 1.
// If Node is clustered (multiple workers) the store is NOT shared across workers —
// migrate to a shared backend (Nitro storage / Redis) before horizontal scaling.
//
// Keying is the caller's responsibility; login uses `login:${ip}:${email}` so the
// limit is scoped to BOTH the client IP and the targeted account (D-09).

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000 // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000 // 15-minute lockout after MAX_ATTEMPTS

interface RateLimitEntry {
  count: number
  firstAttemptAt: number
  lockedUntil?: number
}

export interface RateLimitResult {
  allowed: boolean
  retryAfterMs?: number
}

const store = new Map<string, RateLimitEntry>()

/**
 * Record an attempt for `key` and report whether it is allowed.
 * First MAX_ATTEMPTS within WINDOW_MS are allowed; the next is blocked and the
 * key is locked for LOCKOUT_MS. After the window elapses the counter resets.
 */
export function checkRateLimit(key: string): RateLimitResult {
  const now = Date.now()
  const entry = store.get(key)

  if (!entry) {
    store.set(key, { count: 1, firstAttemptAt: now })
    return { allowed: true }
  }

  // Within an active lockout — stay blocked until it expires.
  if (entry.lockedUntil && now < entry.lockedUntil) {
    return { allowed: false, retryAfterMs: entry.lockedUntil - now }
  }

  // Window elapsed (and no active lockout) — reset the counter.
  if (now - entry.firstAttemptAt > WINDOW_MS) {
    store.set(key, { count: 1, firstAttemptAt: now })
    return { allowed: true }
  }

  // Reached the cap inside the window — engage the lockout.
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_MS
    return { allowed: false, retryAfterMs: LOCKOUT_MS }
  }

  entry.count++
  return { allowed: true }
}

/** Clear the entry for `key` (called on successful login so a good login does
 * not count against the user). */
export function resetRateLimit(key: string): void {
  store.delete(key)
}

// Exposed for tests / introspection only.
export const RATE_LIMIT_CONFIG = { MAX_ATTEMPTS, WINDOW_MS, LOCKOUT_MS } as const
