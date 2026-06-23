import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import {
  checkRateLimit,
  resetRateLimit,
  RATE_LIMIT_CONFIG,
} from '~/server/shared/rateLimiter'

// Each test uses a unique key so the process-local Map does not leak state
// between tests (the store is module-global by design — Pattern 10).
let counter = 0
function freshKey() {
  return `login:1.2.3.4:user${counter++}@example.com`
}

describe('checkRateLimit (D-09)', () => {
  it('allows the first 5 attempts then blocks the 6th with retryAfterMs > 0', () => {
    const key = freshKey()
    for (let i = 0; i < RATE_LIMIT_CONFIG.MAX_ATTEMPTS; i++) {
      expect(checkRateLimit(key).allowed).toBe(true)
    }
    const sixth = checkRateLimit(key)
    expect(sixth.allowed).toBe(false)
    expect(sixth.retryAfterMs).toBeGreaterThan(0)
  })

  it('re-allows attempts once the window has elapsed', () => {
    vi.useFakeTimers()
    try {
      const key = freshKey()
      // Exhaust the window: 5 allowed, 6th blocked.
      for (let i = 0; i < RATE_LIMIT_CONFIG.MAX_ATTEMPTS; i++) checkRateLimit(key)
      expect(checkRateLimit(key).allowed).toBe(false)

      // Advance past the lockout AND the window so the counter resets.
      vi.advanceTimersByTime(RATE_LIMIT_CONFIG.LOCKOUT_MS + RATE_LIMIT_CONFIG.WINDOW_MS + 1)

      expect(checkRateLimit(key).allowed).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('resetRateLimit clears the lock so attempts are allowed again immediately', () => {
    const key = freshKey()
    for (let i = 0; i < RATE_LIMIT_CONFIG.MAX_ATTEMPTS; i++) checkRateLimit(key)
    expect(checkRateLimit(key).allowed).toBe(false)

    resetRateLimit(key)

    // After a reset the very next attempt is allowed (counter started over).
    expect(checkRateLimit(key).allowed).toBe(true)
  })

  it('key composition includes BOTH IP and email (independent buckets)', () => {
    const ipA = 'login:10.0.0.1:victim@example.com'
    const ipB = 'login:10.0.0.2:victim@example.com'
    // Exhaust bucket A entirely.
    for (let i = 0; i < RATE_LIMIT_CONFIG.MAX_ATTEMPTS; i++) checkRateLimit(ipA)
    expect(checkRateLimit(ipA).allowed).toBe(false)
    // A different IP targeting the same account is still allowed (separate bucket).
    expect(checkRateLimit(ipB).allowed).toBe(true)
  })
})

beforeEach(() => {
  // Defensive: ensure no fake timers leak in from a prior test file.
  vi.useRealTimers()
})

afterEach(() => {
  vi.useRealTimers()
})
