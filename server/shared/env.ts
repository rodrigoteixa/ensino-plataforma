// Boot-time env validation (D-16). zod schema, fail-fast with a clear message.
// Required: DATABASE_URL, SESSION_SECRET, APP_BASE_DOMAIN, SUPERADMIN_EMAIL,
// SUPERADMIN_PASSWORD. Optional in dev: RESEND_API_KEY.
import { z } from 'zod'

const EnvSchema = z.object({
  DATABASE_URL: z.string().url(),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  APP_BASE_DOMAIN: z.string().min(1),
  SUPERADMIN_EMAIL: z.string().email(),
  SUPERADMIN_PASSWORD: z.string().min(8),
  RESEND_API_KEY: z.string().optional(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
})

export type Env = z.infer<typeof EnvSchema>

let _env: Env | undefined

/**
 * Memoized, zod-validated view of process.env. On the first call, if any required
 * variable is missing or invalid, prints a clear message and aborts the process
 * (fail-fast at boot, D-16). Subsequent calls return the cached value.
 */
export function useEnv(): Env {
  if (!_env) {
    const result = EnvSchema.safeParse(process.env)
    if (!result.success) {
      console.error('[boot] Missing or invalid environment variables:')
      console.error(z.treeifyError(result.error))
      process.exit(1)
    }
    _env = result.data
  }
  return _env
}
