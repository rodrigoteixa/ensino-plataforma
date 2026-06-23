// Port (application layer) — implemented by infra (PrismaProducerRepository) and by
// the in-memory fake used in unit tests. The subdomain resolver depends on this
// interface, NOT on Prisma directly (Clean Architecture; CLAUDE.md).
import type { ProducerEntity } from '../../domain/entities/Producer'

export interface IProducerRepository {
  /** Resolve a producer store by its subdomain slug (null if no such store). */
  findBySlug(slug: string): Promise<ProducerEntity | null>
  /** Resolve the apex/anchor producer (isAnchor = true); null if not seeded. */
  findAnchor(): Promise<ProducerEntity | null>
}
