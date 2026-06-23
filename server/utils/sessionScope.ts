// AUTH-04 — per-store session isolation (D-01). Pure decision: does a session bound
// to `sessionScope` authenticate on a request resolved to `producerSlug`?
//
// Rules (CONTEXT.md D-01/D-02, behavior spec in 01-03-PLAN.md):
//   - Store host  → expected scope is the producer slug. Session authenticates iff
//                   sessionScope === producerSlug. A loja-a token on loja-b is rejected.
//   - Apex/anchor → expected scope is the platform root (null). A null-scope session
//                   authenticates; a store-scoped token does NOT leak onto the apex.
//   - Reserved / no producer → platform root (null), same as apex.
//
// No h3 / DB imports — trivially unit-testable.

export interface ScopeContext {
  /** Resolved producer slug, or null when no store is resolved (reserved/apex-no-anchor). */
  producerSlug: string | null
  /** True when the request targets the apex/anchor host (platform-root scope). */
  isApex: boolean
}

/**
 * The scope a session MUST carry to authenticate on this request: the producer slug
 * for a store host, or null for the platform root (apex/anchor/reserved).
 */
export function expectedScopeFor(ctx: ScopeContext): string | null {
  if (ctx.isApex) return null
  return ctx.producerSlug
}

/** True iff a session with `sessionScope` is valid on a request with this context. */
export function sessionScopeMatches(ctx: ScopeContext, sessionScope: string | null): boolean {
  return expectedScopeFor(ctx) === sessionScope
}
