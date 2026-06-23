// Subdomain resolution middleware (INFRA-01). Numeric prefix `01.` guarantees this
// runs BEFORE `02.session.ts` so the session middleware can read
// `event.context.producer` for scope enforcement (01-RESEARCH.md Pitfall 2).
//
// Flow (01-RESEARCH.md Pattern 1):
//   reserved subdomain → return without producer context (system/platform route)
//   apex / www / foreign host → resolve the anchor producer (D-04) and inject
//   known store slug → inject the producer
//   unknown store slug → 404
//
// Security: we read the RAW `host` header, never `X-Forwarded-Host` (threat T-03-01).
// Behind a trusted proxy in prod, the proxy must rewrite Host; we do not trust
// attacker-settable forwarded headers for store resolution.
import { getRequestHeader } from 'h3'
import { useEnv } from '../shared/env'
import { resolveProducer } from '../utils/subdomain'
import { PrismaProducerRepository } from '../modules/producer/infra/PrismaProducerRepository'

const producers = new PrismaProducerRepository()

export default defineEventHandler(async (event) => {
  const rawHost = getRequestHeader(event, 'host')
  // No Host header at all → nothing to resolve (leave context.producer undefined).
  if (!rawHost) return

  const { APP_BASE_DOMAIN } = useEnv()
  const outcome = await resolveProducer(rawHost, APP_BASE_DOMAIN, producers)

  switch (outcome.kind) {
    case 'reserved':
      // Reserved subdomains bypass store resolution (D-05, threat T-03-05).
      // Platform-root scope (isApex) so a null-scope session authenticates here.
      event.context.isApex = true
      return
    case 'apex-no-anchor':
      // Apex with no anchor seeded yet → placeholder (Phase 2); do NOT 404.
      event.context.isApex = true
      return
    case 'producer':
      event.context.producer = outcome.producer
      // The anchor is injected on apex too; mark apex so the session middleware
      // treats it as platform-root scope (null) rather than the anchor's slug.
      event.context.isApex = outcome.viaApex
      return
    case 'not-found':
      throw createError({
        statusCode: 404,
        statusMessage: `Store '${outcome.slug}' not found`,
      })
  }
})
