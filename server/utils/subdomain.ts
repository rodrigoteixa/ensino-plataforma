// Pure host → tenancy classifier (INFRA-01). NO db / h3 / event imports here so it
// stays trivially unit-testable (01-RESEARCH.md Pattern 1, Pitfall 3).
//
// Given a raw Host header and the configured base domain, classify the request as:
//   - 'apex'     → the base domain itself (or its `www.` form) → resolves the anchor (D-04)
//   - 'reserved' → a reserved system subdomain (D-05) → bypass store resolution
//   - 'store'    → a producer store subdomain → resolve Producer by `slug`
//
// Ports are stripped from BOTH host and base domain before comparison (Pitfall 3):
// in dev the header is `loja-x.lvh.me:3000` while APP_BASE_DOMAIN is `lvh.me:3000`.

/** Reserved subdomains that never map to a producer store (D-05). */
export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'admin',
  'api',
  'app',
  'mail',
  'static',
  'assets',
  'cdn',
  'auth',
])

export type HostKind = 'apex' | 'reserved' | 'store'

export interface HostResolution {
  kind: HostKind
  /** Present for 'reserved' and 'store'; the leading host label. Absent for 'apex'. */
  slug?: string
}

/** Strip a trailing `:port` (and any surrounding whitespace / case) from a host string. */
function normalizeHost(host: string): string {
  return host.trim().toLowerCase().split(':')[0] ?? ''
}

/**
 * Classify a raw Host header against the base domain. Pure: no IO, no globals.
 *
 *   parseHost('lvh.me:3000', 'lvh.me:3000')          -> { kind: 'apex' }
 *   parseHost('www.lvh.me:3000', 'lvh.me:3000')      -> { kind: 'apex' }
 *   parseHost('admin.lvh.me:3000', 'lvh.me:3000')    -> { kind: 'reserved', slug: 'admin' }
 *   parseHost('loja-x.lvh.me:3000', 'lvh.me:3000')   -> { kind: 'store', slug: 'loja-x' }
 */
export function parseHost(rawHost: string, baseDomain: string): HostResolution {
  const host = normalizeHost(rawHost)
  const base = normalizeHost(baseDomain)

  // Exact apex (no subdomain label at all).
  if (host === base) return { kind: 'apex' }

  // Anything that is not the base domain and does not sit *under* it is treated as
  // apex too (defensive: a foreign Host header has no store to resolve → anchor).
  const suffix = `.${base}`
  if (!host.endsWith(suffix)) return { kind: 'apex' }

  // Leading label is everything before the base-domain suffix.
  const label = host.slice(0, host.length - suffix.length)

  // `www.lvh.me` → apex (D-04). A bare/empty label (e.g. `.lvh.me`) is also apex.
  if (label === '' || label === 'www') return { kind: 'apex' }

  // Multi-level labels (`a.b.lvh.me`) — only the first segment is the store slug.
  const firstSegment = label.split('.')[0] ?? label

  if (RESERVED_SUBDOMAINS.has(firstSegment)) {
    return { kind: 'reserved', slug: firstSegment }
  }

  return { kind: 'store', slug: firstSegment }
}

// --- Producer resolution (testable without an h3 event) --------------------

/** Minimal repository surface the resolver needs (matches IProducerRepository). */
export interface ProducerLookup {
  findBySlug(slug: string): Promise<{ slug: string } | null>
  findAnchor(): Promise<{ slug: string } | null>
}

export type ResolveOutcome<P> =
  | { kind: 'reserved' } // bypass — no producer context
  | { kind: 'producer'; producer: P; viaApex: boolean } // inject; viaApex = anchor on apex
  | { kind: 'apex-no-anchor' } // apex with no anchor seeded yet (placeholder)
  | { kind: 'not-found'; slug: string } // unknown store slug → caller throws 404

/**
 * Pure decision function shared by the middleware and its unit tests: classify the
 * host, then consult the repository for the apex/store branches. Throws nothing —
 * the caller maps `not-found` to a 404. Keeps the h3/DB wiring out of the test path.
 */
export async function resolveProducer<P extends { slug: string }>(
  rawHost: string,
  baseDomain: string,
  repo: {
    findBySlug(slug: string): Promise<P | null>
    findAnchor(): Promise<P | null>
  },
): Promise<ResolveOutcome<P>> {
  const resolution = parseHost(rawHost, baseDomain)

  if (resolution.kind === 'reserved') return { kind: 'reserved' }

  if (resolution.kind === 'apex') {
    const anchor = await repo.findAnchor()
    return anchor
      ? { kind: 'producer', producer: anchor, viaApex: true }
      : { kind: 'apex-no-anchor' }
  }

  // store
  const producer = await repo.findBySlug(resolution.slug!)
  return producer
    ? { kind: 'producer', producer, viaApex: false }
    : { kind: 'not-found', slug: resolution.slug! }
}
