// Central http error mapper (D-15): Result.err -> HTTP status + standardized
// JSON payload `{ error: { code, message } }`. Inherited by every later phase.
//
// `createError` and `H3Event` are imported explicitly from h3 (rather than relying
// on Nitro auto-imports) so this helper is unit-testable in a plain Node/vitest
// environment without the full Nuxt runtime.
import { createError, type H3Event } from 'h3'
import type { AppError, Result } from './result'

const STATUS_MAP: Record<AppError['kind'], number> = {
  VALIDATION: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
}

/**
 * Unwrap a successful Result, or throw an H3 error with the mapped status code
 * and a `{ error: { code, message } }` payload. The thrown error also carries
 * `statusCode` so the central status mapping is observable in tests.
 */
export function resultToResponse<T>(result: Result<T>, _event?: H3Event): T {
  if (result.success) return result.data
  const statusCode = STATUS_MAP[result.error.kind] ?? 500
  throw createError({
    statusCode,
    statusMessage: result.error.code,
    data: { error: { code: result.error.code, message: result.error.message } },
  })
}
