// POST /api/auth/reset/confirm — AUTH-03 confirm step.
// Validates the body (token + newPassword), rate-limits per IP+token (D-09 /
// T-04-03), runs ConfirmPasswordResetUseCase (single-use, expiry-checked), maps
// the Result via resultToResponse (RESET_TOKEN_INVALID -> 401, PASSWORD_TOO_SHORT -> 400).
import { z } from 'zod'
import { readValidatedBody, getRequestIP, createError } from 'h3'
import { ConfirmPasswordResetUseCase } from '../../../modules/auth/application/use-cases/ConfirmPasswordResetUseCase'
import { PrismaUserRepository } from '../../../modules/auth/infra/PrismaUserRepository'
import { PrismaPasswordResetRepository } from '../../../modules/auth/infra/PrismaPasswordResetRepository'
import { resultToResponse } from '../../../shared/errors'
import { checkRateLimit } from '../../../shared/rateLimiter'

const ConfirmBody = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(1),
})

const useCase = new ConfirmPasswordResetUseCase(
  new PrismaUserRepository(),
  new PrismaPasswordResetRepository(),
)

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (raw) => ConfirmBody.parse(raw))

  // Rate-limit gate (D-09 / T-04-03) — keyed by IP+token to throttle brute-force
  // guessing of a token from one IP.
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const rateKey = `reset-confirm:${ip}:${body.token}`
  const limit = checkRateLimit(rateKey)
  if (!limit.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'TOO_MANY_REQUESTS',
      data: {
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many attempts. Please try again later.',
        },
        retryAfterMs: limit.retryAfterMs,
      },
    })
  }

  const result = await useCase.execute({ token: body.token, newPassword: body.newPassword })
  resultToResponse(result, event)
  return { ok: true }
})
