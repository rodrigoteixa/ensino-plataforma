// POST /api/auth/signup — AUTH-01 + write/read half of AUTH-02.
// Validates the body (allowlist name/email/password), runs SignUpUseCase wired
// with the Prisma repos, sets a host-only session cookie on success, returns { userId }.
import { z } from 'zod'
import { readValidatedBody } from 'h3'
import { SignUpUseCase } from '../../modules/auth/application/use-cases/SignUpUseCase'
import { PrismaUserRepository } from '../../modules/auth/infra/PrismaUserRepository'
import { PrismaSessionRepository } from '../../modules/auth/infra/PrismaSessionRepository'
import { setSessionCookie } from '../../modules/auth/infra/session-cookie'
import { resultToResponse } from '../../shared/errors'

// Allowlist body schema — mass-assignment protection (threat T-01-02). Unknown
// fields are stripped by zod's default object parsing.
const SignUpBody = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(1), // length policy enforced in the use case (D-08)
  rememberMe: z.boolean().optional().default(false),
})

const useCase = new SignUpUseCase(new PrismaUserRepository(), new PrismaSessionRepository())

export default defineEventHandler(async (event) => {
  const body = await readValidatedBody(event, (raw) => SignUpBody.parse(raw))

  // Session scope = the resolved producer slug (null = platform root). Populated
  // by the subdomain middleware (Plan 03); null for now.
  const scope = event.context.producer?.slug ?? null

  const result = await useCase.execute({
    name: body.name,
    email: body.email,
    password: body.password,
    scope,
  })

  const { sessionToken, userId } = resultToResponse(result, event)
  setSessionCookie(event, sessionToken, body.rememberMe)
  return { userId }
})
