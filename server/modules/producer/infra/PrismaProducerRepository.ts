// Infra adapter: implements IProducerRepository against Prisma (producer.Producer).
// This is the ONLY place in the producer module that imports Prisma.
import { db } from '../../../shared/db'
import type { IProducerRepository } from '../application/ports/IProducerRepository'
import type { ProducerEntity, ProducerStatus } from '../domain/entities/Producer'

function toEntity(row: {
  id: string
  name: string
  slug: string
  isAnchor: boolean
  status: string
}): ProducerEntity {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    isAnchor: row.isAnchor,
    status: row.status as ProducerStatus,
  }
}

export class PrismaProducerRepository implements IProducerRepository {
  async findBySlug(slug: string): Promise<ProducerEntity | null> {
    const row = await db.producer.findUnique({ where: { slug } })
    return row ? toEntity(row) : null
  }

  async findAnchor(): Promise<ProducerEntity | null> {
    // Apex → anchor (D-04). isAnchor is not unique in the schema, but the seed
    // guarantees exactly one anchor producer; findFirst is the correct query.
    const row = await db.producer.findFirst({ where: { isAnchor: true } })
    return row ? toEntity(row) : null
  }
}
