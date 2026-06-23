// POST /api/auth/login — AUTH-02 login slice.
// Validates the body (allowlist email/password/rememberMe), runs LoginUseCase
// wired with the Prisma repos, sets a fresh host-only session cookie on success,
// returns { userId }. Errors map via resultToResponse (INVALID_CREDENTIALS -> 401).
import { z } from 'zod'
import { readValidatedBody, getRequestIP, createError } from 'h3'
import { LoginUseCase } from '../../modules/auth/application/use-cases/LoginUseCase'
import { PrismaUserRepository } from '../../modules/auth/infra/PrismaUserRepository'
import { PrismaSessionRepository } from '../../modules/auth/infra/PrismaSessionRepository'
import { setSessionCookie } from '../../modules/auth/infra/session-cookie'
import { resultToResponse } from '../../shared/errors'
import { checkRateLimit, resetRateLimit } from '../../shared/rateLimiter'

// Allowlist body schema — unknown fields stripped by zod's default object parse.
const LoginBody = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberMe: z.boolean().optional().default(false),
})

const useCase = new LoginUseCase(new PrismaUserRepository(), new PrismaSessionRepository())

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (raw) => LoginBody.parse(raw))

  // Rate-limit gate (D-09 / threat T-02-01) — runs BEFORE any credential check.
  // Keyed by BOTH client IP and the targeted account so brute force against one
  // account from one IP is throttled. `xForwardedFor: true` trusts XFF only when
  // behind the trusted reverse proxy (Phase 6 Nginx); single-VPS limitation per A2.
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const rateKey = `login:${ip}:${body.email.toLowerCase()}`
  const limit = checkRateLimit(rateKey)
  if (!limit.allowed) {
    throw createError({
      statusCode: 429,
      statusMessage: 'TOO_MANY_REQUESTS',
      data: {
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many login attempts. Please try again later.',
        },
        retryAfterMs: limit.retryAfterMs,
      },
    })
  }

  // Session scope = the resolved producer slug (null = platform root). Populated
  // by the subdomain middleware (Plan 03); null for now.
  const scope = event.context.producer?.slug ?? null

  const result = await useCase.execute({
    email: body.email,
    password: body.password,
    rememberMe: body.rememberMe,
    scope,
  })

  // setSessionCookie runs ONLY on the ok branch — resultToResponse throws on err.
  const { sessionToken, userId } = resultToResponse(result, event)
  // Successful login clears the counter so a good login never accrues a lockout.
  resetRateLimit(rateKey)
  setSessionCookie(event, sessionToken, body.rememberMe)
  return { userId }
})
