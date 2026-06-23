// Module augmentation so event.context.producer / event.context.session are typed
// across all server routes. 01-RESEARCH.md Pattern 2.
import type { SessionContext } from '../modules/auth/domain/entities/Session'

// Minimal producer context injected by the subdomain resolver (added in Plan 03).
// Phase-1 stub fields only.
interface ProducerContext {
  id: string
  slug: string
  isAnchor: boolean
}

declare module 'h3' {
  interface H3EventContext {
    producer?: ProducerContext
    session?: SessionContext
  }
}

export {}
