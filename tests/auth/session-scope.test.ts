// AUTH-04 — per-store session isolation (D-01). Drives the pure scope-matching
// helper that 02.session.ts uses to decide whether a session authenticates on a
// given resolved host. No live DB, no h3 event.
import { describe, it, expect } from 'vitest'
import { sessionScopeMatches, expectedScopeFor } from '~/server/utils/sessionScope'

describe('sessionScopeMatches (AUTH-04)', () => {
  it('rejects a session scoped to loja-a on a request resolved to loja-b', () => {
    const ctx = { producerSlug: 'loja-b', isApex: false }
    expect(sessionScopeMatches(ctx, 'loja-a')).toBe(false)
  })

  it('accepts a session scoped to loja-a on a request resolved to loja-a', () => {
    const ctx = { producerSlug: 'loja-a', isApex: false }
    expect(sessionScopeMatches(ctx, 'loja-a')).toBe(true)
  })

  it('accepts a null-scope (platform root) session on the apex/anchor', () => {
    // Anchor producer is injected on apex, but isApex flags platform-root scope.
    const ctx = { producerSlug: 'portugues-de-elite', isApex: true }
    expect(sessionScopeMatches(ctx, null)).toBe(true)
  })

  it('rejects a store-scoped session leaking onto the apex/anchor', () => {
    const ctx = { producerSlug: 'portugues-de-elite', isApex: true }
    expect(sessionScopeMatches(ctx, 'loja-a')).toBe(false)
  })

  it('rejects a null-scope session on a regular store (must be store-scoped)', () => {
    const ctx = { producerSlug: 'loja-a', isApex: false }
    expect(sessionScopeMatches(ctx, null)).toBe(false)
  })

  it('treats a reserved/no-producer host as platform root (null scope)', () => {
    const ctx = { producerSlug: null, isApex: true }
    expect(sessionScopeMatches(ctx, null)).toBe(true)
    expect(sessionScopeMatches(ctx, 'loja-a')).toBe(false)
  })
})

describe('expectedScopeFor', () => {
  it('is the producer slug on a store host', () => {
    expect(expectedScopeFor({ producerSlug: 'loja-a', isApex: false })).toBe('loja-a')
  })

  it('is null on the apex/anchor host', () => {
    expect(expectedScopeFor({ producerSlug: 'portugues-de-elite', isApex: true })).toBeNull()
  })
})
