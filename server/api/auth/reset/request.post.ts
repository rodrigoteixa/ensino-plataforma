// POST /api/auth/reset/request — AUTH-03 request step.
// Validates the body (email only), rate-limits per IP+email (D-09 / T-04-03),
// runs RequestPasswordResetUseCase wired with the Prisma repos + the
// factory-selected EmailSender (console in dev, Resend in prod). ALWAYS returns
// the same { ok: true } whether or not the email exists (no enumeration, T-04-01).
import { z } from 'zod'
import { readValidatedBody, getRequestIP, getRequestHost, createError } from 'h3'
import { RequestPasswordResetUseCase } from '../../../modules/auth/application/use-cases/RequestPasswordResetUseCase'
import { PrismaUserRepository } from '../../../modules/auth/infra/PrismaUserRepository'
import { PrismaPasswordResetRepository } from '../../../modules/auth/infra/PrismaPasswordResetRepository'
import { createEmailSender } from '../../../modules/auth/infra/email-sender.factory'
import { checkRateLimit } from '../../../shared/rateLimiter'

const RequestBody = z.object({
  email: z.string().email(),
})

const useCase = new RequestPasswordResetUseCase(
  new PrismaUserRepository(),
  new PrismaPasswordResetRepository(),
  createEmailSender(),
)

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (raw) => RequestBody.parse(raw))

  // Rate-limit gate (D-09 / T-04-03) — runs BEFORE any work. Keyed by IP+email
  // so reset mail-bombing one account from one IP is throttled.
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const rateKey = `reset:${ip}:${body.email.toLowerCase()}`
  const limit = checkRateLimit(rateKey)
  if (!limit.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'TOO_MANY_REQUESTS',
      data: {
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many reset requests. Please try again later.',
        },
        retryAfterMs: limit.retryAfterMs,
      },
    })
  }

  // Build the absolute base URL from the request host so the confirm link points
  // back at the same (sub)domain the request came from. Scheme follows the proto.
  const host = getRequestHost(event, { xForwardedHost: true })
  const proto = event.node.req.headers['x-forwarded-proto'] === 'https' || process.env.NODE_ENV === 'production'
    ? 'https'
    : 'http'
  const baseUrl = `${proto}://${host}`

  // Always returns ok regardless of whether the email exists (no enumeration).
  await useCase.execute({ email: body.email, baseUrl })

  return { ok: true }
})
