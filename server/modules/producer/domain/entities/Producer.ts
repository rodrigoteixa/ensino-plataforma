// Producer domain entity — plain TypeScript, NEVER imports Prisma (CLAUDE.md / D-13).
// Minimal Phase-1 stub (D-12): only the fields the apex/anchor + slug resolver needs.
// Infra (PrismaProducerRepository) maps the Prisma row to/from this shape.

/** Producer onboarding/publication status (mirrors prisma `producer.ProducerStatus`). */
export type ProducerStatus =
  | 'DRAFT'
  | 'PENDING_DOCS'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'SUSPENDED'

export interface ProducerEntity {
  id: string
  name: string
  slug: string
  isAnchor: boolean
  status: ProducerStatus
}
