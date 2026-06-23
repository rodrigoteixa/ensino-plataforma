// Auth domain entity — plain TypeScript, NEVER imports Prisma (CLAUDE.md / D-13).
// Infra (PrismaUserRepository) maps the Prisma row to/from this shape.

export interface UserEntity {
  id: string
  name: string
  email: string
  passwordHash: string
  isPlatformAdmin: boolean
}
