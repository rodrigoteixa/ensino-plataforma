// Idempotent seed (D-14): upserts the super-admin (from env, D-11) and a stub
// anchor producer so apex resolution has a target. Safe to run multiple times.
//
// Run with: npm run db:seed  (tsx prisma/seed.ts)
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { hash } from '@node-rs/argon2'

// Load .env for standalone CLI execution (Node 24 built-in; no-op if absent).
try {
  process.loadEnvFile?.()
} catch {
  /* rely on ambient env */
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const db = new PrismaClient({ adapter })

async function main() {
  const email = process.env.SUPERADMIN_EMAIL
  const password = process.env.SUPERADMIN_PASSWORD
  if (!email || !password) {
    throw new Error('SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD must be set to seed the super-admin')
  }

  // 1. Super-admin (auth.User). Upsert keyed on email → idempotent. Always
  //    (re)hash the password and ensure isPlatformAdmin is true.
  await db.user.upsert({
    where: { email },
    update: { isPlatformAdmin: true, passwordHash: await hash(password) },
    create: {
      name: 'Super Admin',
      email,
      passwordHash: await hash(password),
      isPlatformAdmin: true,
    },
  })

  // 2. Stub anchor producer (producer.Producer). Upsert keyed on slug → idempotent.
  //    taxId is a placeholder (Open Question 3 RESOLVED): Phase 2 must add an
  //    explicit task to update this anchor with real fiscal data.
  await db.producer.upsert({
    where: { slug: 'portugues-de-elite' },
    update: {},
    create: {
      name: 'Português de Elite',
      slug: 'portugues-de-elite',
      isAnchor: true,
      personType: 'COMPANY',
      taxId: '00000000000000', // placeholder — real data in Phase 2 (PROD-06)
      status: 'DRAFT',
    },
  })

  console.log('[seed] Super-admin and stub anchor producer seeded (idempotent)')
}

main()
  .catch((e) => {
    console.error('[seed] failed:', e)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
