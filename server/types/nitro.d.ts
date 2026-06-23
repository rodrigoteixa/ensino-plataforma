// Module augmentation so event.context.producer / event.context.session are typed
// across all server routes. 01-RESEARCH.md Pattern 2.
import type { SessionContext } from '../modules/auth/domain/entities/Session'
import type { ProducerEntity } from '../modules/producer/domain/entities/Producer'

declare module 'h3' {
  interface H3EventContext {
    // Injected by 01.subdomain.ts for store/apex hosts (undefined on reserved hosts).
    producer?: ProducerEntity
    session?: SessionContext
  }
}

export {}
