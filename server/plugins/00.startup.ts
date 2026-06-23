// Boot-time init plugin: validate env (fail-fast) and warm the Prisma connection.
// RESEARCH Open Question 1 (RESOLVED): Nitro plugin support for async is
// inconsistent, so db.$connect() is fired-and-forgotten via .then() rather than
// awaited — env validation (the part that must block boot) runs synchronously.
import { useEnv } from '~/server/shared/env'
import { db } from '~/server/shared/db'

export default defineNitroPlugin(() => {
  // 1. Validate env synchronously — process.exit(1) on failure (D-16).
  useEnv()

  // 2. Warm the DB connection without blocking plugin return (fire-and-forget).
  db.$connect()
    .then(() => console.log('[boot] Startup checks passed (env valid, DB connected)'))
    .catch((e: unknown) => console.error('[boot] DB connection failed:', e))
})
